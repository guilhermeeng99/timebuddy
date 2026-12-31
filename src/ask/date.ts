import { addDays, calendarDate, daysBetween, weekdayOf } from '../time/dates';
import type { CalendarDate } from '../time/zones';
import { anyOf, type Rest, refuse, take } from './text';
import { MONTHS, NAMED_DAYS, NEXT, SHORT_WEEKDAYS, WEEKDAYS } from './words';

/**
 * A date that may depend on what day it is: "tomorrow" in Tokyo is not always tomorrow
 * here, so whoever knows the city gives its today. Null when what was said is not one
 * day: "hoje, sexta" on a Wednesday.
 */
export type AskedDate = (today: CalendarDate) => CalendarDate | null;

type DateOn = (today: CalendarDate) => CalendarDate;

/** One thing said about the date. 1/8 may be two of them, and the usual one goes first. */
type Part = DateOn[];

/** With `monthFirst`, 3/4 is 4 March, as in the United States, and not 3 April. */
export function readDate(rest: Rest, monthFirst: boolean): AskedDate | null {
  const parts = [
    readNamedDay(rest),
    readIsoDate(rest) ?? readSlashDate(rest, monthFirst) ?? readMonthDate(rest),
    readDayOfMonth(rest),
  ].filter((part) => part !== null);
  const weekday = readWeekday(rest, parts.length ? ANY_WEEKDAY : WEEKDAYS);
  return inAgreement(weekday ? [...parts, weekday] : parts);
}

/** "Mon" also begins Montreal, so a short weekday is one only beside a time. */
export function readShortWeekday(rest: Rest): AskedDate | null {
  const weekday = readWeekday(rest, SHORT_WEEKDAYS);
  return weekday && inAgreement([weekday]);
}

/** "Fri 1/8" is 8 January, the reading that is a Friday. */
function inAgreement([first, ...others]: Part[]): AskedDate | null {
  if (!first) return null;
  // Asked on the day before, "next Friday", "dia 8" and "8/1" all have to say that day.
  const says = (part: Part, date: CalendarDate) =>
    part.some((dateOn) => daysBetween(dateOn(addDays(date, -1)), date) === 0);
  return (today) =>
    first.map((dateOn) => dateOn(today)).find((date) => others.every((part) => says(part, date))) ??
    null;
}

const ANY_WEEKDAY = { ...WEEKDAYS, ...SHORT_WEEKDAYS };

function readNamedDay(rest: Rest): Part | null {
  const [, word] = take(rest, anyOf(NAMED_DAYS.map(([name]) => name))) ?? [];
  const named = NAMED_DAYS.find(([name]) => name === word);
  return named ? [(today) => addDays(today, named[1])] : null;
}

/** "Wednesday" said on a Wednesday is today, and "next Wednesday" is not. */
function readWeekday(rest: Rest, names: Record<string, number>): Part | null {
  // Santo Domingo is not a Sunday.
  const [, word = ''] =
    take(rest, new RegExp(`(?<![a-z]|santo )(${Object.keys(names).join('|')})(?![a-z])`)) ?? [];
  const weekday = names[word];
  if (weekday === undefined) return null;
  const isNext = take(rest, anyOf(NEXT)) !== null;
  const dateOn = (today: CalendarDate) => {
    const days = (weekday - weekdayOf(today) + 7) % 7;
    return addDays(today, days === 0 && isNext ? 7 : days);
  };
  return [dateOn];
}

/** The ones of these that exist. Without any, what was typed is no date at all. */
function onlyReal(rest: Rest, typed: string, dates: (DateOn | null)[]): Part | null {
  const real = dates.filter((date) => date !== null);
  return real.length ? real : refuse(rest, typed);
}

function readIsoDate(rest: Rest): Part | null {
  const match = take(rest, /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (!match) return null;
  const [typed, year, month, day] = match;
  return onlyReal(rest, typed, [inYear(Number(month), Number(day), year)]);
}

function readSlashDate(rest: Rest, monthFirst: boolean): Part | null {
  const match = take(rest, /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/);
  if (!match) return null;
  const [typed, first, second, year] = match;
  const orders = [
    inYear(Number(second), Number(first), year),
    inYear(Number(first), Number(second), year),
  ];
  return onlyReal(rest, typed, monthFirst ? orders.toReversed() : orders);
}

/** What may follow a number that is an hour and not a day: "janeiro 15 horas". */
const HOUR_AHEAD = String.raw`(?!\d|[:.]\d|\s?(?:am|pm|h|hs|hrs|horas?|hours?|da|o'clock)(?![a-z]))`;
const MONTH = `(${Object.keys(MONTHS).join('|')})`;
const ORDINAL = '(?:o|st|nd|rd|th)';

const DAY_FIRST = new RegExp(
  // Not after a colon: "9:15 Dec 25" is a quarter past nine. Nor after "at" when another
  // number follows the month: "at 3 March 14th" is three o'clock. Jan Mayen and Mar del
  // Plata are places.
  String.raw`(?<![\w:.])(?<!\b(?:at|as) (?=\d{1,2} ${MONTH} \d{1,2}${ORDINAL}?\b))` +
    String.raw`(?<day>\d{1,2})${ORDINAL}?(?: de| of)? (?<month>${MONTH})` +
    String.raw`(?![a-z]| mayen| del )(?:(?: de)? (?<year>\d{4}))?`,
);

const MONTH_FIRST = new RegExp(
  // Rio de Janeiro and Chiang Mai end in a month. Adelaide only ends in "de".
  String.raw`(?<![a-z]|\b(?:de|chiang) )(?<month>${MONTH}) (?<day>\d{1,2})(?:st|nd|rd|th)?` +
    String.raw`${HOUR_AHEAD}(?: (?<year>\d{4}))?`,
);

function readMonthDate(rest: Rest): Part | null {
  const match = take(rest, DAY_FIRST) ?? take(rest, MONTH_FIRST);
  if (!match) return null;
  const { day, month = '', year } = match.groups ?? {};
  return onlyReal(rest, match[0], [inYear(MONTHS[month] ?? 0, Number(day), year)]);
}

/** "dia 15", "the 15th". */
const DAY_OF_MONTH = new RegExp(
  String.raw`(?<![a-z])dia (\d{1,2})${HOUR_AHEAD}|(?<![\w:./])(\d{1,2})(?:st|nd|rd|th)(?![a-z])`,
);

/** The next one there is. */
function readDayOfMonth(rest: Rest): Part | null {
  const match = take(rest, DAY_OF_MONTH);
  if (!match) return null;
  const day = Number(match[1] ?? match[2]);
  if (day < 1 || day > 31) return refuse(rest, match[0]);
  const dateOn = (today: CalendarDate) => {
    for (let ahead = 0; ahead <= 2; ahead += 1) {
      const months = today.month - 1 + ahead;
      const date = calendarDate(today.year + Math.floor(months / 12), (months % 12) + 1, day);
      if (date && daysBetween(today, date) >= 0) return date;
    }
    return today;
  };
  return [dateOn];
}

/** A leap year, which has every date that exists. */
const LEAP_YEAR = 2028;

/** Without a year, the next time that date comes. Null for one that never does. */
function inYear(month: number, day: number, typedYear = ''): DateOn | null {
  const year = typedYear && Number(typedYear.length === 2 ? `20${typedYear}` : typedYear);
  const date = calendarDate(year || LEAP_YEAR, month, day);
  if (!date) return null;
  if (year) return () => date;
  return (today) => {
    // 29 February has to look further ahead than the next year.
    for (let ahead = 0; ahead <= 8; ahead += 1) {
      const next = calendarDate(today.year + ahead, month, day);
      if (next && daysBetween(today, next) >= 0) return next;
    }
    return date;
  };
}
