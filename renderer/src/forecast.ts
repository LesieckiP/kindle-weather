// The Open-Meteo request, and the facts the Screen shows drawn from its reply.
import type { Settings } from './settings.ts';
import { localMidnight, toLocal } from './time.ts';

type Series = (number | null)[];

/** Open-Meteo's reply, as far as we use it. All times are unix seconds. */
export interface OpenMeteoReply {
  current: { temperature_2m: number; weather_code: number; is_day: number };
  hourly: Record<'time' | 'temperature_2m' | 'precipitation' | 'wind_speed_10m' | 'wind_direction_10m' | 'weather_code', Series>;
  daily: Record<
    | 'time' | 'weather_code' | 'temperature_2m_max' | 'temperature_2m_min' | 'precipitation_probability_max'
    | 'wind_speed_10m_max' | 'wind_direction_10m_dominant' | 'wind_gusts_10m_max' | 'uv_index_max'
    | 'sunrise' | 'sunset' | 'moon_phase', Series>;
}

/** A reply together with its Update time. This is what gets saved to disk. */
export interface Forecast {
  updateTime: number;
  reply: OpenMeteoReply;
}

export type MoonName =
  | 'new' | 'waxing crescent' | 'first quarter' | 'waxing gibbous' | 'full' | 'waning gibbous' | 'last quarter' | 'waning crescent';

export interface Hour { time: number; temperature: number; rain: number; wind: number; windFrom: number }

export interface DayCard {
  weekday: number; high: number; low: number; code: number;
  rainChance: number | null; wind: number; windFrom: number;
}

export interface Weather {
  updateTime: number;
  temperature: number; code: number; isDay: boolean;
  high: number; low: number; gust: number; uv: number | null;
  moonPhase: number; moonName: MoonName;
  sunrise: number; sunset: number;
  dayStart: number; dayEnd: number;
  /** Every hour from local midnight to the next one inclusive: 25 entries, or 24 or 26 when the clocks change. */
  hours: Hour[];
  days: DayCard[];
}

export async function fetchForecast(settings: Settings): Promise<Forecast> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: String(settings.latitude),
    longitude: String(settings.longitude),
    timezone: settings.timeZone,
    timeformat: 'unixtime',
    past_days: '1', // yesterday is needed only to name the moon phase
    forecast_days: '4',
    current: 'temperature_2m,weather_code,is_day',
    hourly: 'temperature_2m,precipitation,wind_speed_10m,wind_direction_10m,weather_code',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,'
      + 'wind_direction_10m_dominant,wind_gusts_10m_max,uv_index_max,sunrise,sunset,moon_phase',
  }).toString();
  // Shorter than the Kindle's own download limit, so it still gets a Screen from the saved forecast.
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Open-Meteo answered ${response.status}`);
  const reply = await response.json() as OpenMeteoReply;
  return { updateTime: Math.floor(Date.now() / 1000), reply };
}

/** Throws if anything the Screen cannot do without is missing. */
export function readWeather({ updateTime, reply }: Forecast, timeZone: string): Weather {
  const { current, hourly, daily } = reply;
  const need = (value: number | null | undefined, name: string): number => {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`Forecast has no ${name}`);
    return value;
  };

  // Open-Meteo applies one UTC offset to a whole reply, so around a clock change its days start at 23:00 or
  // 01:00 local time. Match days by the date at their middle, and take midnights from the real time zone.
  const dayStart = localMidnight(updateTime, timeZone);
  const dayEnd = localMidnight(updateTime, timeZone, 1);
  const date = (instant: number) => { const l = toLocal(instant, timeZone); return `${l.year}-${l.month}-${l.day}`; };
  const today = daily.time.findIndex(t => t !== null && date(t + 12 * 3600) === date(updateTime));
  if (today < 1) throw new Error('Forecast does not cover today and yesterday');
  const day = (name: keyof typeof daily, offset = 0) => need(daily[name][today + offset], `daily ${name}`);

  const hours = hourly.time.flatMap((t, i): Hour[] => t === null || t < dayStart || t > dayEnd ? [] : [{
    time: t,
    temperature: need(hourly.temperature_2m[i], 'hourly temperature'),
    rain: need(hourly.precipitation[i], 'hourly precipitation'),
    wind: need(hourly.wind_speed_10m[i], 'hourly wind speed'),
    windFrom: need(hourly.wind_direction_10m[i], 'hourly wind direction'),
  }]);
  if (hours.length !== (dayEnd - dayStart) / 3600 + 1) throw new Error('Forecast does not cover every hour of today');

  return {
    updateTime, dayStart, dayEnd, hours,
    temperature: need(current.temperature_2m, 'current temperature'),
    code: need(current.weather_code, 'current condition'),
    isDay: current.is_day === 1,
    high: day('temperature_2m_max'),
    low: day('temperature_2m_min'),
    gust: day('wind_gusts_10m_max'),
    uv: daily.uv_index_max[today] ?? null,
    moonPhase: day('moon_phase'),
    moonName: moonName(day('moon_phase', -1), day('moon_phase'), day('moon_phase', 1)),
    sunrise: day('sunrise'),
    sunset: day('sunset'),
    days: [1, 2, 3].map(offset => ({
      weekday: toLocal(day('time', offset) + 12 * 3600, timeZone).weekday,
      high: day('temperature_2m_max', offset),
      low: day('temperature_2m_min', offset),
      code: day('weather_code', offset),
      rainChance: daily.precipitation_probability_max[today + offset] ?? null,
      wind: day('wind_speed_10m_max', offset),
      windFrom: day('wind_direction_10m_dominant', offset),
    })),
  };
}

/** New, quarters and full are moments: the day containing the moment gets the name. Phases run 0 to 1, new to new. */
export function moonName(yesterday: number, today: number, tomorrow: number): MoonName {
  const unwrap = (from: number, to: number) => to < from - 0.5 ? to + 1 : to;
  const t = unwrap(yesterday, today);
  const start = (yesterday + t) / 2;
  const end = (t + unwrap(t, tomorrow)) / 2;
  const moments: [number, MoonName][] = [
    [0, 'new'], [0.25, 'first quarter'], [0.5, 'full'], [0.75, 'last quarter'], [1, 'new'], [1.25, 'first quarter'],
  ];
  for (const [moment, name] of moments) if (moment >= start && moment < end) return name;
  const p = t % 1;
  return p < 0.25 ? 'waxing crescent' : p < 0.5 ? 'waxing gibbous' : p < 0.75 ? 'waning gibbous' : 'waning crescent';
}
