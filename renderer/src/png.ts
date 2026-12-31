// SVG to the exact PNG the Display takes: 600x800 portrait, 8-bit greyscale, 16 levels, no alpha, not interlaced.
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';
import { Resvg } from '@resvg/resvg-js';

export type Rotation = 'clockwise' | 'counterclockwise';

const fontFiles = ['Medium', 'SemiBold', 'Bold']
  .map(weight => fileURLToPath(new URL(`../fonts/IBMPlexSansCondensed-${weight}.ttf`, import.meta.url)));

export interface Grey { width: number; height: number; pixels: Uint8Array }

/** Rasterises an opaque grey SVG and snaps every pixel to the panel's 16 levels. */
export function rasterise(svg: string): Grey {
  const image = new Resvg(svg, { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'IBM Plex Sans Condensed' } }).render();
  const { width, height, pixels: rgba } = image;
  const pixels = new Uint8Array(width * height);
  for (let i = 0; i < pixels.length; i++) pixels[i] = Math.round(rgba[i * 4]! / 17) * 17;
  return { width, height, pixels };
}

export function rotate({ width, height, pixels }: Grey, rotation: Rotation): Grey {
  const out = new Uint8Array(pixels.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [outX, outY] = rotation === 'clockwise' ? [height - 1 - y, x] : [y, width - 1 - x];
      out[outY * height + outX] = pixels[y * width + x]!;
    }
  }
  return { width: height, height: width, pixels: out };
}

export function encodePng({ width, height, pixels }: Grey): Buffer {
  const chunk = (type: string, data: Uint8Array) => {
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13); // the zeros left behind: greyscale, deflate, standard filters, not interlaced
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bits per pixel
  const rows = Buffer.alloc((width + 1) * height); // each row starts with filter type 0
  for (let y = 0; y < height; y++) rows.set(pixels.subarray(y * width, (y + 1) * width), y * (width + 1) + 1);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', new Uint8Array()),
  ]);
}
