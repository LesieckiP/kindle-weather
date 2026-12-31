// Every word on the Screen, one set per language. To add a language, add a set here and run the tests: they check that it fits.
import type { MoonName } from './forecast.ts';

export type Language = 'pl' | 'en';

export interface Texts {
  /** `weekday` 0 is Sunday, `month` 1 is January. */
  date(weekday: number, day: number, month: number): string;
  /** From Sunday. */
  weekdays: string[];
  /** By WMO weather code. */
  conditions: Record<number, string>;
  /** Each word goes on its own line. */
  moon: Record<MoonName, string>;
  max: string;
  min: string;
  gusts: string;
  precipitation: string;
  noPrecipitation: string;
  decimalPoint: string;
  stale: string;
  credit: string;
}

const POLISH_WEEKDAYS = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
const POLISH_MONTHS = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const ENGLISH_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ENGLISH_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const ordinal = (n: number) => {
  const teen = n >= 11 && n <= 13;
  return `${n}${(!teen && ['th', 'st', 'nd', 'rd'][n % 10]) || 'th'}`;
};

export const LANGUAGES: Record<Language, Texts> = {
  pl: {
    date: (weekday, day, month) => `${POLISH_WEEKDAYS[weekday]}, ${day} ${POLISH_MONTHS[month - 1]}`,
    weekdays: POLISH_WEEKDAYS,
    conditions: {
      0: 'bezchmurnie', 1: 'prawie bezchmurnie', 2: 'częściowe zachmurzenie', 3: 'pochmurno', 45: 'mgła', 48: 'mgła z szadzią',
      51: 'słaba mżawka', 53: 'mżawka', 55: 'gęsta mżawka', 56: 'marznąca mżawka', 57: 'marznąca mżawka',
      61: 'słaby deszcz', 63: 'deszcz', 65: 'ulewa', 66: 'marznący deszcz', 67: 'marznący deszcz',
      71: 'słaby śnieg', 73: 'śnieg', 75: 'śnieżyca', 77: 'ziarnisty śnieg',
      80: 'przelotny deszcz', 81: 'przelotny deszcz', 82: 'gwałtowne ulewy', 85: 'przelotny śnieg', 86: 'przelotny śnieg',
      95: 'burza', 96: 'burza z gradem', 99: 'burza z gradem',
    },
    moon: {
      'new': 'nów', 'waxing crescent': 'przybywający sierp', 'first quarter': 'pierwsza kwadra', 'waxing gibbous': 'przybywający garb',
      'full': 'pełnia', 'waning gibbous': 'ubywający garb', 'last quarter': 'ostatnia kwadra', 'waning crescent': 'ubywający sierp',
    },
    max: 'max',
    min: 'min',
    gusts: 'porywy',
    precipitation: 'opady',
    noPrecipitation: 'bez opadów',
    decimalPoint: ',',
    stale: 'nieaktualne',
    credit: 'Dane: Open-Meteo.com (CC BY 4.0)',
  },
  en: {
    date: (weekday, day, month) => `${ENGLISH_WEEKDAYS[weekday]}, ${ordinal(day)} ${ENGLISH_MONTHS[month - 1]}`,
    weekdays: ENGLISH_WEEKDAYS,
    conditions: {
      0: 'clear sky', 1: 'mostly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'fog', 48: 'freezing fog',
      51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle', 56: 'freezing drizzle', 57: 'freezing drizzle',
      61: 'light rain', 63: 'rain', 65: 'heavy rain', 66: 'freezing rain', 67: 'freezing rain',
      71: 'light snow', 73: 'snow', 75: 'heavy snow', 77: 'snow grains',
      80: 'rain showers', 81: 'rain showers', 82: 'violent showers', 85: 'snow showers', 86: 'snow showers',
      95: 'thunderstorm', 96: 'storm with hail', 99: 'storm with hail',
    },
    moon: {
      'new': 'new moon', 'waxing crescent': 'waxing crescent', 'first quarter': 'first quarter', 'waxing gibbous': 'waxing gibbous',
      'full': 'full moon', 'waning gibbous': 'waning gibbous', 'last quarter': 'last quarter', 'waning crescent': 'waning crescent',
    },
    max: 'max',
    min: 'min',
    gusts: 'gusts',
    precipitation: 'precip',
    noPrecipitation: 'no precipitation',
    decimalPoint: '.',
    stale: 'out of date',
    credit: 'Data: Open-Meteo.com (CC BY 4.0)',
  },
};
