// Local calendar arithmetic. Instants are unix seconds throughout.

export interface LocalTime {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  weekday: number; // 0 = Sunday
}

const formatters = new Map<string, Intl.DateTimeFormat>();

export function toLocal(instant: number, timeZone: string): LocalTime {
  let format = formatters.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-GB', {
      timeZone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
    });
    formatters.set(timeZone, format);
  }
  const p = Object.fromEntries(format.formatToParts(instant * 1000).map(x => [x.type, Number(x.value)]));
  const { year, month, day, hour, minute } = p as unknown as LocalTime;
  return { year, month, day, hour, minute, weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay() };
}

/** The instant of a local wall-clock time. `day` may overflow the month. */
export function fromLocal(year: number, month: number, day: number, hour: number, minute: number, timeZone: string): number {
  const wall = Date.UTC(year, month - 1, day, hour, minute) / 1000;
  const offsetAt = (instant: number) => {
    const l = toLocal(instant, timeZone);
    return Date.UTC(l.year, l.month - 1, l.day, l.hour, l.minute) / 1000 - Math.floor(instant / 60) * 60;
  };
  const guess = wall - offsetAt(wall);
  return wall - offsetAt(guess);
}

/** Start of the local day `offset` days from the one containing `instant`. */
export function localMidnight(instant: number, timeZone: string, offset = 0): number {
  const l = toLocal(instant, timeZone);
  return fromLocal(l.year, l.month, l.day + offset, 0, 0, timeZone);
}
