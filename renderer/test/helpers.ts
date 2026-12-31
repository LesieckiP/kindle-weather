import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import type { Forecast, OpenMeteoReply } from '../src/forecast.ts';

export const ZONE = 'Europe/Warsaw';
export const HERE = { LATITUDE: '52.23', LONGITUDE: '21.01' };
export const at = (iso: string) => Date.parse(iso) / 1000;

/** A recorded reply. Past days come without current conditions, so those are taken from the hour of `updateTime`. */
export function fixture(name: string, updateTime?: number): Forecast {
  const reply = JSON.parse(readFileSync(new URL(`fixtures/${name}.json`, import.meta.url), 'utf8')) as OpenMeteoReply & { current?: { time: number } };
  const time = updateTime ?? reply.current!.time;
  if (!reply.current) {
    const i = reply.hourly.time.findLastIndex(t => t! <= time);
    reply.current = { time, temperature_2m: reply.hourly.temperature_2m[i]!, weather_code: reply.hourly.weather_code[i]!, is_day: 1 };
  }
  return { updateTime: time, reply };
}

export function decodePng(png: Buffer) {
  const data: Buffer[] = [];
  for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) {
    if (png.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
  }
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20), rows = inflateSync(Buffer.concat(data));
  const pixels = Buffer.concat(Array.from({ length: height }, (_, y) => rows.subarray(y * (width + 1) + 1, (y + 1) * (width + 1))));
  return { width, height, bitDepth: png[24], colourType: png[25], interlace: png[28], pixels };
}
