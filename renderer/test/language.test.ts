import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { Resvg } from '@resvg/resvg-js';
import { drawScreen } from '../src/draw.ts';
import { readWeather, type MoonName, type Weather } from '../src/forecast.ts';
import { LANGUAGES, type Language } from '../src/language.ts';
import { readSettings } from '../src/settings.ts';
import { at, fixture, HERE, ZONE } from './helpers.ts';

const fontFiles = ['Medium', 'SemiBold', 'Bold'].map(w => fileURLToPath(new URL(`../fonts/IBMPlexSansCondensed-${w}.ttf`, import.meta.url)));
const winter = readWeather(fixture('winter'), ZONE);

/** The left and right edge of one text as drawn on the Screen. */
function edges(language: Language, content: string, change: Partial<Weather> = {}, stale = false) {
  const svg = drawScreen({ ...winter, ...change }, { stale, lowBattery: stale }, ZONE, language);
  const element = [...svg.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].find(m => m[1] === content)?.[0];
  assert.ok(element, `"${content}" is on the Screen`);
  const box = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" font-family="IBM Plex Sans Condensed">${element}</svg>`,
    { font: { fontFiles, loadSystemFonts: false } }).getBBox()!;
  return { left: box.x, right: box.x + box.width };
}

for (const language of Object.keys(LANGUAGES) as Language[]) {
  const texts = LANGUAGES[language];

  test(`${language}: every condition has a text that stays clear of the gust column`, () => {
    for (const code of [0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99]) {
      const condition = texts.conditions[code];
      assert.ok(condition, `code ${code}`);
      assert.ok(edges(language, condition, { code }).right < 578, condition);
    }
  });

  test(`${language}: every moon phase fits between UV and the edge`, () => {
    for (const [moonName, name] of Object.entries(texts.moon) as [MoonName, string][]) {
      const words = name.split(' ');
      assert.ok(words.length <= 2, name);
      for (const word of words) {
        const { left, right } = edges(language, word, { moonName });
        assert.ok(left > 688 && right < 796, word);
      }
    }
  });

  test(`${language}: dates, weekdays and labels fit`, () => {
    for (let day = 0; day < 365; day++) {
      const date = new Date(Date.UTC(2026, 0, 1 + day));
      const text = texts.date(date.getUTCDay(), date.getUTCDate(), date.getUTCMonth() + 1);
      // Only the longest dates are worth measuring.
      if (text.length < 22) continue;
      const shift = at(date.toISOString()) + 12 * 3600 - winter.updateTime;
      const moved = { updateTime: winter.updateTime + shift, dayStart: winter.dayStart + shift, dayEnd: winter.dayEnd + shift,
        hours: winter.hours.map(h => ({ ...h, time: h.time + shift })) };
      assert.ok(edges(language, text, moved, true).right < 490, text);
    }
    for (let weekday = 0; weekday < 7; weekday++) {
      const days = winter.days.map(d => ({ ...d, weekday, rainChance: 100 }));
      assert.ok(edges(language, texts.weekdays[weekday]!, { days }).right < 24 + 162, texts.weekdays[weekday]);
      assert.ok(edges(language, `${texts.precipitation} 100%`, { days }).right < 24 + 134, texts.precipitation);
    }
    const stale = edges(language, texts.stale, {}, true);
    assert.ok(stale.left > 506 && stale.right < 698, texts.stale);
    const gusts = edges(language, texts.gusts);
    assert.ok(gusts.left > 565 && gusts.right < 650, texts.gusts);
  });
}

test('English dates', () => {
  const dates = [1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 30, 31].map(day => LANGUAGES.en.date(3, day, 12));
  assert.deepEqual(dates, ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '30th', '31st'].map(d => `Wednesday, ${d} December`));
});

test('Polish is the default language', () => {
  assert.equal(readSettings(HERE).language, 'pl');
  assert.equal(readSettings({ ...HERE, SCREEN_LANGUAGE: 'en' }).language, 'en');
  assert.throws(() => readSettings({ ...HERE, SCREEN_LANGUAGE: 'de' }), /SCREEN_LANGUAGE/);
});
