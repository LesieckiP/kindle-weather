import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawScreen } from '../src/draw.ts';
import { moonName, readWeather } from '../src/forecast.ts';
import { toLocal } from '../src/time.ts';
import { at, fixture, ZONE } from './helpers.ts';

// Recorded with the single UTC offset Open-Meteo would use before and after each clock change.
const cases = [
  { name: 'spring-before', now: '2026-03-28T20:00:00+01:00', hours: 25, cards: [0, 1, 2] },
  { name: 'spring-after', now: '2026-03-29T14:00:00+02:00', hours: 24, cards: [1, 2, 3] },
  { name: 'autumn-before', now: '2026-10-24T20:00:00+02:00', hours: 25, cards: [0, 1, 2] },
  { name: 'autumn-after', now: '2026-10-25T14:00:00+01:00', hours: 26, cards: [1, 2, 3] },
];
for (const { name, now, hours, cards } of cases) {
  test(`clock change: ${name} at ${now}`, () => {
    const w = readWeather(fixture(name, at(now)), ZONE);
    assert.equal(w.hours.length, hours);
    assert.equal(toLocal(w.hours[0]!.time, ZONE).hour, 0);
    assert.equal(toLocal(w.hours.at(-1)!.time, ZONE).hour, 0);
    assert.deepEqual(w.days.map(d => d.weekday), cards);
    assert.equal(toLocal(w.sunrise, ZONE).day, toLocal(at(now), ZONE).day);
    const svg = drawScreen(w, { stale: false, lowBattery: false }, ZONE);
    assert.deepEqual([...svg.matchAll(/y="400"[^>]*>(\d+)</g)].map(m => Number(m[1])), [0, 4, 8, 12, 16, 20, 24]);
  });
}

test('an incomplete forecast is refused', () => {
  const forecast = fixture('winter');
  forecast.reply.daily.temperature_2m_max[2] = null;
  assert.throws(() => readWeather(forecast, ZONE), /temperature_2m_max/);
});

test('missing UV and rain chance are tolerated', () => {
  const forecast = fixture('winter');
  forecast.reply.daily.uv_index_max[1] = null;
  forecast.reply.daily.precipitation_probability_max[2] = null;
  const w = readWeather(forecast, ZONE);
  assert.equal(w.uv, null);
  assert.equal(w.days[0]!.rainChance, null);
});

test('moon phases', () => {
  assert.equal(moonName(0.96, 0.99, 0.03), 'nów');
  assert.equal(moonName(0.45, 0.49, 0.52), 'pełnia');
  assert.equal(moonName(0.7, 0.739, 0.77), 'ostatnia kwadra');
  assert.equal(moonName(0.1, 0.13, 0.17), 'przybywający sierp');
  assert.equal(moonName(0.55, 0.58, 0.62), 'ubywający garb');
});
