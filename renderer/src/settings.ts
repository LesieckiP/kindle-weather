import type { Language } from './language.ts';
import type { Rotation } from './png.ts';
import { toLocal } from './time.ts';

export interface Settings {
  port: number;
  dataDir: string;
  latitude: number;
  longitude: number;
  timeZone: string;
  /** Minutes after local midnight, ascending. */
  updateTimes: number[];
  staleAfterSeconds: number;
  lowBatteryPercent: number;
  rotation: Rotation;
  language: Language;
}

type Env = Record<string, string | undefined>;

export function readSettings(env: Env): Settings {
  const number = (name: string, fallback: number | undefined, min: number, max: number) => {
    const raw = env[name]?.trim();
    const value = raw ? Number(raw) : fallback;
    if (value === undefined) throw new Error(`${name} must be set`);
    if (!(value >= min && value <= max)) throw new Error(`${name} must be a number from ${min} to ${max}, got "${raw}"`);
    return value;
  };

  const updateTimes = (env.UPDATE_TIMES?.trim() || '06:00,08:00,10:00,12:00,14:00,16:00,18:00,20:00').split(',').map(text => {
    const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(text.trim());
    if (!match) throw new Error(`UPDATE_TIMES must look like "06:00,08:00", got "${text}"`);
    return Number(match[1]) * 60 + Number(match[2]);
  }).sort((a, b) => a - b);

  const rotation = env.ROTATION?.trim() || 'clockwise';
  if (rotation !== 'clockwise' && rotation !== 'counterclockwise') {
    throw new Error(`ROTATION must be "clockwise" or "counterclockwise", got "${rotation}"`);
  }

  // Not plain LANGUAGE: many Linux systems already set that.
  const language = env.SCREEN_LANGUAGE?.trim() || 'pl';
  if (language !== 'pl' && language !== 'en') throw new Error(`SCREEN_LANGUAGE must be "pl" or "en", got "${language}"`);

  const timeZone = env.TIME_ZONE?.trim() || 'Europe/Warsaw';
  try {
    toLocal(0, timeZone);
  } catch {
    throw new Error(`TIME_ZONE must be a name like "Europe/Warsaw", got "${timeZone}"`);
  }

  return {
    port: number('PORT', 8090, 0, 65535),
    dataDir: env.DATA_DIR?.trim() || 'data',
    latitude: number('LATITUDE', undefined, -90, 90),
    longitude: number('LONGITUDE', undefined, -180, 180),
    timeZone,
    updateTimes,
    staleAfterSeconds: number('STALE_AFTER_HOURS', 5, 0.1, 48) * 3600,
    lowBatteryPercent: number('LOW_BATTERY_PERCENT', 20, 0, 100),
    rotation,
    language,
  };
}
