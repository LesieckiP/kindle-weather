// The Screen as an 800x600 landscape SVG: layout D in docs/layouts. Fills use only the panel's 16 greys.
import type { Weather } from './forecast.ts';
import { toLocal } from './time.ts';

const BLACK = '#000', DARK = '#555', MID = '#999', NIGHT = '#ddd', WHITE = '#fff';

const WEEKDAYS = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
const MONTHS = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const CONDITIONS: Record<number, string> = {
  0: 'bezchmurnie', 1: 'prawie bezchmurnie', 2: 'częściowe zachmurzenie', 3: 'pochmurno', 45: 'mgła', 48: 'mgła z szadzią',
  51: 'słaba mżawka', 53: 'mżawka', 55: 'gęsta mżawka', 56: 'marznąca mżawka', 57: 'marznąca mżawka',
  61: 'słaby deszcz', 63: 'deszcz', 65: 'ulewa', 66: 'marznący deszcz', 67: 'marznący deszcz',
  71: 'słaby śnieg', 73: 'śnieg', 75: 'śnieżyca', 77: 'ziarnisty śnieg',
  80: 'przelotny deszcz', 81: 'przelotny deszcz', 82: 'gwałtowne ulewy', 85: 'przelotny śnieg', 86: 'przelotny śnieg',
  95: 'burza', 96: 'burza z gradem', 99: 'burza z gradem',
};

const degrees = (value: number) => {
  const r = Math.round(value);
  return `${r < 0 ? '−' : ''}${Math.abs(r)}°`;
};

interface TextStyle { weight?: 500 | 600 | 700; anchor?: 'start' | 'middle' | 'end'; fill?: string }
const text = (x: number, y: number, content: string | number, size: number, { weight = 600, anchor = 'start', fill = BLACK }: TextStyle = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}">${content}</text>`;
const rect = (x: number, y: number, w: number, h: number, fill: string, extra = '') =>
  `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" fill="${fill}" ${extra}/>`;
const line = (x1: number, y1: number, x2: number, y2: number, stroke = BLACK, width = 2, extra = '') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" ${extra}/>`;

/** A 64-unit outline icon for a WMO weather code. */
function icon(code: number, isDay: boolean, x: number, y: number, size: number): string {
  const width = 3.2;
  const pen = `stroke="${BLACK}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
  const sun = (cx: number, cy: number, r: number) =>
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${WHITE}" ${pen}/>` + Array.from({ length: 8 }, (_, i) => {
      const c = Math.cos(i * Math.PI / 4), s = Math.sin(i * Math.PI / 4);
      return `<line x1="${cx + c * (r + 5)}" y1="${cy + s * (r + 5)}" x2="${cx + c * (r + 10)}" y2="${cy + s * (r + 10)}" ${pen}/>`;
    }).join('');
  const crescent = (cx: number, cy: number, r: number) =>
    `<path d="M${cx + r * 0.3} ${cy - r}A${r} ${r} 0 1 0 ${cx + r} ${cy + r * 0.45}A${r * 0.85} ${r * 0.85} 0 0 1 ${cx + r * 0.3} ${cy - r}z" fill="${WHITE}" ${pen}/>`;
  const cloud = (transform: string) =>
    `<g transform="${transform}"><path d="M18 46a11 11 0 0 1-1-22a16 16 0 0 1 30-3a12.5 12.5 0 0 1 1 25z" fill="${WHITE}" ${pen}/></g>`;
  const drops = (count: number, length: number) => Array.from({ length: count }, (_, i) => {
    const a = 20 + i * 28 / (count - 1);
    return `<line x1="${a}" y1="44" x2="${a - length * 0.35}" y2="${44 + length}" ${pen}/>`;
  }).join('');
  const flakes = () => [18, 32, 46].map((a, i) => [0, 60, 120].map(angle => {
    const b = i % 2 ? 56 : 50, c = 5 * Math.cos(angle * Math.PI / 180), s = 5 * Math.sin(angle * Math.PI / 180);
    return `<line x1="${a - c}" y1="${b - s}" x2="${a + c}" y2="${b + s}" stroke="${BLACK}" stroke-width="2.4" stroke-linecap="round"/>`;
  }).join('')).join('');
  const orb = isDay ? sun : crescent;

  let art: string;
  if (code <= 1) art = isDay ? sun(32, 32, 14) : crescent(32, 32, 20);
  else if (code === 2) art = orb(43, 20, 10) + cloud('translate(0 12) scale(.92)');
  else if (code === 3) art = cloud('translate(0 4)');
  else if (code <= 48) art = cloud('translate(0 -8)') + line(12, 47, 52, 47, BLACK, width) + line(18, 56, 46, 56, BLACK, width);
  else if (code <= 57) art = cloud('translate(0 -8)') + drops(3, 6);
  else if (code <= 67) art = cloud('translate(0 -8)') + drops(code === 61 ? 2 : 4, 14);
  else if (code <= 77) art = cloud('translate(0 -8)') + flakes();
  else if (code <= 82) art = orb(46, 14, 8) + cloud('scale(.88)') + drops(3, 14);
  else if (code <= 86) art = orb(46, 14, 8) + cloud('scale(.88)') + flakes();
  else art = cloud('translate(0 -8)') + `<path d="M35 34L25 49h8l-4 13 13-17h-8l5-11z" fill="${BLACK}" stroke="${BLACK}" stroke-width="2"/>`;
  return `<g transform="translate(${x} ${y}) scale(${size / 64})">${art}</g>`;
}

function moon(cx: number, cy: number, r: number, phase: number): string {
  const c = Math.cos(2 * Math.PI * phase), waxing = phase < 0.5;
  const sweep = waxing === c > 0 ? 0 : 1;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${DARK}"/>`
    + `<path d="M${cx} ${cy - r}A${r} ${r} 0 0 ${waxing ? 1 : 0} ${cx} ${cy + r}A${Math.abs(c) * r} ${r} 0 0 ${sweep} ${cx} ${cy - r}z" fill="${WHITE}"/>`
    + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${BLACK}" stroke-width="2"/>`;
}

/** Points where the wind is going; `from` is where it comes from. */
const windArrow = (cx: number, cy: number, from: number) =>
  `<path transform="translate(${cx} ${cy}) rotate(${from + 180}) scale(.8)" d="M0 -10L7 8L0 4L-7 8z" fill="${BLACK}"/>`;

const lowBatteryIcon = (x: number, y: number) =>
  `<g transform="translate(${x} ${y})"><rect x="1.5" y="1.5" width="38" height="19" rx="3" fill="none" stroke="${BLACK}" stroke-width="3"/>`
  + `<rect x="41" y="7" width="4" height="8" fill="${BLACK}"/><rect x="5" y="5" width="7" height="12" fill="${BLACK}"/></g>`;

function smoothPath(points: [number, number][]): string {
  const slope = (i: number) => {
    const a = points[Math.max(0, i - 1)]!, b = points[Math.min(points.length - 1, i + 1)]!;
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  return points.map(([x, y], i) => {
    if (i === 0) return `M${x} ${y}`;
    const [px, py] = points[i - 1]!, d = (x - px) / 3;
    return `C${px + d} ${py + slope(i - 1) * d} ${x - d} ${y - slope(i) * d} ${x} ${y}`;
  }).join('');
}

export interface Marks { stale: boolean; lowBattery: boolean }

export function drawScreen(w: Weather, marks: Marks, timeZone: string): string {
  const parts = [rect(0, 0, 800, 600, WHITE), header(w, marks, timeZone), curve(w, timeZone), ...w.days.map(dayCard),
    text(776, 592, 'Dane: Open-Meteo.com (CC BY 4.0)', 15, { anchor: 'end', weight: 500 })];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600" font-family="IBM Plex Sans Condensed">${parts.join('')}</svg>`;
}

function header(w: Weather, marks: Marks, timeZone: string): string {
  const now = toLocal(w.updateTime, timeZone);
  const temperature = degrees(w.temperature);
  const condition = CONDITIONS[w.code] ?? '';
  const label = { anchor: 'middle', weight: 500 } as const;
  let o = text(24, 30, `${WEEKDAYS[now.weekday]}, ${now.day} ${MONTHS[now.month - 1]}`, 24);
  if (marks.stale) o += rect(500, 6, 204, 32, BLACK) + text(602, 30, 'nieaktualne', 26, { anchor: 'middle', fill: WHITE, weight: 700 });
  if (marks.lowBattery) o += lowBatteryIcon(730, 11);
  o += icon(w.code, w.isDay, 14, 38, 132) + text(150, 146, temperature, temperature.length > 3 ? 92 : 122);
  o += text(362, 62, 'max', 20, { weight: 500 }) + text(362, 104, degrees(w.high), 44);
  o += text(462, 62, 'min', 20, { weight: 500 }) + text(462, 104, degrees(w.low), 44, { weight: 500 });
  o += text(362, 144, condition, condition.length > 20 ? 20 : condition.length > 16 ? 22 : 28, { weight: 500 });
  o += text(604, 70, 'porywy', 20, label) + text(604, 112, Math.round(w.gust), 42, { anchor: 'middle' }) + text(604, 138, 'km/h', 20, label);
  o += text(672, 70, 'UV', 20, label) + text(672, 112, w.uv === null ? '–' : Math.round(w.uv), 42, { anchor: 'middle' });
  o += moon(742, 76, 22, w.moonPhase);
  w.moonName.split(' ').forEach((word, i) => { o += text(742, 120 + i * 19, word, 19, label); });
  return o;
}

function curve(w: Weather, timeZone: string): string {
  const left = 58, right = 776, top = 172, axis = 377;
  const x = (time: number) => left + (time - w.dayStart) / (w.dayEnd - w.dayStart) * (right - left);
  const temperatures = w.hours.map(h => h.temperature);
  const bottom = Math.floor(Math.min(w.low, ...temperatures) - 1), ceiling = Math.ceil(Math.max(w.high, ...temperatures) + 1);
  const y = (temperature: number) => 312 - (temperature - bottom) / (ceiling - bottom) * 110;

  let o = rect(left, top, x(w.sunrise) - left, 206, NIGHT) + rect(x(w.sunset), top, right - x(w.sunset), 206, NIGHT);
  o += text(52, y(w.low) + 7, degrees(w.low), 22, { anchor: 'end' });
  o += text(52, Math.min(y(w.high) + 7, y(w.low) - 16), degrees(w.high), 22, { anchor: 'end' });
  o += line(left, y(w.low), right, y(w.low), MID, 1) + line(left, y(w.high), right, y(w.high), MID, 1);

  // Each rain amount belongs to the hour before its timestamp, so midnight's own value is yesterday's.
  const rainy = w.hours.slice(1);
  const most = Math.max(2, ...rainy.map(h => h.rain)), total = rainy.reduce((sum, h) => sum + h.rain, 0);
  const barHeight = (rain: number) => rain < 0.1 ? 0 : rain / most * 46;
  for (const h of rainy) {
    const from = x(h.time - 3600);
    if (barHeight(h.rain)) o += rect(from + 0.4, 376 - barHeight(h.rain), x(h.time) - from - 1.4, barHeight(h.rain), DARK);
  }
  o += line(left, axis, right, axis);
  o += `<path d="${smoothPath(w.hours.map(h => [x(h.time), y(h.temperature)]))}" fill="none" stroke="${BLACK}" stroke-width="4"/>`;

  w.hours.forEach((h, i) => {
    const hour = toLocal(h.time, timeZone).hour, last = i === w.hours.length - 1;
    if (hour % 4 !== 0) return;
    const anchor = i === 0 ? 'start' : last ? 'end' : 'middle';
    o += text(x(h.time), 400, last ? 24 : hour, 22, { anchor });
    if (last) o += text(right, 422, 'km/h', 18, { anchor, weight: 500 });
    else o += windArrow(x(h.time) + (i ? -14 : 8), 415, h.windFrom) + text(x(h.time) + (i ? -2 : 22), 422, Math.round(h.wind), 22, { weight: 500 });
  });

  // Tall bars in the small hours would run into the rain total, so it moves up just clear of them.
  const crowded = rainy.slice(0, 5).some(h => barHeight(h.rain) > 28);
  o += text(left + 6, crowded ? 328 : 342, total >= 0.1 ? `deszcz ${total.toFixed(1).replace('.', ',')} mm` : 'bez opadów', 22, { weight: 500 });

  const nowX = x(w.updateTime), index = Math.floor((w.updateTime - w.dayStart) / 3600);
  const before = w.hours[index]!, after = w.hours[index + 1]!;
  const nowT = before.temperature + (after.temperature - before.temperature) * (w.updateTime - before.time) / 3600;
  o += line(nowX, 196, nowX, axis, BLACK, 2, 'stroke-dasharray="5 4"');
  o += `<circle cx="${nowX}" cy="${y(nowT)}" r="8" fill="${WHITE}" stroke="${BLACK}" stroke-width="4"/>`;
  const tagX = Math.min(Math.max(nowX, left + 36), right - 36), now = toLocal(w.updateTime, timeZone);
  o += rect(tagX - 34, top, 68, 27, BLACK) + text(tagX, 193, `${now.hour}:${String(now.minute).padStart(2, '0')}`, 24, { anchor: 'middle', fill: WHITE });
  return o;
}

function dayCard(d: Weather['days'][number], position: number): string {
  const x = 24 + position * 256, high = degrees(d.high), low = degrees(d.low);
  const size = Math.max(high.length, low.length) > 3 ? 31 : 36, wind = Math.round(d.wind);
  return rect(x + 1, 435, 238, 136, WHITE, `stroke="${BLACK}" stroke-width="2" rx="6"`)
    + text(x + 14, 463, WEEKDAYS[d.weekday]!, 26) + icon(d.code, true, x + 158, 440, 72)
    + text(x + 14, 488, 'max', 20, { weight: 500 }) + text(x + 14, 523, high, size)
    + text(x + 88, 488, 'min', 20, { weight: 500 }) + text(x + 88, 523, low, size, { weight: 500 })
    + text(x + 14, 558, `opady ${d.rainChance === null ? '–' : `${Math.round(d.rainChance)}%`}`, 22, { weight: 500 })
    + windArrow(x + 142, 551, d.windFrom) + text(x + 154, 558, `${wind} km/h`, wind > 99 ? 20 : 22, { weight: 500 });
}
