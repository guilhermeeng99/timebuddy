import { type ClockFormat, formatHour } from '../time/format';
import type { LocalHour, Span } from '../time/hours';
import { HOUR } from '../time/zones';
import { each, short } from './html';
import { beadOf } from './pick';

/** Hours since the beginning of the stretch drawn, which is how CSS places things. */
export const hoursInto = (drawn: Span, utcInstant: number): number =>
  (utcInstant - drawn.from) / HOUR;

/** What is left of something inside the stretch drawn. */
const inside = ({ from, until }: Span, drawn: Span): Span => ({
  from: Math.max(from, drawn.from),
  until: Math.min(until, drawn.until),
});

/** Where a stretch stands, for the stylesheet. */
export const placeOf = ({ from, until }: Span, drawn: Span): string =>
  `--from:${short(hoursInto(drawn, from))};--span:${short((until - from) / HOUR)}`;

/** Hours of the same kind are one bar, which is round only where it begins and ends. */
function barName(hours: readonly LocalHour[], i: number, drawn: Span): string {
  const hour = hours[i];
  if (!hour) return 'bar';
  const isWhole = hour.from >= drawn.from && hour.until <= drawn.until;
  const marks = [
    hours[i - 1]?.band !== hour.band && 'first',
    hours[i + 1]?.band !== hour.band && 'last',
    !isWhole && 'cut',
  ];
  return ['bar', hour.band, ...marks.filter(Boolean)].join(' ');
}

/** Where the bar that an hour is part of begins and ends. Under the pointer it rises whole. */
function runOf(hours: readonly LocalHour[], i: number, drawn: Span): string {
  const isOther = ({ band }: LocalHour) => band !== hours[i]?.band;
  const first = hours[hours.slice(0, i).findLastIndex(isOther) + 1];
  const next = hours.find((hour, at) => at > i && isOther(hour));
  const from = Math.max(first?.from ?? drawn.from, drawn.from);
  const until = next?.from ?? drawn.until;
  return `--run-from:${short(hoursInto(drawn, from))};--run-until:${short(hoursInto(drawn, until))}`;
}

/**
 * The bars of one row: the better the hour, the taller. Each covers an hour of that city's
 * own clock, so a half-hour zone falls half a step to the side by itself.
 */
export const barsHtml = (hours: readonly LocalHour[], drawn: Span, clock: ClockFormat): string =>
  each(
    hours,
    (hour, i) =>
      `<span class="${barName(hours, i, drawn)}" style="${placeOf(inside(hour, drawn), drawn)};${runOf(hours, i, drawn)}">${formatHour(hour.hour, clock)}</span>`,
  );

/** The bead of a row: the hour the city is in, taken out of its bar. */
export function beadHtml(
  hours: readonly LocalHour[],
  drawn: Span,
  utcInstant: number,
  clock: ClockFormat,
): string {
  const { from, hour } = beadOf(hours, drawn, utcInstant);
  return `<span class="bead" style="--from:${short(from)}">${formatHour(hour, clock)}</span>`;
}

/** Something that covers a stretch: the green lane through the rows. */
export const stretchHtml = (name: string, span: Span, drawn: Span, content = ''): string =>
  `<span class="${name}" style="${placeOf(span, drawn)}">${content}</span>`;

/** A line across the rows: apricot for now, dark for the hour somebody picked. */
export const lineHtml = (name: 'now' | 'string', utcInstant: number, drawn: Span): string =>
  `<span class="line ${name}" style="--at:${short(hoursInto(drawn, utcInstant))}"></span>`;

/** The rows of a drawing, and behind them what crosses them all. It starts below the ruler. */
export const rowsHtml = (hands: string, rows: string): string =>
  `<div class="rows"><div class="hands" aria-hidden="true">${hands}</div><ul role="list">${rows}</ul></div>`;

/** The knob of the string, with the time on it. */
export const knobHtml = (utcInstant: number, words: string, drawn: Span): string =>
  `<span class="knob" style="--at:${short(hoursInto(drawn, utcInstant))}"><b>${words}</b></span>`;

/** The box the pieces above are placed in. A screen reader gets words elsewhere. */
export const trackHtml = (content: string, name = ''): string =>
  `<div class="track ${name}" aria-hidden="true">${content}</div>`;

/** How many hours wide a drawing is, for the stylesheet. */
export const hoursOf = (drawn: Span): string => `--hours:${short(hoursInto(drawn, drawn.until))}`;

/** The box of a whole drawing. A clock with AM and PM needs more room, so it says which it has. */
export const gridHtml = (drawn: Span, clock: ClockFormat, content: string): string =>
  `<div class="grid ${clock}" style="${hoursOf(drawn)}">
${content}
</div>`;
