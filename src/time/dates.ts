import { type CalendarDate, DAY, type Zones } from './zones';

/** Days since 1970, so dates can be compared and stepped without a clock. */
const dayNumber = ({ year, month, day }: CalendarDate) => Date.UTC(year, month - 1, day) / DAY;

function dateFromDayNumber(days: number): CalendarDate {
  const fields = new Date(days * DAY);
  return {
    year: fields.getUTCFullYear(),
    month: fields.getUTCMonth() + 1,
    day: fields.getUTCDate(),
  };
}

export const addDays = (date: CalendarDate, days: number): CalendarDate =>
  dateFromDayNumber(dayNumber(date) + days);

export const sameDate = (a: CalendarDate, b: CalendarDate): boolean =>
  dayNumber(a) === dayNumber(b);

/** Whole days from `from` to `to`: 1 when `to` is the next day. */
export const daysBetween = (from: CalendarDate, to: CalendarDate): number =>
  dayNumber(to) - dayNumber(from);

/** 0 is Sunday. */
export const weekdayOf = (date: CalendarDate): number => (dayNumber(date) + 4) % 7;

/** `yyyy-mm-dd`, the form of `<input type="date">`. */
export function toIsoDate({ year, month, day }: CalendarDate): string {
  return [String(year).padStart(4, '0'), two(month), two(day)].join('-');
}

/** Null for anything that is not a real date, such as 2027-02-30. */
export function fromIsoDate(text: string): CalendarDate | null {
  const match = text.match(/^(\d{4})-(\d\d)-(\d\d)$/);
  if (!match) return null;
  return calendarDate(Number(match[1]), Number(match[2]), Number(match[3]));
}

/** Null when the month has no such day. */
export function calendarDate(year: number, month: number, day: number): CalendarDate | null {
  const date = { year, month, day };
  const real = dateFromDayNumber(dayNumber(date));
  return real.month === month && real.day === day ? date : null;
}

const two = (value: number) => String(value).padStart(2, '0');

/** How far the grid travels, in years to each side of today. */
const REACH = 10;

/** First and last date the grid may show, kept inside the table. */
export function dateLimits(zones: Zones, today: CalendarDate) {
  const first = { ...today, year: today.year - REACH, day: Math.min(today.day, 28) };
  const last = { ...today, year: today.year + REACH, day: Math.min(today.day, 28) };
  const tableStart = addDays(dateFromDayNumber(zones.firstInstant / DAY), 2);
  const tableEnd = addDays(dateFromDayNumber(zones.endInstant / DAY), -3);
  return {
    first: daysBetween(first, tableStart) > 0 ? tableStart : first,
    last: daysBetween(tableEnd, last) > 0 ? tableEnd : last,
  };
}
