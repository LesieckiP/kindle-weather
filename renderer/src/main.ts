import { fetchForecast } from './forecast.ts';
import { createRenderer } from './server.ts';
import { readSettings } from './settings.ts';

const settings = readSettings(process.env);
const log = (message: string) => console.log(`${new Date().toISOString()} ${message}`);
const server = createRenderer(settings, {
  fetchForecast: () => fetchForecast(settings),
  now: () => Date.now() / 1000,
  log,
});

server.listen(settings.port, () => log(`Renderer listening on port ${settings.port}`));
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => { server.close(); server.closeIdleConnections(); });
