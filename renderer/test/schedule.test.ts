import assert from 'node:assert/strict';
import { test } from 'node:test';
import { secondsToNextUpdate } from '../src/schedule.ts';
import { readSettings } from '../src/settings.ts';
import { at, HERE } from './helpers.ts';

const next = (iso: string) => secondsToNextUpdate(at(iso), readSettings(HERE));
const HOUR = 3600;

test('next Update time', () => {
  assert.equal(next('2026-12-31T12:00:05+01:00'), 2 * HOUR - 5);
  assert.equal(next('2026-12-31T20:00:00+01:00'), 10 * HOUR);
  assert.equal(next('2026-12-31T23:00:00+01:00'), 7 * HOUR);
});
test('waking slightly early skips to the following Update time', () => {
  assert.equal(next('2026-12-31T11:57:00+01:00'), 2 * HOUR + 180);
  assert.equal(next('2026-12-31T05:55:00+01:00'), 2 * HOUR + 300);
  assert.equal(next('2026-12-31T19:55:00+01:00'), 10 * HOUR + 300);
  assert.equal(next('2026-12-31T11:45:00+01:00'), 900);
});
test('nights when the clocks change', () => {
  assert.equal(next('2026-03-28T20:00:00+01:00'), 9 * HOUR);
  assert.equal(next('2026-10-24T20:00:00+02:00'), 11 * HOUR);
});
test('settings are checked', () => {
  assert.throws(() => readSettings({}), /LATITUDE must be set/);
  assert.throws(() => readSettings({ ...HERE, TIME_ZONE: 'Warsaw' }), /TIME_ZONE/);
  assert.throws(() => readSettings({ ...HERE, UPDATE_TIMES: '6am' }), /UPDATE_TIMES/);
  assert.throws(() => readSettings({ ...HERE, ROTATION: 'left' }), /ROTATION/);
  assert.throws(() => readSettings({ ...HERE, LOW_BATTERY_PERCENT: 'x' }), /LOW_BATTERY/);
});
