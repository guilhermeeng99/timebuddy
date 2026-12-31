import { siteText as text } from '../text/site';
import { DEFAULT_WORKING_HOURS, type HourBand, hourBand } from '../time/band';
import { type ClockFormat, formatClock, formatHour } from '../time/format';
import { localHours, type Span } from '../time/hours';
import { HOUR, type Zones } from '../time/zones';
import type { SiteCityCode } from './cities';
import { each, short } from './html';
import { type BoardPlace, buildBoard, place } from './live-board';
import { dotsHtml, flagHtml, lineHtml, trackHtml } from './track';

/** The drawings that illustrate the page. They show one January day, never "now". */

/** The clock written into the page. The live board follows the browser instead. */
export const CLOCK: ClockFormat = 'h12';

/** 13 January 2027, 15:00 in Lisbon, which is the time typed in the example. */
export const EXAMPLE_INSTANT = Date.UTC(2027, 0, 13, 15);

export const EXAMPLE_PLACES: readonly BoardPlace[] = [
  place('sao-paulo'),
  place('lisbon'),
  place('nairobi'),
  place('mumbai'),
];

/** The three cities whose clocks follow "3pm in Lisbon" down the page. */
export const ANSWER_PLACES: readonly BoardPlace[] = [
  place('sao-paulo'),
  place('lisbon'),
  place('mumbai'),
];

const CENTER = 200;
const RING = 158;
const DIAL_SIZES: Record<HourBand, number> = { work: 19.5, edge: 14, off: 5, night: 4.4 };

/** Where an hour of the day stands on the dial, midnight at the top. */
function onDial(hour: number, radius: number): [x: number, y: number] {
  const turn = (hour / 24) * 2 * Math.PI;
  return [CENTER + radius * Math.sin(turn), CENTER - radius * Math.cos(turn)];
}

/**
 * The mark of the product as a whole day: 24 dots around a hand. The hand is only
 * drawn by the live page, since red means now.
 */
export function dialSvg(clock: ClockFormat): string {
  const dots = each(
    Array.from({ length: 24 }, (_, hour) => hour),
    (hour) => dialDot(hour, clock),
  );
  const word = (y: number, name: string) =>
    `<text class="dial-word" x="${CENTER}" y="${y}">${name}</text>`;
  return `<svg class="dial" viewBox="18 18 364 364" aria-hidden="true">${dots}
${word(82, text.dots.midnight)}${word(326, text.dots.noon)}<g id="dial-hand"></g></svg>`;
}

function dialDot(hour: number, clock: ClockFormat): string {
  const band = hourBand(hour, DEFAULT_WORKING_HOURS);
  const [x, y] = onDial(hour + 0.5, RING).map(short);
  const circle = `<circle class="${band}" cx="${x}" cy="${y}" r="${DIAL_SIZES[band]}"/>`;
  const number = `<text class="on-${band}" x="${x}" y="${y}" dy=".36em">${formatHour(hour, clock)}</text>`;
  const hasNumber = band === 'work' || band === 'edge';
  return `<g class="hour is-${band}" style="--at:${hour + 0.5}">${circle}${hasNumber ? number : ''}</g>`;
}

/** The red hand, pointing at a time of day. `--at` is how far it comes from midnight. */
export function dialHandSvg({ hour, minute }: { hour: number; minute: number }): string {
  const at = hour + minute / 60;
  const [x, y] = onDial(at, 84).map(short);
  return `<path style="--at:${short(at)}" d="M${CENTER} ${CENTER}L${x} ${y}"/>`;
}

/** What the clock of a city shows in the example. */
export const exampleTime = (zones: Zones, code: SiteCityCode, clock: ClockFormat): string =>
  formatClock(zones.localAt(place(code).zoneId, EXAMPLE_INSTANT), clock);

/** The example day in São Paulo, from midnight to midnight there. */
export const exampleDay = (zones: Zones): Span =>
  buildBoard(zones, [place('sao-paulo')], EXAMPLE_INSTANT).day;

/** A whole day of one city, drawn large enough to run off both edges of a phone. */
export function stripHtml(zones: Zones, code: SiteCityCode, clock: ClockFormat): string {
  const drawn = exampleDay(zones);
  const hours = localHours(zones, place(code).zoneId, drawn, DEFAULT_WORKING_HOURS);
  return trackHtml(drawn, dotsHtml(hours, drawn, clock), 'strip');
}

/** The part of the example day that "Pick an hour" shows. */
export const PICKED_SPAN: Span = {
  from: EXAMPLE_INSTANT - 8 * HOUR,
  until: EXAMPLE_INSTANT + 5 * HOUR,
};

/** "Pick an hour": one line through two cities, with 15:00 in Lisbon on its flag. */
export function pickedHtml(zones: Zones, clock: ClockFormat): string {
  const line = lineHtml('picked', EXAMPLE_INSTANT, PICKED_SPAN);
  const row = (code: SiteCityCode, flag = '') => {
    const hours = localHours(zones, place(code).zoneId, PICKED_SPAN, DEFAULT_WORKING_HOURS);
    return `<p>${text.cities[code]}</p>${trackHtml(PICKED_SPAN, line + dotsHtml(hours, PICKED_SPAN, clock) + flag)}`;
  };
  const time = exampleTime(zones, 'lisbon', clock);
  return row('lisbon', flagHtml(EXAMPLE_INSTANT, time, PICKED_SPAN, clock)) + row('sao-paulo');
}

/** The two rows that show why half an hour matters. */
export function halfHourHtml(zones: Zones, clock: ClockFormat): string {
  const row = (code: SiteCityCode) =>
    `<div class="strip-row"><p>${text.cities[code]}</p>${stripHtml(zones, code, clock)}</div>`;
  return row('sao-paulo') + row('mumbai');
}

/** 9:00 in São Paulo and what Mumbai shows then, for the sentence about them. */
export function nineOClock(zones: Zones, clock: ClockFormat): [here: string, there: string] {
  const nine = exampleDay(zones).from + 9 * HOUR;
  const read = (code: SiteCityCode) => formatClock(zones.localAt(place(code).zoneId, nine), clock);
  return [read('sao-paulo'), read('mumbai')];
}
