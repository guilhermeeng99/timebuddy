import type { HourBand } from '../time/band';
import { type ClockFormat, formatHour } from '../time/format';
import type { LocalHour, Span } from '../time/hours';
import { short } from './html';
import { bandAt, beadOf } from './pick';
import { hoursInto } from './track';

/** Points a drawing at an hour. What marks it moves, and no bar is ever drawn again for it. */

/** Each row answers a little after the one above it. */
export const APART_MS = 24;

/** Gives a level another kind of hour. The stylesheet takes its bar there, after `delay`. */
export function setLevel(level: HTMLElement, band: HourBand, delay = 0): void {
  level.style.setProperty('--wait', `${delay}ms`);
  level.dataset.band = band;
}

/** Lets what is drawn swell around `--near`, or rest. */
export function stir(drawing: HTMLElement | SVGElement, hour: number | null): void {
  drawing.classList.toggle('stirred', hour !== null);
  if (hour !== null) drawing.style.setProperty('--near', hour.toFixed(2));
}

interface Rows {
  day: Span;
  rows: readonly { hours: LocalHour[] }[];
}

/**
 * The string, the beads and the levels of a board at an instant. Gives back the beads that
 * went to another hour.
 */
export function pointRows(
  box: HTMLElement,
  { day, rows }: Rows,
  utcInstant: number,
  clock: ClockFormat,
): HTMLElement[] {
  box.style.setProperty('--near', short(hoursInto(day, utcInstant)));
  return [...box.querySelectorAll<HTMLElement>('li.row')].flatMap((row, i) => {
    const hours = rows[i]?.hours;
    const level = row.querySelector<HTMLElement>('.level');
    const bead = row.querySelector<HTMLElement>('.bead');
    if (!hours || !level || !bead) return [];
    setLevel(level, bandAt(hours, utcInstant), i * APART_MS);
    const { from, hour } = beadOf(hours, day, utcInstant);
    const before = bead.style.getPropertyValue('--from');
    if (before === short(from)) return [];
    bead.style.setProperty('--from', short(from));
    bead.textContent = formatHour(hour, clock);
    return [bead];
  });
}
