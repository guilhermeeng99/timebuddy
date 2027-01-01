import { siteText as text } from '../text/site';
import type { HourBand } from '../time/band';
import { formatDate } from '../time/format';
import { sharedHours } from '../time/meeting';
import { zones } from '../time/zone-table';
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
  PICKED_SPAN,
  pickedHtml,
  pickedRows,
} from './drawings';
import { each, escapeHtml, pieces, titleHtml } from './html';
import { place } from './live-board';

/** The sections below the first screen, each on tiles of flat colour. */

export const EXAMPLE_LOOK: BoardLook = { zones, clock: CLOCK, now: null };

/** The drawing says the rest. What is hidden from a screen reader has a sentence for it. */
const heard = (words: string): string => `<p class="sr-only">${words}</p>`;

const tile = (name: string, title: string, drawing: string): string =>
  `<li class="tile ${name}"><h3>${title}</h3>${drawing}</li>`;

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
${tile('look sky', look.title, `<div class="big-clocks" id="clocks">${clocks(EXAMPLE_PLACES.slice(1))}${example}</div>`)}
${tile('pick white', pick.title, `${heard(pick.heard)}<div class="picking" data-hour="picked" aria-hidden="true">${picking}</div>`)}
${tile('type peach', type.title, `<div class="asking"><p class="typed">${type.typed}</p>${clocks(ANSWER_PLACES)}</div>`)}
${tile('choose ink', best.title, heard(best.heard) + bestHtml(zones, CLOCK))}
</ol></section>`;
}

export function hoursHtml(): string {
  const { title, yours, shared, ...bands } = text.hours;
  const line = (band: HourBand) =>
    `<div data-band="${band}"><dt>${levelHtml(band)}${bands[band].name}</dt><dd>${bands[band].body}</dd></div>`;
  const { hour } = zones.localAt(place('lisbon').zoneId, EXAMPLE_INSTANT);
  return `<section class="tile white size">${dialHtml(hour, CLOCK)}
<div class="size-words"><h2>${titleHtml(title)}</h2>
<dl class="legend">${line('work')}${line('edge')}${line('off')}${line('night')}
<div class="everyone"><dt>${shared.name}</dt></div></dl>
<p class="note">${yours}</p></div></section>`;
}

/** Drawn in the app's dark theme, which is how the page shows that there is one. */
export function careHtml(): string {
  const { title, half, change, rules } = text.care;
  return `<section class="tile wide ink care" data-theme="dark">
<h2>${titleHtml(title)}</h2>
${halfHourHtml(zones, CLOCK)}
<div class="reasons">
${each([half, change, rules], (reason) => `<div><h3>${reason.title}</h3><p>${reason.body}</p></div>`)}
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
