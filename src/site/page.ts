import type { Language } from '../i18n/language';
import { type SiteMessages, siteEn } from '../i18n/site.en';
import { sitePtBR } from '../i18n/site.pt-BR';
import { fromIsoDate } from '../time/dates';
import { type ClockFormat, formatDate, formatHour } from '../time/format';
import { zones } from '../time/zone-table';
import type { CalendarDate } from '../time/zones';
import { boardHtml, clocksHtml } from './board-html';
import {
  ANSWER_PLACES,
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
 * The landing page, written into index.html and pt/index.html when the site is built.
 * Everything a person reads is in the file, so it needs no JavaScript.
 */

const SITE = 'https://guilhermeeng99.github.io/timebuddy/';

/** Asked for right away, so the title is not drawn in one font and then in another. */
const FONT =
  'node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2';

interface Edition {
  text: SiteMessages;
  /** The clock written into the page. The live board follows the browser instead. */
  clock: ClockFormat;
  address: string;
  /** From this page to the root of the site. Relative, so it works at any address. */
  root: string;
  other: { language: Language; href: string };
  image: string;
  ogLocale: string;
}

export const EDITIONS: Record<Language, Edition> = {
  en: {
    text: siteEn,
    clock: 'h12',
    address: SITE,
    root: './',
    other: { language: 'pt-BR', href: './pt/' },
    image: `${SITE}og.png`,
    ogLocale: 'en_US',
  },
  'pt-BR': {
    text: sitePtBR,
    clock: 'h24',
    address: `${SITE}pt/`,
    root: '../',
    other: { language: 'en', href: '../' },
    image: `${SITE}og-pt.png`,
    ogLocale: 'pt_BR',
  },
};

/** Fills the two marks that index.html and pt/index.html carry. Any other page is left alone. */
export const fillPage = (html: string): string =>
  html.replace(/<!--(head|body):(en|pt-BR)-->/g, (_mark, part: string, language: string) =>
    (part === 'head' ? headHtml : bodyHtml)(language === 'en' ? 'en' : 'pt-BR'),
  );

function headHtml(language: Language): string {
  const { text, address, root, image, ogLocale, other } = EDITIONS[language];
  const property = (name: string, value: string | number) =>
    `<meta property="og:${name}" content="${escapeHtml(String(value))}" />`;
  return `<title>${escapeHtml(text.meta.title)}</title>
<meta name="description" content="${escapeHtml(text.meta.description)}" />
<meta name="theme-color" content="#cab4f2" />
<link rel="preload" href="${root}${FONT}" as="font" type="font/woff2" crossorigin />
<link rel="canonical" href="${address}" />
<link rel="alternate" hreflang="en" href="${EDITIONS.en.address}" />
<link rel="alternate" hreflang="pt-BR" href="${EDITIONS['pt-BR'].address}" />
<link rel="alternate" hreflang="x-default" href="${EDITIONS.en.address}" />
<link rel="icon" href="/favicon.ico" sizes="32x32" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
${property('type', 'website')}
${property('site_name', 'TimeBuddy')}
${property('locale', ogLocale)}
${property('locale:alternate', EDITIONS[other.language].ogLocale)}
${property('url', address)}
${property('title', text.meta.title)}
${property('description', text.meta.description)}
${property('image', image)}
${property('image:width', 1200)}
${property('image:height', 630)}
${property('image:alt', text.meta.imageAlt)}
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${escapeHtml(text.meta.title)}" />
<meta name="twitter:description" content="${escapeHtml(text.meta.description)}" />
<meta name="twitter:image" content="${image}" />`;
}

const bodyHtml = (language: Language): string => {
  const edition = EDITIONS[language];
  return `${topHtml(edition)}
<main>
${heroHtml(edition, language)}
${waysHtml(edition, language)}
${dotsHtml(edition)}
${careHtml(edition, language)}
${sendHtml(edition, language)}
${closingHtml(edition)}
</main>
${footerHtml(edition)}`;
};

const markHtml = (root: string, size: number) =>
  `<img src="${root}src/ui/icon.svg" alt="" width="${size}" height="${size}" />`;

const languageLink = ({ text, other }: Edition): string =>
  `<a class="link" href="${other.href}" hreflang="${other.language}" lang="${other.language}" data-offer="${text.otherLanguage.offer}">${text.otherLanguage.name}</a>`;

const openLink = ({ root }: Edition, name: string, words: string): string =>
  `<a class="${name}" href="${root}app/">${words}</a>`;

const topHtml = (edition: Edition): string => `<header class="top"><div class="wrap bar">
<p class="brand">${markHtml(edition.root, 44)}TimeBuddy</p>
<nav class="links">${languageLink(edition)}${openLink(edition, 'button outline', edition.text.openShort)}</nav>
</div></header>`;

function heroHtml(edition: Edition, language: Language): string {
  const { text, clock } = edition;
  const example = buildBoard(zones, EXAMPLE_PLACES, EXAMPLE_INSTANT);
  const look = { zones, text, language, clock, now: null };
  return `<div class="hero"><div class="wrap">
<h1>${text.hero.title}</h1>
<div class="pitch"><p>${text.hero.body}</p>
<p class="act">${openLink(edition, 'button', text.open)}<span>${text.free}</span></p></div>
</div></div>
<section class="wrap board" id="board" aria-label="${text.board.label}" data-example>${boardHtml(example, look)}</section>`;
}

function waysHtml({ text, clock }: Edition, language: Language): string {
  const { title, look, pick, type } = text.ways;
  const reading = { zones, text, language, clock, now: null };
  const clocks = `<ul role="list" class="clocks">${clocksHtml(ANSWER_PLACES, reading, EXAMPLE_INSTANT)}</ul>`;
  // Goes away with the example, when the clocks of now take its place.
  const example = `<p class="note">${look.example}</p>`;
  const way = (words: { title: string; body: string }, drawing: string, id = '') =>
    `<li class="way"><div><h3>${words.title}</h3><p class="lead">${words.body}</p></div><div class="drawing"${id}>${drawing}</div></li>`;
  return `<section class="wrap section ways"><h2>${title}</h2>
<ol role="list">
${way(look, clocks + example, ' id="clocks"')}
${way(pick, `<div class="picking" aria-hidden="true">${pickedHtml(zones, text, clock)}</div>`)}
${way(type, `<p class="typed" aria-hidden="true">${type.typed}</p>${clocks}`)}
</ol></section>`;
}

function dotsHtml({ text, clock }: Edition): string {
  const { title, body, hours, shared, ...bands } = text.dots;
  const line = (sample: string, { name, body: words }: { name: string; body: string }) =>
    `<div><dt><span class="sample" aria-hidden="true">${sample}</span>${name}</dt><dd>${words}</dd></div>`;
  const dot = (band: string, number = '') => `<span class="dot ${band}">${number}</span>`;
  return `<section class="wrap section size">
<div class="size-title"><h2>${pieces(title)}</h2><p class="lead">${body}</p></div>
${dialSvg(text, clock)}
<div class="legend"><dl>
${line(dot('work', formatHour(10, clock)), bands.work)}
${line(dot('edge', formatHour(8, clock)), bands.edge)}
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
const wholeDate = (date: CalendarDate, language: Language): string =>
  formatDate(date, language, 'full').replaceAll(' ', '\u00a0');

/** Drawn in the app's dark theme, which is how the page shows that there is one. */
function careHtml({ text, clock }: Edition, language: Language): string {
  const { title, half, change, rules } = text.care;
  const checked = fromIsoDate(zones.checked);
  const inUse = checked && rules.inUse(zones.release, wholeDate(checked, language));
  return `<section class="care" data-theme="dark"><div class="wrap"><h2>${pieces(title)}</h2></div>
<div class="wrap strips">${halfHourHtml(zones, text, clock)}</div>
<div class="wrap reasons">
<div><h3>${half.title}</h3><p>${half.body(...nineOClock(zones, clock))}</p></div>
<div><h3>${change.title}</h3><p>${change.body}</p></div>
<div><h3>${rules.title}</h3><p>${rules.body}</p>${inUse ? `<p class="fact">${inUse}</p>` : ''}</div>
</div></section>`;
}

/** The text the app copies, line by line (docs/specs/sharing.md). */
function copiedHtml(edition: Edition, language: Language): string {
  return each(ANSWER_PLACES, ({ code, zoneId }) => {
    const date = formatDate(zones.localAt(zoneId, EXAMPLE_INSTANT), language, 'short');
    if (!code) return '';
    const time = exampleTime(zones, code, edition.clock);
    const city = escapeHtml(edition.text.cities[code]);
    return `<span>${city}: ${time} <span class="piece">(${date})</span></span>`;
  });
}

function sendHtml(edition: Edition, language: Language): string {
  const { send, keep } = edition.text;
  const list = (items: string[]) =>
    `<ul role="list">${each(items, (item) => `<li>${pieces(item)}</li>`)}</ul>`;
  return `<section class="wrap section"><div class="pair">
<div><h2>${send.title}</h2><p class="bubble">${copiedHtml(edition, language)}</p></div>
${list([send.link, send.text, send.calendar])}</div>
<div class="pair"><h2>${keep.title}</h2>${list([keep.browser, keep.account, keep.choices])}</div>
</section>`;
}

const closingHtml = (edition: Edition): string => `<section class="closing">
<div class="wrap"><h2>${edition.text.closing.title}</h2>
<p class="act">${openLink(edition, 'button', edition.text.open)}<span>${edition.text.free}</span></p></div>
${stripHtml(zones, 'sao-paulo', edition.clock)}</section>`;

const footerHtml = (edition: Edition): string => `<footer class="foot"><div class="wrap bar">
<p class="brand"><img src="/favicon.svg" alt="" width="32" height="32" />TimeBuddy</p>
<nav class="links" aria-label="${edition.text.footer.label}">${languageLink(edition)}
<a class="link" href="https://github.com/guilhermeeng99/timebuddy">${edition.text.footer.code}</a>
<a class="link" href="https://www.linkedin.com/in/guigapassos/">LinkedIn</a></nav>
</div></footer>`;
