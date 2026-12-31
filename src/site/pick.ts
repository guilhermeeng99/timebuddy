import type { LocalHour, Span } from '../time/hours';
import { MINUTE } from '../time/zones';
import { drawnHours } from './track';

/** What an hour under the pointer means. The part that touches the page is board-screen.ts. */

/** The step of the app's own ruler. */
export const STEP = 15 * MINUTE;

/** The quarter of an hour at a point of the day, from 0 at its left end to 1 at its right. */
export function quarterAt(share: number, { from, until }: Span): number {
  const quarters = Math.round((share * (until - from)) / STEP);
  return Math.min(until - STEP, Math.max(from, from + quarters * STEP));
}

/** Which of the dots drawn for a row holds an instant, or -1 when it falls outside them. */
export const dotAt = (hours: readonly LocalHour[], drawn: Span, utcInstant: number): number =>
  drawnHours(hours, drawn).findIndex((hour) => holds(hour, utcInstant));

export const holds = ({ from, until }: Span, utcInstant: number): boolean =>
  from <= utcInstant && utcInstant < until;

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
