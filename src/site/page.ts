import { siteText as text } from '../text/site';
import { fromIsoDate } from '../time/dates';
import { formatDate, formatHour } from '../time/format';
import { zones } from '../time/zone-table';
import type { CalendarDate } from '../time/zones';
import { type BoardLook, boardHtml, clocksHtml } from './board-html';
import {
  ANSWER_PLACES,
  CLOCK,
  dialSvg,
  EXAMPLE_INSTANT,
  EXAMPLE_PLACES,
  exampleTime,
  halfHourHtml,
  nineOClock,
  pickedHtml,
  stripHtml,
} from './drawings';
import { each, escapeHtml } from './html';
import { buildBoard } from './live-board';

/**
 * The landing page, written into index.html when the site is built.
 * Everything a person reads is in the file, so it needs no JavaScript.
 */

const SITE = 'https://guilhermeeng99.github.io/timebuddy/';

const IMAGE = `${SITE}og.png`;

/** Asked for right away, so the title is not drawn in one font and then in another. */
const FONT =
  './node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2';

const EXAMPLE_LOOK: BoardLook = { zones, clock: CLOCK, now: null };

/** Fills the two marks that index.html carries. Any other page is left alone. */
export const fillPage = (html: string): string =>
  html.replace('<!--head-->', headHtml).replace('<!--body-->', bodyHtml);

function headHtml(): string {
  const property = (name: string, value: string | number) =>
    `<meta property="og:${name}" content="${escapeHtml(String(value))}" />`;
  return `<title>${escapeHtml(text.meta.title)}</title>
<meta name="description" content="${escapeHtml(text.meta.description)}" />
<meta name="theme-color" content="#cab4f2" />
<link rel="preload" href="${FONT}" as="font" type="font/woff2" crossorigin />
<link rel="canonical" href="${SITE}" />
<link rel="icon" href="/favicon.ico" sizes="32x32" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
${property('type', 'website')}
${property('site_name', 'TimeBuddy')}
${property('locale', 'en_US')}
${property('url', SITE)}
${property('title', text.meta.title)}
${property('description', text.meta.description)}
${property('image', IMAGE)}
${property('image:width', 1200)}
${property('image:height', 630)}
${property('image:alt', text.meta.imageAlt)}
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${escapeHtml(text.meta.title)}" />
<meta name="twitter:description" content="${escapeHtml(text.meta.description)}" />
<meta name="twitter:image" content="${IMAGE}" />`;
}

const bodyHtml = (): string => `${topHtml()}
<main>
${heroHtml()}
${waysHtml()}
${dotsHtml()}
${careHtml()}
${sendHtml()}
${closingHtml()}
</main>
${footerHtml()}`;

const openLink = (name: string, words: string): string =>
  `<a class="${name}" href="./app/">${words}</a>`;

const topHtml = (): string => `<header class="top"><div class="wrap bar">
<p class="brand"><img src="./src/ui/icon.svg" alt="" width="44" height="44" />TimeBuddy</p>
${openLink('button outline', text.openShort)}
</div></header>`;

function heroHtml(): string {
  const example = buildBoard(zones, EXAMPLE_PLACES, EXAMPLE_INSTANT);
  return `<div class="hero"><div class="wrap">
<h1>${text.hero.title}</h1>
<div class="pitch"><p>${text.hero.body}</p>
<p class="act">${openLink('button', text.open)}<span>${text.free}</span></p></div>
</div></div>
<section class="wrap board" id="board" aria-label="${text.board.label}" data-example>${boardHtml(example, EXAMPLE_LOOK)}</section>`;
}

function waysHtml(): string {
  const { title, look, pick, type } = text.ways;
  const clocks = `<ul role="list" class="clocks">${clocksHtml(ANSWER_PLACES, EXAMPLE_LOOK, EXAMPLE_INSTANT)}</ul>`;
  // Goes away with the example, when the clocks of now take its place.
  const example = `<p class="note">${look.example}</p>`;
  const way = (words: { title: string; body: string }, drawing: string, id = '') =>
    `<li class="way"><div><h3>${words.title}</h3><p class="lead">${words.body}</p></div><div class="drawing"${id}>${drawing}</div></li>`;
  return `<section class="wrap section ways"><h2>${title}</h2>
<ol role="list">
${way(look, clocks + example, ' id="clocks"')}
${way(pick, `<div class="picking" aria-hidden="true">${pickedHtml(zones, CLOCK)}</div>`)}
${way(type, `<p class="typed" aria-hidden="true">${type.typed}</p>${clocks}`)}
</ol></section>`;
}

function dotsHtml(): string {
  const { title, body, hours, shared, ...bands } = text.dots;
  const line = (sample: string, { name, body: words }: { name: string; body: string }) =>
    `<div><dt><span class="sample" aria-hidden="true">${sample}</span>${name}</dt><dd>${words}</dd></div>`;
  const dot = (band: string, number = '') => `<span class="dot ${band}">${number}</span>`;
  return `<section class="wrap section size">
<div class="size-title"><h2>${pieces(title)}</h2><p class="lead">${body}</p></div>
${dialSvg(CLOCK)}
<div class="legend"><dl>
${line(dot('work', formatHour(10, CLOCK)), bands.work)}
${line(dot('edge', formatHour(8, CLOCK)), bands.edge)}
${line(dot('off'), bands.off)}
${line(dot('night'), bands.night)}
${line('<span class="yellow">10</span>', shared)}
</dl>
<p>${hours}</p></div></section>`;
}

/** Breaks the line where a person would: each piece moves to the next one whole. */
const pieces = (words: string): string =>
  words
    .split(/(?<=[.,?]) /)
    .map((piece) => `<span class="piece">${piece}</span>`)
    .join(' ');

/** A date that never breaks between the day and the month. */
const wholeDate = (date: CalendarDate): string =>
  formatDate(date, 'en', 'full').replaceAll(' ', '\u00a0');

/** Drawn in the app's dark theme, which is how the page shows that there is one. */
function careHtml(): string {
  const { title, half, change, rules } = text.care;
  const checked = fromIsoDate(zones.checked);
  const inUse = checked && rules.inUse(zones.release, wholeDate(checked));
  return `<section class="care" data-theme="dark"><div class="wrap"><h2>${pieces(title)}</h2></div>
<div class="wrap strips">${halfHourHtml(zones, CLOCK)}</div>
<div class="wrap reasons">
<div><h3>${half.title}</h3><p>${half.body(...nineOClock(zones, CLOCK))}</p></div>
<div><h3>${change.title}</h3><p>${change.body}</p></div>
<div><h3>${rules.title}</h3><p>${rules.body}</p>${inUse ? `<p class="fact">${inUse}</p>` : ''}</div>
</div></section>`;
}

/** The text the app copies, line by line (docs/specs/sharing.md). */
function copiedHtml(): string {
  return each(ANSWER_PLACES, ({ code, zoneId }) => {
    const date = formatDate(zones.localAt(zoneId, EXAMPLE_INSTANT), 'en', 'short');
    if (!code) return '';
    const time = exampleTime(zones, code, CLOCK);
    const city = escapeHtml(text.cities[code]);
    return `<span>${city}: ${time} <span class="piece">(${date})</span></span>`;
  });
}

function sendHtml(): string {
  const { send, keep } = text;
  const list = (items: string[]) =>
    `<ul role="list">${each(items, (item) => `<li>${pieces(item)}</li>`)}</ul>`;
  return `<section class="wrap section"><div class="pair">
<div><h2>${send.title}</h2><p class="bubble">${copiedHtml()}</p></div>
${list([send.link, send.text, send.calendar])}</div>
<div class="pair"><h2>${keep.title}</h2>${list([keep.browser, keep.account, keep.choices])}</div>
</section>`;
}

const closingHtml = (): string => `<section class="closing">
<div class="wrap"><h2>${text.closing.title}</h2>
<p class="act">${openLink('button', text.open)}<span>${text.free}</span></p></div>
${stripHtml(zones, 'sao-paulo', CLOCK)}</section>`;

const footerHtml = (): string => `<footer class="foot"><div class="wrap bar">
<p class="brand"><img src="/favicon.svg" alt="" width="32" height="32" />TimeBuddy</p>
<nav class="links" aria-label="${text.footer.label}"><a class="link" href="https://github.com/guilhermeeng99/timebuddy">${text.footer.code}</a>
<a class="link" href="https://www.linkedin.com/in/guigapassos/">LinkedIn</a></nav>
</div></footer>`;
