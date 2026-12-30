import { addDays, calendarDate, daysBetween, weekdayOf } from '../time/dates';
import type { CalendarDate } from '../time/zones';
import { FILLERS, MONTHS, NAMED_DAYS, NAMED_TIMES, NOW, WEEKDAYS } from './words';

/** What somebody typed in the box, taken apart. */
export interface Asked {
  time: { hour: number; minute: number } | null;
  date: CalendarDate | null;
  /** They asked to go back to the present. */
  now: boolean;
  /** What is left: probably a city. */
  place: string;
  /** A time or a date that does not exist, as typed: "25h", "31/2". */
  impossible: string | null;
}

interface Context {
  /** Whether 3/4 is 4 March, as in the United States, or 3 April. */
  monthFirst: boolean;
  /** Today where the person is. */
  today: CalendarDate;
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
    .replace(/([ap])\.\s?m\.?/g, '$1m')
    .replace(/meio-dia/g, 'meio dia')
    .replace(/meia-noite/g, 'meia noite')
    .replace(/-feira/g, '')
    .replace(/[,;?!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Reads a request in either language, whatever the screen's.
 *
 * ```ts
 * readRequest('amanhã 15h30 em Lisboa', { monthFirst: false, today });
 * // { time: { hour: 15, minute: 30 }, date: <tomorrow>, place: 'lisboa', … }
 * ```
 */
export function readRequest(text: string, context: Context): Asked {
  const rest: Rest = { text: plain(text), impossible: null };
  const now = take(rest, anyOf(NOW)) !== null;
  const date = readDate(rest, context);
  const time = readTime(rest);
  return { time, date, now, place: trimFillers(rest.text), impossible: rest.impossible };
}

function trimFillers(text: string): string {
  const filler = FILLERS.find((word) => text === word || text.startsWith(`${word} `));
  if (filler) return trimFillers(text.slice(filler.length).trim());
  const last = FILLERS.find((word) => text.endsWith(` ${word}`));
  return last ? trimFillers(text.slice(0, -last.length).trim()) : text;
}

function readDate(rest: Rest, { monthFirst, today }: Context): CalendarDate | null {
  return (
    readNamedDay(rest, today) ??
    readIsoDate(rest) ??
    readSlashDate(rest, monthFirst, today) ??
    readMonthDate(rest, today) ??
    readWeekday(rest, today)
  );
}

function readNamedDay(rest: Rest, today: CalendarDate): CalendarDate | null {
  const match = take(rest, anyOf(NAMED_DAYS.map(([word]) => word)));
  const named = NAMED_DAYS.find(([word]) => word === match?.[1]);
  return named ? addDays(today, named[1]) : null;
}

function readWeekday(rest: Rest, today: CalendarDate): CalendarDate | null {
  const [, word = ''] = take(rest, anyOf(Object.keys(WEEKDAYS))) ?? [];
  const weekday = WEEKDAYS[word];
  if (weekday === undefined) return null;
  return addDays(today, (weekday - weekdayOf(today) + 7) % 7);
}

function readIsoDate(rest: Rest): CalendarDate | null {
  const match = take(rest, /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (!match) return null;
  const [typed = '', year, month, day] = match;
  return checked(rest, typed, Number(year), Number(month), Number(day));
}

function readSlashDate(rest: Rest, monthFirst: boolean, today: CalendarDate) {
  const match = take(rest, /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/);
  if (!match) return null;
  const [typed = '', first, second, year] = match;
  const pair = [Number(first), Number(second)];
  // The usual order, unless it makes no sense and the other one does.
  const dayFirst = monthFirst ? (pair[0] ?? 0) > 12 : (pair[1] ?? 0) <= 12;
  const [day = 0, month = 0] = dayFirst ? pair : pair.toReversed();
  return withYear(rest, typed, month, day, year ?? '', today);
}

function readMonthDate(rest: Rest, today: CalendarDate): CalendarDate | null {
  const months = Object.keys(MONTHS).join('|');
  const dayFirst = take(
    rest,
    new RegExp(
      `\\b(\\d{1,2})(?:o|st|nd|rd|th)?(?: de| of)? (${months})(?![a-z])(?:(?: de)? (\\d{4}))?`,
    ),
  );
  if (dayFirst) {
    const [typed = '', day, month = '', year = ''] = dayFirst;
    return withYear(rest, typed, MONTHS[month] ?? 0, Number(day), year, today);
  }
  const monthFirst = take(
    rest,
    new RegExp(`(?<![a-z])(${months}) (\\d{1,2})(?:st|nd|rd|th)?(?![\\dh:])(?: (\\d{4}))?`),
  );
  if (!monthFirst) return null;
  const [typed = '', month = '', day, year = ''] = monthFirst;
  return withYear(rest, typed, MONTHS[month] ?? 0, Number(day), year, today);
}

/** Without a year, the next time that date comes. */
function withYear(
  rest: Rest,
  typed: string,
  month: number,
  day: number,
  year: string,
  today: CalendarDate,
): CalendarDate | null {
  if (year) return checked(rest, typed, Number(year.length === 2 ? `20${year}` : year), month, day);
  // 29 February has to look further ahead than the next year.
  for (let ahead = 0; ahead <= 8; ahead += 1) {
    const date = calendarDate(today.year + ahead, month, day);
    if (date && daysBetween(today, date) >= 0) return date;
  }
  return checked(rest, typed, today.year, month, day);
}

function checked(rest: Rest, typed: string, year: number, month: number, day: number) {
  const date = calendarDate(year, month, day);
  if (!date) rest.impossible = typed;
  return date;
}

const HALF = { manha: 'am', madrugada: 'am', tarde: 'pm', noite: 'pm' } as const;

const TIME_PATTERNS = [
  /\b(\d{1,2})\s?(?:h|:)\s?(\d{2})\s?(am|pm|da manha|da tarde|da noite|da madrugada)?\b/,
  /\b(\d{1,2})( e meia)?\s?(am|pm|da manha|da tarde|da noite|da madrugada)\b/,
  /\b(\d{1,2})( e meia)\b/,
  /\b(\d{1,2})\s?(?:hs|hrs|horas|hora|hours|h|o'clock|oclock)()\s?(da manha|da tarde|da noite|da madrugada)?\b/,
  /(?<![a-z])(?:as|at)\s(\d{1,2})\b/,
  /^(\d{1,2})(?=\s[a-z])/,
  /^(\d{1,2})$/,
];

function readTime(rest: Rest): Asked['time'] {
  const [, name = ''] = take(rest, anyOf(Object.keys(NAMED_TIMES))) ?? [];
  const named = NAMED_TIMES[name];
  if (named !== undefined) return { hour: named, minute: 0 };
  for (const pattern of TIME_PATTERNS) {
    const match = take(rest, pattern);
    if (match) return checkTime(rest, match);
  }
  return null;
}

function checkTime(rest: Rest, [typed = '', hour, minute = '', half = '']: string[]) {
  const time = {
    hour: toTwentyFour(Number(hour), half),
    minute: minute === ' e meia' ? 30 : Number(minute || 0),
  };
  // Midnight is also written as the end of the day.
  if (time.hour === 24 && time.minute === 0) return { hour: 0, minute: 0 };
  if (time.hour <= 23 && time.minute <= 59) return time;
  rest.impossible = typed.trim();
  return null;
}

function toTwentyFour(hour: number, half: string): number {
  const word = half.replace('da ', '');
  const side = word in HALF ? HALF[word as keyof typeof HALF] : word;
  if (side === 'pm' && hour < 12) return hour + 12;
  // "12 da noite" is midnight, the one evening hour that starts a day.
  if (hour === 12 && (side === 'am' || word === 'noite')) return 0;
  return hour;
}
