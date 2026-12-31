import type { Settings } from './settings.ts';
import { fromLocal, toLocal } from './time.ts';

/** A request this close before an Update time counts as that Update, so the Kindle does not wake twice. */
const EARLY_SECONDS = 10 * 60;

export function secondsToNextUpdate(now: number, { updateTimes, timeZone }: Pick<Settings, 'updateTimes' | 'timeZone'>): number {
  const { year, month, day } = toLocal(now, timeZone);
  for (let offset = 0; offset <= 2; offset++) {
    for (const minutes of updateTimes) {
      const at = fromLocal(year, month, day + offset, Math.floor(minutes / 60), minutes % 60, timeZone);
      if (at - now > EARLY_SECONDS) return Math.ceil(at - now);
    }
  }
  throw new Error('No Update times configured');
}
