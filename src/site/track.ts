import { type ClockFormat, formatHour } from '../time/format';
import type { LocalHour, Span } from '../time/hours';
import { HOUR } from '../time/zones';
import { each, short } from './html';

/** Hours since the beginning of the stretch drawn, which is how CSS places things. */
export const hoursInto = (drawn: Span, utcInstant: number): number =>
  (utcInstant - drawn.from) / HOUR;

const middle = ({ from, until }: Span) => (from + until) / 2;

/** The hours that get a dot: those with at least half of them inside the stretch drawn. */
export const drawnHours = (hours: readonly LocalHour[], drawn: Span): LocalHour[] =>
  hours.filter((hour) => middle(hour) >= drawn.from && middle(hour) <= drawn.until);

/**
 * The dots of one row. Each stands in the middle of an hour of that city's own
 * clock, so a half-hour zone falls half a step to the side by itself. The hour that
 * holds `marked` shows its number even when its dot is small.
 */
export function dotsHtml(
  hours: readonly LocalHour[],
  drawn: Span,
  clock: ClockFormat,
  marked: number | null = null,
) {
  return each(drawnHours(hours, drawn), (hour) => {
    const isMarked = marked !== null && hour.from <= marked && marked < hour.until;
    const name = `dot ${hour.band}${isMarked ? ' marked' : ''}`;
    const at = short(hoursInto(drawn, middle(hour)));
    return `<span class="${name}" style="--at:${at}">${formatHour(hour.hour, clock)}</span>`;
  });
}

/** Something that covers a stretch: the yellow on the ruler, the lane under it. */
export function stretchHtml(name: string, { from, until }: Span, drawn: Span): string {
  const at = short(hoursInto(drawn, from));
  return `<span class="${name}" style="--at:${at};--span:${short((until - from) / HOUR)}"></span>`;
}

/** A line across the row: red for now, dark for the hour somebody picked. */
export const lineHtml = (name: 'now' | 'picked', utcInstant: number, drawn: Span): string =>
  `<span class="${name}" style="--at:${short(hoursInto(drawn, utcInstant))}"></span>`;

/** The hour somebody picked, written over its line. The 24-hour one is shorter. */
export const flagHtml = (
  utcInstant: number,
  time: string,
  drawn: Span,
  clock: ClockFormat,
): string =>
  `<span class="flag ${clock}" style="--at:${short(hoursInto(drawn, utcInstant))}">${time}</span>`;

/** The box the pieces above are placed in. A screen reader gets words elsewhere. */
export const trackHtml = (drawn: Span, content: string, name = ''): string =>
  `<div class="track ${name}" style="--hours:${short(hoursInto(drawn, drawn.until))}" aria-hidden="true">${content}</div>`;
