import { siteText as text } from '../text/site';
import type { HourBand } from '../time/band';
import { fromIsoDate } from '../time/dates';
import { formatDate } from '../time/format';
import { sharedHours } from '../time/meeting';
import { zones } from '../time/zone-table';
import type { CalendarDate } from '../time/zones';
import { iconHtml, levelHtml } from './art';
import { type BoardLook, clocksHtml } from './board-html';
import { dialHtml } from './dial';
import {
  ANSWER_PLACES,
  bestHtml,
  CLOCK,
  EXAMPLE_INSTANT,
  EXAMPLE_PLACES,
  exampleTime,
  halfHourHtml,
  nineOClock,
  PICKED_SPAN,
  pickedHtml,
  pickedRows,
} from './drawings';
import { each, escapeHtml, pieces, titleHtml } from './html';
import { place } from './live-board';

/** The sections below the first screen, each on tiles of flat colour. */

export const EXAMPLE_LOOK: BoardLook = { zones, clock: CLOCK, now: null };

interface Words {
  title: string;
  body: string;
}

const tile = (name: string, { title, body }: Words, drawing: string): string =>
  `<li class="tile ${name}"><div class="tile-words"><h3>${title}</h3><p>${body}</p></div>${drawing}</li>`;

export function waysHtml(): string {
  const { title, look, pick, type, best } = text.ways;
  const clocks = (places: typeof EXAMPLE_PLACES) =>
    `<ul role="list" class="clocks">${clocksHtml(places, EXAMPLE_LOOK, EXAMPLE_INSTANT)}</ul>`;
  // Goes away with the example, when the clocks of now take its place.
  const example = `<p class="note">${look.example}</p>`;
  const { spans } = sharedHours(
    pickedRows(zones).map(({ hours }) => hours),
    PICKED_SPAN,
  );
  const picking = pickedHtml(zones, CLOCK, spans);
  return `<section class="ways"><div class="ways-title"><h2>${titleHtml(title)}</h2></div>
<ol role="list" class="bento">
${tile('look sky', look, `<div class="big-clocks" id="clocks">${clocks(EXAMPLE_PLACES.slice(1))}${example}</div>`)}
${tile('pick white', pick, `<div class="picking" data-hour="picked" aria-hidden="true">${picking}</div>`)}
${tile('type peach', type, `<div class="asking"><p class="typed" aria-hidden="true">${type.typed}</p>${clocks(ANSWER_PLACES)}</div>`)}
${tile('choose ink', best, bestHtml(zones, CLOCK))}
</ol></section>`;
}

export function hoursHtml(): string {
  const { title, body, yours, shared, ...bands } = text.hours;
  const line = (band: HourBand) =>
    `<div data-band="${band}"><dt>${levelHtml(band)}${bands[band].name}</dt><dd>${bands[band].body}</dd></div>`;
  const { hour } = zones.localAt(place('lisbon').zoneId, EXAMPLE_INSTANT);
  return `<section class="tile white size">${dialHtml(hour, CLOCK)}
<div class="size-words"><h2>${titleHtml(title)}</h2><p class="lead">${body}</p>
<dl class="legend">${line('work')}${line('edge')}${line('off')}${line('night')}
<div class="everyone"><dt>${shared.name}</dt><dd>${shared.body}</dd></div></dl>
<p class="note">${yours}</p></div></section>`;
}

/** A date that never breaks between the day and the month. */
const wholeDate = (date: CalendarDate): string =>
  formatDate(date, 'en', 'full').replaceAll(' ', '\u00a0');

/** Drawn in the app's dark theme, which is how the page shows that there is one. */
export function careHtml(): string {
  const { title, half, change, rules } = text.care;
  const checked = fromIsoDate(zones.checked);
  const inUse = checked && rules.inUse(zones.release, wholeDate(checked));
  const fact = inUse ? `<p class="fact">${inUse}</p>` : '';
  return `<section class="tile ink care" data-theme="dark">
<h2>${titleHtml(title)}</h2>
${halfHourHtml(zones, CLOCK)}
<div class="reasons">
<div><h3>${half.title}</h3><p>${half.body(...nineOClock(zones, CLOCK))}</p></div>
<div><h3>${change.title}</h3><p>${change.body}</p></div>
<div><h3>${rules.title}</h3><p>${rules.body}</p>${fact}</div>
</div></section>`;
}

/** The text the app copies, line by line (docs/specs/sharing.md). */
const copiedHtml = (): string =>
  each(ANSWER_PLACES, ({ code, zoneId }) => {
    if (!code) return '';
    const date = formatDate(zones.localAt(zoneId, EXAMPLE_INSTANT), 'en', 'short');
    const city = escapeHtml(text.cities[code]);
    return `<span>${city}: ${exampleTime(zones, code, CLOCK)} <span class="piece">(${date})</span></span>`;
  });

const pointsHtml = (items: [Parameters<typeof iconHtml>[0], string][]): string =>
  `<ul role="list" class="points">${each(items, ([icon, words]) => `<li>${iconHtml(icon)}<span>${pieces(words)}</span></li>`)}</ul>`;

/** How many can be on a board: twenty, and the person's own, which is the first. */
const CROWD = 21;

/** No two neighbours are of one kind, or they would read as one bar. */
const CROWD_BANDS: readonly HourBand[] = [
  'work',
  'edge',
  'off',
  'work',
  'night',
  'edge',
  'work',
  'off',
];

const crowdHtml = (): string =>
  each(Array.from({ length: CROWD }), (_, at) =>
    levelHtml(CROWD_BANDS[at % CROWD_BANDS.length] ?? 'work', { at, name: at ? '' : 'mine' }),
  );

export function sendHtml(): string {
  const { send, keep } = text;
  const reply = send.reply(exampleTime(zones, 'mumbai', CLOCK));
  return `<section class="pair">
<div class="tile sky send"><h2>${titleHtml(send.title)}</h2>
<div class="chat"><p class="bubble">${copiedHtml()}</p><p class="bubble reply">${reply}</p></div>
${pointsHtml([
  ['link', send.link],
  ['text', send.text],
  ['calendar', send.calendar],
])}</div>
<div class="tile white keep"><h2>${titleHtml(keep.title)}</h2>
<div class="crowd" aria-hidden="true">${crowdHtml()}</div>
${pointsHtml([
  ['browser', keep.browser],
  ['account', keep.account],
  ['choices', keep.choices],
])}</div></section>`;
}
