import { siteText as text } from '../text/site';
import { DEFAULT_WORKING_HOURS, type HourBand } from '../time/band';
import { type ClockFormat, formatClock, formatHour } from '../time/format';
import { bestStretch, localHours, type Span } from '../time/hours';
import { HOUR, type Zones } from '../time/zones';
import { levelHtml } from './art';
import type { SiteCityCode } from './cities';
import { each } from './html';
import { type BoardPlace, type BoardRow, buildBoard, place } from './live-board';
import { bandAt } from './pick';
import {
  barsHtml,
  beadHtml,
  gridHtml,
  hoursOf,
  knobHtml,
  lineHtml,
  rowsHtml,
  stretchHtml,
  trackHtml,
} from './track';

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

/** What the clock of a city shows in the example. */
export const exampleTime = (zones: Zones, code: SiteCityCode, clock: ClockFormat): string =>
  formatClock(zones.localAt(place(code).zoneId, EXAMPLE_INSTANT), clock);

/** The example day in São Paulo, from midnight to midnight there. */
const exampleDay = (zones: Zones): Span =>
  buildBoard(zones, [place('sao-paulo')], EXAMPLE_INSTANT).day;

const rowOf = (zones: Zones, at: BoardPlace, drawn: Span): BoardRow => ({
  ...at,
  hours: localHours(zones, at.zoneId, drawn, DEFAULT_WORKING_HOURS),
});

/* --- "Pick an hour" ------------------------------------------------------- */

/** The part of the example day that "Pick an hour" shows, from 7:00 to 20:00 in Lisbon. */
export const PICKED_SPAN: Span = {
  from: EXAMPLE_INSTANT - 8 * HOUR,
  until: EXAMPLE_INSTANT + 5 * HOUR,
};

/** Lisbon leads, because its clock is the one on the knob. */
export const pickedRows = (zones: Zones): BoardRow[] =>
  [place('lisbon'), place('sao-paulo'), place('mumbai')].map((at) => rowOf(zones, at, PICKED_SPAN));

/** Three cities on one string, with 15:00 in Lisbon on its knob. */
export function pickedHtml(zones: Zones, clock: ClockFormat, shared: readonly Span[]): string {
  const time = exampleTime(zones, 'lisbon', clock);
  const lanes = each(shared, (span) => stretchHtml('lane', span, PICKED_SPAN));
  const string = lineHtml('string', EXAMPLE_INSTANT, PICKED_SPAN);
  const row = ({ code, zoneId, hours }: BoardRow) => {
    const name = code ? text.cities[code] : '';
    const now = formatClock(zones.localAt(zoneId, EXAMPLE_INSTANT), clock);
    const bars =
      barsHtml(hours, PICKED_SPAN, clock) + beadHtml(hours, PICKED_SPAN, EXAMPLE_INSTANT, clock);
    return `<li class="row"><div class="who">${levelHtml(bandAt(hours, EXAMPLE_INSTANT))}<div class="words"><strong>${name}</strong><time>${splitTime(now)}</time></div></div>${trackHtml(bars)}</li>`;
  };
  const ruler = `<div class="row ruler"><div class="hours">${trackHtml(knobHtml(EXAMPLE_INSTANT, time, PICKED_SPAN))}</div></div>`;
  return gridHtml(
    PICKED_SPAN,
    clock,
    `${ruler}
${rowsHtml(lanes + string, each(pickedRows(zones), row))}`,
  );
}

/** AM and PM are written smaller than the numbers. */
export const splitTime = (time: string): string => time.replace(/ (.M)$/, ' <small>$1</small>');

/* --- "Or let it choose" --------------------------------------------------- */

export interface BestStep {
  time: string;
  /** What hour it is in each city then, and of what kind. */
  cities: { hour: string; band: HourBand }[];
}

/** On the way to the best hour: two worse ones before it. */
const BEFORE_BEST = [4 * HOUR, 2 * HOUR, 0];

/** The example day while it looks for the best hour. The last step is the one it finds. */
export function bestSteps(zones: Zones, clock: ClockFormat): BestStep[] {
  const { rows, day } = buildBoard(zones, EXAMPLE_PLACES, EXAMPLE_INSTANT);
  const found = bestStretch(
    rows.map(({ hours }) => hours),
    day,
  );
  const best = found?.from ?? day.from;
  return BEFORE_BEST.map((early) => ({
    time: formatClock(zones.localAt(place('sao-paulo').zoneId, best - early), clock),
    cities: rows.map(({ zoneId, hours }) => ({
      hour: formatHour(zones.localAt(zoneId, best - early).hour, clock),
      band: bandAt(hours, best - early),
    })),
  }));
}

/** One bar for each city, all of them tall, behind the card that says when that is. */
export function bestHtml(zones: Zones, clock: ClockFormat): string {
  const { time = '', cities = [] } = bestSteps(zones, clock).at(-1) ?? {};
  const meter = each(cities, () => '<i class="is-ready"></i>');
  const bars = each(cities, ({ hour, band }) => levelHtml(band, { words: `<b>${hour}</b>` }));
  return `<div class="best is-all" aria-hidden="true"><div class="best-bars" data-theme="dark">${bars}</div>
<div class="best-card"><p class="best-count">${text.ways.best.all}</p><time>${splitTime(time)}</time><div class="meter">${meter}</div></div></div>`;
}

/* --- Half an hour --------------------------------------------------------- */

/** 9:00 in São Paulo, which the sentence and the drawing about half hours are at. */
const nine = (zones: Zones): number => exampleDay(zones).from + 9 * HOUR;

/** 9:00 in São Paulo and what Mumbai shows then. */
export function nineOClock(zones: Zones, clock: ClockFormat): [here: string, there: string] {
  const read = (code: SiteCityCode) =>
    formatClock(zones.localAt(place(code).zoneId, nine(zones)), clock);
  return [read('sao-paulo'), read('mumbai')];
}

/** The two rows that show why half an hour matters, and one string through both. */
export function halfHourHtml(zones: Zones, clock: ClockFormat): string {
  const drawn = exampleDay(zones);
  const at = nine(zones);
  const [here, there] = nineOClock(zones, clock);
  const row = (code: SiteCityCode, time: string) => {
    const { hours } = rowOf(zones, place(code), drawn);
    const content =
      lineHtml('string', at, drawn) + barsHtml(hours, drawn, clock) + knobHtml(at, time, drawn);
    return `<div class="strip-row"><p>${text.cities[code]}</p>${trackHtml(content, 'strip')}</div>`;
  };
  return `<div class="strips" style="${hoursOf(drawn)}">${row('sao-paulo', here)}${row('mumbai', there)}</div>`;
}
