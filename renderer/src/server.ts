// The contract with the Kindle is described in the README, under "How the two halves talk".
import { appendFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { join } from 'node:path';
import { drawScreen } from './draw.ts';
import { readWeather, type Forecast } from './forecast.ts';
import { encodePng, rasterise, rotate } from './png.ts';
import { secondsToNextUpdate } from './schedule.ts';
import type { Settings } from './settings.ts';

export interface Dependencies {
  fetchForecast: () => Promise<Forecast>;
  /** Unix seconds. */
  now: () => number;
  log: (message: string) => void;
}

export function createRenderer(settings: Settings, { fetchForecast, now, log }: Dependencies): Server {
  const savedPath = join(settings.dataDir, 'forecast.json');
  const batteryPath = join(settings.dataDir, 'battery.csv');
  /** The forecast behind the latest Screen, so /screen-stale.png matches it. */
  let latest: Forecast | undefined;

  /** Failing to write must not cost the Kindle its Screen. */
  async function attempt(what: string, write: () => Promise<void>) {
    try {
      await mkdir(settings.dataDir, { recursive: true });
      await write();
    } catch (error) {
      log(`Could not ${what}: ${error}`);
    }
  }

  async function lastGood(): Promise<Forecast | undefined> {
    if (latest) return latest;
    try {
      const saved = JSON.parse(await readFile(savedPath, 'utf8')) as Forecast;
      readWeather(saved, settings.timeZone);
      return latest = saved;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') log(`Saved forecast is unusable: ${error}`);
      return undefined;
    }
  }

  async function freshOrLastGood(): Promise<Forecast | undefined> {
    try {
      const forecast = await fetchForecast();
      readWeather(forecast, settings.timeZone); // an incomplete reply counts as a failure
      latest = forecast;
      await attempt('save the forecast', async () => {
        const temporary = `${savedPath}.${process.pid}.tmp`;
        await writeFile(temporary, JSON.stringify(forecast));
        await rename(temporary, savedPath);
      });
      return forecast;
    } catch (error) {
      log(`Could not get a forecast: ${error}`);
      return lastGood();
    }
  }

  function readBattery(url: URL): number | undefined {
    const raw = url.searchParams.get('battery');
    if (raw === null) return undefined;
    if (/^\d{1,3}$/.test(raw) && Number(raw) <= 100) return Number(raw);
    log(`Ignored battery reading ${JSON.stringify(raw)}`);
    return undefined;
  }

  async function handle(request: IncomingMessage, response: ServerResponse) {
    const url = new URL(request.url ?? '/', 'http://renderer');
    const isScreen = url.pathname === '/screen.png';
    if (request.method !== 'GET' || (!isScreen && url.pathname !== '/screen-stale.png')) {
      response.writeHead(404).end();
      return;
    }

    const battery = readBattery(url);
    if (isScreen && battery !== undefined) {
      // Only the first of the pair is logged, or each reading would appear twice.
      await attempt('log the battery', () => appendFile(batteryPath, `${new Date(now() * 1000).toISOString()},${battery}\n`));
    }

    const forecast = isScreen ? await freshOrLastGood() : await lastGood();
    if (!forecast) {
      response.writeHead(503).end('No forecast yet\n');
      return;
    }

    const trustedFor = Math.max(0, Math.floor(forecast.updateTime + settings.staleAfterSeconds - now()));
    const svg = drawScreen(readWeather(forecast, settings.timeZone), {
      stale: !isScreen || trustedFor === 0,
      lowBattery: battery !== undefined && battery <= settings.lowBatteryPercent,
    }, settings.timeZone, settings.language);
    const png = encodePng(rotate(rasterise(svg), settings.rotation));

    response.writeHead(200, {
      'Content-Type': 'image/png',
      'Content-Length': png.length,
      'Cache-Control': 'no-store',
      ...isScreen && {
        'X-Next-Update-Seconds': secondsToNextUpdate(now(), settings),
        'X-Stale-After-Seconds': trustedFor,
      },
    }).end(png);
    log(`${url.pathname} battery=${battery ?? '-'} forecast from ${new Date(forecast.updateTime * 1000).toISOString()}`);
  }

  return createServer((request, response) => {
    handle(request, response).catch(error => {
      log(`Request failed: ${error instanceof Error ? error.stack : error}`);
      if (!response.headersSent) response.writeHead(500);
      response.end();
    });
  });
}
