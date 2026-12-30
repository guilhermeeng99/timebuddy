import { addDays, calendarDate, daysBetween, weekdayOf } from '../time/dates';
import type { CalendarDate } from '../time/zones';
import { anyOf, type Rest, refuse, take } from './text';
import { MONTHS, NAMED_DAYS, NEXT, SHORT_WEEKDAYS, WEEKDAYS } from './words';

/**
 * A date that may depend on what day it is: "tomorrow" in Tokyo is not always tomorrow
 * here, so whoever knows the city gives its today.
 */
export type AskedDate = (today: CalendarDate) => CalendarDate;

/** With `monthFirst`, 3/4 is 4 March, as in the United States, and not 3 April. */
export function readDate(rest: Rest, monthFirst: boolean): AskedDate | null {
  const date =
    readNamedDay(rest) ??
    readIsoDate(rest) ??
    readSlashDate(rest, monthFirst) ??
    readMonthDate(rest);
  const repeated = readDayOfMonth(rest);
  const day = date ?? repeated;
  if (!day) return readWeekday(rest, WEEKDAYS);
  // "Sexta, 8 de janeiro": the date already says it, and the weekday would pass for a city.
  readWeekday(rest, ANY_WEEKDAY);
  return day;
}

/** "Mon" also begins Montreal, so a short weekday is one only beside a time. */
export const readShortWeekday = (rest: Rest) => readWeekday(rest, SHORT_WEEKDAYS);

const ANY_WEEKDAY = { ...WEEKDAYS, ...SHORT_WEEKDAYS };

function readNamedDay(rest: Rest): AskedDate | null {
  const [, word] = take(rest, anyOf(NAMED_DAYS.map(([name]) => name))) ?? [];
  const named = NAMED_DAYS.find(([name]) => name === word);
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
  const [typed, year, month, day] = match;
  return inYear(rest, typed, Number(month), Number(day), year);
}

function readSlashDate(rest: Rest, monthFirst: boolean): AskedDate | null {
  const match = take(rest, /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/);
  if (!match) return null;
  const [typed, first, second, year] = match;
  const pair = [Number(first), Number(second)];
  // The usual order, unless it makes no sense and the other one does.
  const dayFirst = monthFirst ? (pair[0] ?? 0) > 12 : (pair[1] ?? 0) <= 12;
  const [day = 0, month = 0] = dayFirst ? pair : pair.toReversed();
  return inYear(rest, typed, month, day, year);
}

/** What may follow a number that is an hour and not a day: "janeiro 15 horas". */
const HOUR_AHEAD = String.raw`(?!\d|[:.]\d|\s?(?:am|pm|h|hs|hrs|horas?|hours?|da|o'clock)(?![a-z]))`;
const MONTH = `(${Object.keys(MONTHS).join('|')})`;

const DAY_FIRST = new RegExp(
  // Not after a colon: "9:15 Dec 25" is a quarter past nine. Nor after "at" when another
  // number follows the month: "at 3 March 14" is three o'clock. Jan Mayen and Mar del
  // Plata are places.
  String.raw`(?<![\w:.])(?<!\b(?:at|as) (?=\d{1,2} ${MONTH} \d{1,2}\b))` +
    String.raw`(?<day>\d{1,2})(?:o|st|nd|rd|th)?(?: de| of)? (?<month>${MONTH})` +
    String.raw`(?![a-z]| mayen| del )(?:(?: de)? (?<year>\d{4}))?`,
);

const MONTH_FIRST = new RegExp(
  // Rio de Janeiro and Chiang Mai end in a month. Adelaide only ends in "de".
  String.raw`(?<![a-z]|\b(?:de|chiang) )(?<month>${MONTH}) (?<day>\d{1,2})(?:st|nd|rd|th)?` +
    String.raw`${HOUR_AHEAD}(?: (?<year>\d{4}))?`,
);

function readMonthDate(rest: Rest): AskedDate | null {
  const match = take(rest, DAY_FIRST) ?? take(rest, MONTH_FIRST);
  if (!match) return null;
  const { day, month = '', year } = match.groups ?? {};
  return inYear(rest, match[0], MONTHS[month] ?? 0, Number(day), year);
}

/** "dia 15", "the 15th". */
const DAY_OF_MONTH = new RegExp(
  String.raw`(?<![a-z])dia (\d{1,2})${HOUR_AHEAD}|(?<![\w:./])(\d{1,2})(?:st|nd|rd|th)(?![a-z])`,
);

/** The next one there is. */
function readDayOfMonth(rest: Rest): AskedDate | null {
  const match = take(rest, DAY_OF_MONTH);
  if (!match) return null;
  const day = Number(match[1] ?? match[2]);
  if (day < 1 || day > 31) return refuse(rest, match[0]);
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
function inYear(rest: Rest, typed: string, month: number, day: number, typedYear = '') {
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
