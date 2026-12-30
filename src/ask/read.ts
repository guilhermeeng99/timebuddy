import { addDays, calendarDate, daysBetween, weekdayOf } from '../time/dates';
import type { CalendarDate } from '../time/zones';
import {
  FILLERS,
  MONTHS,
  NAMED_DAYS,
  NAMED_TIMES,
  NEXT,
  NOW,
  SHORT_WEEKDAYS,
  WEEKDAYS,
} from './words';

/**
 * A date that may depend on what day it is: "tomorrow" in Tokyo is not always tomorrow
 * here, so whoever knows the city gives its today.
 */
export type AskedDate = (today: CalendarDate) => CalendarDate;

/** What somebody typed in the box, taken apart. */
export interface Asked {
  /** 24:00 is the midnight that ends the date, and 00:00 the one that starts it. */
  time: { hour: number; minute: number } | null;
  date: AskedDate | null;
  /** Minutes from now: "in 2 hours". */
  ahead: number | null;
  /** They asked about the present, or to go back to it. */
  now: boolean;
  /** What is left: probably a city. */
  place: string;
  /** A time or a date that does not exist, as typed: "25h", "31/2". */
  impossible: string | null;
}

interface Context {
  /** Whether 3/4 is 4 March, as in the United States, or 3 April. */
  monthFirst: boolean;
}

/** The text still to be read. Each reader takes its part out of it. */
interface Rest {
  text: string;
  impossible: string | null;
}

/** Takes the first match out of the text and returns its groups. */
function take(rest: Rest, pattern: RegExp): string[] | null {
  const match = rest.text.match(pattern);
  if (!match) return null;
  rest.text = rest.text.replace(match[0], ' ').replace(/\s+/g, ' ').trim();
  return match.map((group) => group ?? '');
}

const anyOf = (words: string[]) => new RegExp(`(?<![a-z])(${words.join('|')})(?![a-z])`);

const plain = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[ºª]/g, 'o')
    .replace(/[’‘]/g, "'")
    .replace(/([ap])\.\s?m\.?/g, '$1m')
    .replace(/meio-dia/g, 'meio dia')
    .replace(/meia-noite/g, 'meia noite')
    .replace(/(segunda|terca|quarta|quinta|sexta)[- ]feira/g, '$1')
    .replace(/[,;?!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Reads a request in either language, whatever the screen's.
 *
 * ```ts
 * readRequest('amanhã 15h30 em Lisboa', { monthFirst: false });
 * // { time: { hour: 15, minute: 30 }, date: <the day after today>, place: 'lisboa', … }
 * ```
 */
export function readRequest(text: string, context: Context): Asked {
  const rest: Rest = { text: plain(text), impossible: null };
  let now = false;
  while (take(rest, anyOf(NOW))) now = true;
  const ahead = readAhead(rest);
  const longDate = readDate(rest, context);
  const time = readTime(rest);
  // "Mon" also begins Montreal, so it is a day only beside a time.
  const date = longDate ?? (time && readWeekday(rest, SHORT_WEEKDAYS));
  const place = trimFillers(rest.text);
  return { time, date, ahead, now, place, impossible: rest.impossible };
}

/** "in 2 hours", "daqui a 30 minutos". Read first, or it would be 2 in the morning. */
function readAhead(rest: Rest): number | null {
  const match = take(
    rest,
    /(?<![a-z])(?:em|in|daqui a|dentro de) (\d{1,3})\s?(?:(h|hs|hrs?|hours?|horas?)|m|min|mins|minutos?|minutes?)\b/,
  );
  if (!match) return null;
  const [, amount, isHours] = match;
  return Number(amount) * (isHours ? 60 : 1);
}

function trimFillers(text: string): string {
  // Without its accent, Pará is the same word as "para".
  if (text === 'para') return text;
  const filler = FILLERS.find((word) => text === word || text.startsWith(`${word} `));
  if (filler) return trimFillers(text.slice(filler.length).trim());
  const last = FILLERS.find((word) => text.endsWith(` ${word}`));
  return last ? trimFillers(text.slice(0, -last.length).trim()) : text;
}

const readDate = (rest: Rest, { monthFirst }: Context): AskedDate | null =>
  readNamedDay(rest) ??
  readIsoDate(rest) ??
  readSlashDate(rest, monthFirst) ??
  readMonthDate(rest) ??
  readWeekday(rest, WEEKDAYS) ??
  readDayOfMonth(rest);

function readNamedDay(rest: Rest): AskedDate | null {
  const match = take(rest, anyOf(NAMED_DAYS.map(([word]) => word)));
  const named = NAMED_DAYS.find(([word]) => word === match?.[1]);
  return named ? (today) => addDays(today, named[1]) : null;
}

/** "Wednesday" said on a Wednesday is today, and "next Wednesday" is not. */
function readWeekday(rest: Rest, names: Record<string, number>): AskedDate | null {
  // Santo Domingo is not a Sunday.
  const [, word = ''] =
    take(rest, new RegExp(`(?<![a-z]|santo )(${Object.keys(names).join('|')})(?![a-z])`)) ?? [];
  const weekday = names[word];
  if (weekday === undefined) return null;
  const isNext = take(rest, anyOf(NEXT)) !== null;
  return (today) => {
    const days = (weekday - weekdayOf(today) + 7) % 7;
    return addDays(today, days === 0 && isNext ? 7 : days);
  };
}

function readIsoDate(rest: Rest): AskedDate | null {
  const match = take(rest, /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (!match) return null;
  const [typed = '', year = '', month, day] = match;
  return inYear(rest, typed, Number(month), Number(day), year);
}

function readSlashDate(rest: Rest, monthFirst: boolean): AskedDate | null {
  const match = take(rest, /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/);
  if (!match) return null;
  const [typed = '', first, second, year = ''] = match;
  const pair = [Number(first), Number(second)];
  // The usual order, unless it makes no sense and the other one does.
  const dayFirst = monthFirst ? (pair[0] ?? 0) > 12 : (pair[1] ?? 0) <= 12;
  const [day = 0, month = 0] = dayFirst ? pair : pair.toReversed();
  return inYear(rest, typed, month, day, year);
}

/** What may follow a number that is an hour and not a day: "janeiro 15 horas". */
const HOUR_AHEAD = String.raw`(?!\d|[:.]\d|\s?(?:am|pm|h|hs|hrs|horas?|hours?|da|o'clock)(?![a-z]))`;

function readMonthDate(rest: Rest): AskedDate | null {
  const months = Object.keys(MONTHS).join('|');
  const dayFirst = take(
    rest,
    new RegExp(
      // Not after a colon: "9:15 Dec 25" is a quarter past nine. Jan Mayen and Mar del
      // Plata are places.
      `(?<![\\w:.])(\\d{1,2})(?:o|st|nd|rd|th)?(?: de| of)? (${months})(?![a-z]| mayen| del )(?:(?: de)? (\\d{4}))?`,
    ),
  );
  if (dayFirst) {
    const [typed = '', day, month = '', year = ''] = dayFirst;
    return inYear(rest, typed, MONTHS[month] ?? 0, Number(day), year);
  }
  const monthFirst = take(
    rest,
    // Rio de Janeiro and Chiang Mai end in a month.
    new RegExp(
      `(?<![a-z]|de |chiang )(${months}) (\\d{1,2})(?:st|nd|rd|th)?${HOUR_AHEAD}(?: (\\d{4}))?`,
    ),
  );
  if (!monthFirst) return null;
  const [typed = '', month = '', day, year = ''] = monthFirst;
  return inYear(rest, typed, MONTHS[month] ?? 0, Number(day), year);
}

/** "dia 15": the next one there is. */
function readDayOfMonth(rest: Rest): AskedDate | null {
  const match = take(rest, new RegExp(`(?<![a-z])dia (\\d{1,2})${HOUR_AHEAD}`));
  if (!match) return null;
  const day = Number(match[1]);
  if (day < 1 || day > 31) return refuse(rest, match[0] ?? '');
  return (today) => {
    for (let ahead = 0; ahead <= 2; ahead += 1) {
      const months = today.month - 1 + ahead;
      const date = calendarDate(today.year + Math.floor(months / 12), (months % 12) + 1, day);
      if (date && daysBetween(today, date) >= 0) return date;
    }
    return today;
  };
}

/** A leap year, which has every date that exists. */
const LEAP_YEAR = 2028;

/** Without a year, the next time that date comes. */
function inYear(rest: Rest, typed: string, month: number, day: number, typedYear: string) {
  const year = typedYear && Number(typedYear.length === 2 ? `20${typedYear}` : typedYear);
  const date = calendarDate(year || LEAP_YEAR, month, day);
  if (!date) return refuse(rest, typed);
  if (year) return () => date;
  return (today: CalendarDate) => {
    // 29 February has to look further ahead than the next year.
    for (let ahead = 0; ahead <= 8; ahead += 1) {
      const next = calendarDate(today.year + ahead, month, day);
      if (next && daysBetween(today, next) >= 0) return next;
    }
    return date;
  };
}

function refuse(rest: Rest, typed: string): null {
  rest.impossible = typed.trim();
  return null;
}

const HALF = { manha: 'am', madrugada: 'am', tarde: 'pm', noite: 'pm' } as const;

const PART = '(da manha|da tarde|da noite|da madrugada)';
const ALONE = String.raw`(?<![\w:./])`;

const TIME_PATTERNS = [
  // 15:30, 15h30, 15.30, 15h30min, 3:30 pm
  String.raw`${ALONE}(\d{1,2})(?:\s?h\s?|[:.])(\d{2})(?!\d)(?:\s?(?:hs|hrs|h|min)\b)?\s?(am|pm|${PART.slice(1, -1)})?\b`,
  String.raw`${ALONE}(\d{1,2})( e meia)?\s?(am|pm|${PART.slice(1, -1)})\b`,
  String.raw`${ALONE}(\d{1,2})( e meia)\b`,
  String.raw`${ALONE}(\d{1,2})\s?(?:hs|hrs|horas|hora|hours|h|o'clock|oclock)()\s?${PART}?\b`,
  String.raw`(?<![a-z])(?:as|at)\s(\d{1,2})\b`,
  String.raw`^(\d{1,2})(?=\s[a-z])`,
  String.raw`^(\d{1,2})$`,
].map((pattern) => new RegExp(pattern));

function readTime(rest: Rest): Asked['time'] {
  const [, name = ''] = take(rest, anyOf(Object.keys(NAMED_TIMES))) ?? [];
  const named = NAMED_TIMES[name];
  if (named) return named;
  for (const pattern of TIME_PATTERNS) {
    const match = take(rest, pattern);
    if (match) return checkTime(rest, match);
  }
  return null;
}

function checkTime(rest: Rest, [typed = '', typedHour, minute = '', half = '']: string[]) {
  const hour = toTwentyFour(Number(typedHour), half);
  const time = { hour, minute: minute === ' e meia' ? 30 : Number(minute || 0) };
  const isMidnight = hour === 24 && time.minute === 0;
  return isMidnight || (hour <= 23 && time.minute <= 59) ? time : refuse(rest, typed);
}

/** Past 24 when the hour does not fit its half of the day: "15am", "0pm". */
function toTwentyFour(hour: number, half: string): number {
  const word = half.replace('da ', '');
  const isStrict = word === 'am' || word === 'pm';
  if (isStrict && (hour > 12 || (word === 'pm' && hour === 0))) return Number.POSITIVE_INFINITY;
  const side = word in HALF ? HALF[word as keyof typeof HALF] : word;
  if (side === 'pm' && hour < 12) return hour + 12;
  // "12 da noite" is midnight, the one evening hour that starts a day.
  if (hour === 12 && (side === 'am' || word === 'noite')) return 0;
  return hour;
}
