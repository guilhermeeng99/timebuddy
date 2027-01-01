import type { CalendarDate, LocalTime } from './zones';

export type ClockFormat = 'h24' | 'h12';

const two = (value: number) => String(value).padStart(2, '0');

/**
 * ```ts
 * formatClock({ hour: 15, minute: 5, second: 0 }, 'h24'); // '15:05'
 * formatClock({ hour: 15, minute: 5, second: 0 }, 'h12'); // '3:05 PM'
 * ```
 */
export function formatClock(
  { hour, minute, second }: Pick<LocalTime, 'hour' | 'minute' | 'second'>,
  format: ClockFormat,
  showSeconds = false,
): string {
  const tail = `${two(minute)}${showSeconds ? `:${two(second)}` : ''}`;
  const time = `${formatHour(hour, format)}:${tail}`;
  return format === 'h24' ? time : `${time} ${halfOfDay(hour)}`;
}

/**
 * The number of an hour on the ruler and in the bars, always in the format of the clocks
 * beside them. On 12 hours it needs `halfOfDay` somewhere near.
 *
 * ```ts
 * formatHour(15, 'h24'); // '15'
 * formatHour(15, 'h12'); // '3'
 * ```
 */
export const formatHour = (hour: number, format: ClockFormat): string =>
  format === 'h24' ? two(hour) : String(hour % 12 || 12);

export const halfOfDay = (hour: number): 'AM' | 'PM' => (hour < 12 ? 'AM' : 'PM');

/** Difference to UTC: `+05:30`. The minus is a real one, so it is read aloud. */
export function formatOffset(minutes: number): string {
  const size = Math.abs(minutes);
  return `${minutes < 0 ? '−' : '+'}${two(Math.floor(size / 60))}:${two(size % 60)}`;
}

/** Difference between two cities: `+3h`, `−5h30`. Null when there is none. */
export function formatDifference(minutes: number): string | null {
  if (minutes === 0) return null;
  const size = Math.abs(minutes);
  const rest = size % 60 ? two(size % 60) : '';
  return `${minutes < 0 ? '−' : '+'}${Math.floor(size / 60)}h${rest}`;
}

const DATE_STYLES = {
  /** Wed 30 Dec */
  short: { weekday: 'short', day: 'numeric', month: 'short' },
  /** Wed 29 Dec 2027 */
  shortYear: { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' },
  /** Wednesday 30 December */
  long: { weekday: 'long', day: 'numeric', month: 'long' },
  /** Wednesday 29 December 2027 */
  longYear: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  /** 30 December 2026 */
  full: { day: 'numeric', month: 'long', year: 'numeric' },
  /** 30 Dec */
  dayMonth: { day: 'numeric', month: 'short' },
  /** 29 Dec 2027 */
  dayMonthYear: { day: 'numeric', month: 'short', year: 'numeric' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

const formatters = new Map<string, Intl.DateTimeFormat>();

/**
 * Names a date the way it is written in the person's region. `Intl` only supplies the words here: the
 * date is already local, so it is read as UTC and no zone rule is involved.
 */
export function formatDate(
  { year, month, day }: CalendarDate,
  locale: string,
  style: keyof typeof DATE_STYLES,
): string {
  const key = `${locale} ${style}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { ...DATE_STYLES[style], timeZone: 'UTC' });
    formatters.set(key, formatter);
  }
  return formatter.format(Date.UTC(year, month - 1, day)).replaceAll('.', '');
}

const WITH_YEAR = { short: 'shortYear', long: 'longYear', dayMonth: 'dayMonthYear' } as const;

/**
 * A date on the board. It travels ten years to each side, so a year that is not this
 * one has to be said: "29 Dec" typed on the 30th is almost a year away.
 *
 * ```ts
 * formatDay({ year: 2030, month: 10, day: 27 }, 'en-GB', today, 'dayMonth'); // '27 Oct 2030'
 * ```
 */
export const formatDay = (
  date: CalendarDate,
  locale: string,
  today: CalendarDate,
  style: keyof typeof WITH_YEAR = 'short',
): string => formatDate(date, locale, date.year === today.year ? style : WITH_YEAR[style]);

/**
 * Whether 3/4 is 4 March there, as in the United States, or 3 April. Asked without the
 * year, which comes before both in Japan and says nothing about them.
 */
export const readsMonthFirst = (locale: string): boolean =>
  new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric' }).formatToParts(0)[0]
    ?.type === 'month';
