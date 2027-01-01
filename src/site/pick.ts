import type { HourBand } from '../time/band';
import type { LocalHour, Span } from '../time/hours';
import { HOUR, MINUTE } from '../time/zones';

/** What an hour under the pointer means. The part that touches the page is marks.ts. */

/** The step of the app's own ruler. */
export const STEP = 15 * MINUTE;

/** The quarter of an hour at a point of the day, from 0 at its left end to 1 at its right. */
export function quarterAt(share: number, { from, until }: Span): number {
  const quarters = Math.round((share * (until - from)) / STEP);
  return Math.min(until - STEP, Math.max(from, from + quarters * STEP));
}

export const holds = ({ from, until }: Span, utcInstant: number): boolean =>
  from <= utcInstant && utcInstant < until;

/** The hour of a city that holds an instant. Outside the hours drawn, the nearest end. */
function hourHolding(hours: readonly LocalHour[], utcInstant: number): LocalHour {
  const found = hours.find((hour) => holds(hour, utcInstant)) ?? hours.at(-1);
  if (!found) throw new RangeError('a row needs at least one hour');
  return found;
}

export const bandAt = (hours: readonly LocalHour[], utcInstant: number): HourBand =>
  hourHolding(hours, utcInstant).band;

/**
 * Where the bead of a row stands, in hours from the start of what is drawn, and the hour it
 * shows. It is always one hour wide, so an hour cut by the edge of the day still has room
 * for its number.
 */
export function beadOf(
  hours: readonly LocalHour[],
  drawn: Span,
  utcInstant: number,
): { from: number; hour: number } {
  const { from, hour } = hourHolding(hours, utcInstant);
  const start = Math.min(drawn.until - HOUR, Math.max(drawn.from, from));
  return { from: (start - drawn.from) / HOUR, hour };
}

/** The hour of a dial with midnight at the top, for a point counted from its centre. */
export function hourAround(right: number, down: number): number {
  const turn = Math.atan2(right, -down) / (2 * Math.PI);
  return ((turn + 1) % 1) * 24;
}

/**
 * The digits of a time that are not where they were, counted from the end: from 9:59 to
 * 10:00 every one of them is new, and from 9:45 to 10:45 only the hour is.
 */
export function newDigits(before: string, after: string): boolean[] {
  const ahead = after.length - before.length;
  return [...after].map((digit, place) => before[place - ahead] !== digit);
}
