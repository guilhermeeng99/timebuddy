import { siteText as text } from '../text/site';
import { DEFAULT_WORKING_HOURS, type HourBand, hourBand } from '../time/band';
import { type ClockFormat, formatHour, halfOfDay } from '../time/format';
import { each, short } from './html';

/** A whole day as a round clock: 24 bars, with midnight at the top. */

/** How far from the centre the bar of each kind of hour ends. */
const TIPS: Record<HourBand, number> = { work: 206, edge: 178, off: 152, night: 134 };

/** Where every bar begins. */
const FOOT = 98;

/** What is left free between two bars, on each side. */
const GAP = 2;

/** Half of what one hour has of the circle. */
const HALF = Math.PI / 24;

/** How round a bar is at its foot and at its tip. The bars of the board have the same corners. */
const ROUND = { foot: 7, tip: 13 };

export const bandOf = (hour: number): HourBand => hourBand(hour, DEFAULT_WORKING_HOURS);

/** Half of the width of a bar, that far from the centre. */
const widthAt = (radius: number): number => radius * Math.sin(HALF) - GAP;

/** A bar that points up. It is wider at its tip, and its tip is a piece of the circle. */
function barPath(tip: number): string {
  const side = (radius: number, sign: 1 | -1) =>
    `${short(sign * widthAt(radius))} ${short(-radius)}`;
  const [low, high] = [FOOT + ROUND.foot, tip - ROUND.tip];
  const head = short(widthAt(tip) - ROUND.tip);
  const foot = short(widthAt(FOOT) - ROUND.foot);
  const edge = short(-tip * Math.cos(HALF));
  return [
    `M${side(low, -1)}L${side(high, -1)}Q${short(-widthAt(tip))} ${edge} -${head} ${edge}`,
    `A${tip} ${tip} 0 0 1 ${head} ${edge}Q${short(widthAt(tip))} ${edge} ${side(high, 1)}`,
    `L${side(low, 1)}Q${side(FOOT, 1)} ${foot} -${FOOT}H-${foot}Q${side(FOOT, -1)} ${side(low, -1)}Z`,
  ].join('');
}

/** As far from the tip of its bar as from the two sides. */
const numberAt = (tip: number): number => tip - widthAt(tip) - 1;

function barHtml(hour: number, clock: ClockFormat): string {
  const band = bandOf(hour);
  const at = hour + 0.5;
  const turn = (at / 24) * 2 * Math.PI;
  const radius = numberAt(TIPS[band]);
  const [x, y] = [radius * Math.sin(turn), -radius * Math.cos(turn)].map(short);
  return `<g class="dial-bar ${band}" style="--at:${at}"><path transform="rotate(${at * 15})" d="${barPath(TIPS[band])}"/><text x="${x}" y="${y}" dy=".36em">${formatHour(hour, clock)}</text></g>`;
}

/** The stripes of an hour that is almost good, as a fill for a drawing. */
const STRIPES = `<pattern id="stripes" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(25)"><path class="stripe-gap" d="M0 0h8v8H0z"/><path class="stripe" d="M0 0h4v8H0z"/></pattern>`;

/** Night has the short bars and is at the top, so the drawing starts nearer to the centre there. */
const BOX = { left: 212, top: 156, bottom: 212 };
const VIEW = `${-BOX.left} ${-BOX.top} ${2 * BOX.left} ${BOX.top + BOX.bottom}`;

/** How far down the centre of the clock is, from 0 to 1. */
export const DIAL_MIDDLE = BOX.top / (BOX.top + BOX.bottom);

/** `3 PM`, or `15` on a clock of 24 hours. */
export const hourWords = (hour: number, clock: ClockFormat): string =>
  `${formatHour(hour, clock)}${clock === 'h12' ? ` <small>${halfOfDay(hour)}</small>` : ''}`;

/**
 * The clock as it is written into the page, as if somebody pointed at `hour`. No bar of it is
 * the one of now: that is for the live page to say.
 */
export function dialHtml(hour: number, clock: ClockFormat): string {
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const bars = each(hours, (one) => barHtml(one, clock));
  const band = bandOf(hour);
  return `<div class="dial stirred" style="--near:${hour + 0.5}" aria-hidden="true"><svg viewBox="${VIEW}"><defs>${STRIPES}</defs>${bars}</svg>
<div class="dial-middle"><time>${hourWords(hour, clock)}</time><span class="dial-kind" data-band="${band}">${text.hours[band].name}</span></div></div>`;
}
