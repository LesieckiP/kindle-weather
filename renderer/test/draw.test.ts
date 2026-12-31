import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawScreen } from '../src/draw.ts';
import { readWeather } from '../src/forecast.ts';
import { LANGUAGES } from '../src/language.ts';
import { rasterise } from '../src/png.ts';
import { fixture, ZONE } from './helpers.ts';

const winter = readWeather(fixture('winter'), ZONE);

/** The first and last row with ink when only this part of the Screen is drawn. */
function rows(part: string) {
  const { width, height, pixels } = rasterise(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" font-family="IBM Plex Sans Condensed"><rect width="800" height="600" fill="#fff"/>${part}</svg>`);
  const inked = Array.from({ length: height }, (_, y) => y).filter(y => pixels.subarray(y * width, (y + 1) * width).some(p => p < 255));
  return { top: inked[0]!, bottom: inked.at(-1)! };
}

test('every weather icon stays clear of the date, the curve and the card edges', () => {
  // "g", "j" and "," hang lowest in any date.
  const dateBottom = rows('<text x="24" y="30" font-size="24" font-weight="600">gj,</text>').bottom;
  const problems: string[] = [];
  for (const code of Object.keys(LANGUAGES.pl.conditions).map(Number)) {
    for (const isDay of [true, false]) {
      const days = winter.days.map(d => ({ ...d, code }));
      const svg = drawScreen({ ...winter, code, isDay, days }, { stale: false, lowBattery: false }, ZONE, 'pl');
      // An icon holds no text, so it ends where the next text starts.
      const [current, card] = [...svg.matchAll(/<g transform="translate\([\d.]+ [\d.]+\) scale\([\d.]+\)">.*?(?=<text)/g)].map(m => rows(m[0]));
      if (current!.top <= dateBottom || current!.bottom >= 172) problems.push(`code ${code} ${isDay ? 'day' : 'night'}: ${current!.top}-${current!.bottom}`);
      if (card!.top <= 437 || card!.bottom >= 534) problems.push(`code ${code} on a card: ${card!.top}-${card!.bottom}`);
    }
  }
  assert.deepEqual(problems, [], `the date ends at row ${dateBottom}`);
});
