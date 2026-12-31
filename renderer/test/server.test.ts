import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import type { Forecast } from '../src/forecast.ts';
import { createRenderer } from '../src/server.ts';
import { readSettings } from '../src/settings.ts';
import { decodePng, fixture, HERE } from './helpers.ts';

const good = fixture('winter'); // Update time 17:15
const down = async (): Promise<Forecast> => { throw new Error('source down'); };

async function start(t: TestContext, dataDir = mkdtempSync(join(tmpdir(), 'renderer-')), env = {}) {
  const world = { now: good.updateTime, fetches: 0, fetchForecast: async () => good, logs: [] as string[] };
  const server = createRenderer({ ...readSettings({ ...HERE, ...env }), dataDir }, {
    now: () => world.now,
    log: message => world.logs.push(message),
    fetchForecast: () => { world.fetches++; return world.fetchForecast(); },
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.close(); server.closeAllConnections(); rmSync(dataDir, { recursive: true, force: true }); });
  const get = async (path: string) => {
    const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`);
    return { status: response.status, headers: response.headers, body: Buffer.from(await response.arrayBuffer()) };
  };
  return { world, get, dataDir };
}

test('both images are PNGs the Display can show', async t => {
  const { get } = await start(t);
  for (const path of ['/screen.png', '/screen-stale.png']) {
    const { status, body } = await get(path);
    assert.equal(status, 200);
    const png = decodePng(body);
    assert.deepEqual([png.width, png.height, png.bitDepth, png.colourType, png.interlace], [600, 800, 8, 0, 0]);
    assert.equal(png.pixels.length, 600 * 800);
    assert.ok(png.pixels.every(p => p % 17 === 0));
    assert.ok(new Set(png.pixels).size > 8, 'anti-aliasing uses the greys in between');
  }
});

test('the pair shares one forecast and only the first reply says when to wake', async t => {
  const { world, get } = await start(t);
  const first = await get('/screen.png?battery=73');
  const second = await get('/screen-stale.png?battery=73');
  assert.equal(world.fetches, 1);
  assert.equal(first.headers.get('x-next-update-seconds'), String(45 * 60));
  assert.equal(first.headers.get('x-stale-after-seconds'), String(5 * 3600));
  assert.equal(second.headers.get('x-next-update-seconds'), null);
  assert.notDeepEqual(first.body, second.body);
});

test('rotation direction', async t => {
  const a = decodePng((await (await start(t)).get('/screen.png')).body).pixels;
  const b = decodePng((await (await start(t, undefined, { ROTATION: 'counterclockwise' })).get('/screen.png')).body).pixels;
  assert.deepEqual(a, Buffer.from(b).reverse());
  // Clockwise puts the bottom of the Screen on the left, so its empty top edge is the rightmost column.
  assert.ok(Array.from({ length: 800 }, (_, y) => a[y * 600 + 599]).every(p => p === 255));
});

test('battery readings are logged once, and previews are not', async t => {
  const { get, dataDir } = await start(t);
  const normal = await get('/screen.png?battery=73');
  await get('/screen-stale.png?battery=73');
  assert.deepEqual((await get('/screen.png')).body, normal.body);
  assert.equal((await get('/screen.png?battery=lots')).status, 200);
  assert.notDeepEqual((await get('/screen.png?battery=20')).body, normal.body, 'low-battery icon');
  const rows = readFileSync(join(dataDir, 'battery.csv'), 'utf8').trim().split('\n');
  assert.deepEqual(rows.map(r => r.split(',')[1]), ['73', '20']);
});

test('source down: the saved forecast is used, even after a restart, until it is Stale', async t => {
  const { world, get, dataDir } = await start(t);
  const fresh = await get('/screen.png');
  const marked = await get('/screen-stale.png');
  world.fetchForecast = down;
  world.now += 2 * 3600;
  const saved = await get('/screen.png');
  assert.deepEqual(saved.body, fresh.body, 'same Update time, no mark');
  assert.equal(saved.headers.get('x-stale-after-seconds'), String(3 * 3600));

  const restarted = await start(t, dataDir);
  restarted.world.fetchForecast = down;
  restarted.world.now = good.updateTime + 2 * 3600;
  assert.deepEqual((await restarted.get('/screen-stale.png')).body, marked.body);
  assert.deepEqual((await restarted.get('/screen.png')).body, fresh.body);
  restarted.world.now = good.updateTime + 6 * 3600;
  const stale = await restarted.get('/screen.png');
  assert.deepEqual(stale.body, marked.body, 'marks itself');
  assert.equal(stale.headers.get('x-stale-after-seconds'), '0');
});

test('an incomplete reply does not replace the saved forecast', async t => {
  const { world, get } = await start(t);
  const fresh = await get('/screen.png');
  world.fetchForecast = async () => ({ updateTime: world.now, reply: { ...good.reply, hourly: { ...good.reply.hourly, time: [] } } });
  assert.deepEqual((await get('/screen.png')).body, fresh.body);
});

test('no forecast at all is an error status', async t => {
  const { world, get, dataDir } = await start(t);
  world.fetchForecast = down;
  assert.equal((await get('/screen.png?battery=50')).status, 503);
  assert.equal((await get('/screen-stale.png')).status, 503);
  assert.ok(existsSync(join(dataDir, 'battery.csv')), 'the reading still counts');
  writeFileSync(join(dataDir, 'forecast.json'), '{"broken');
  assert.equal((await get('/screen.png')).status, 503);
  assert.equal((await get('/')).status, 404);
});
