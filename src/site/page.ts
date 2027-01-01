import { siteText as text } from '../text/site';
import { zones } from '../time/zone-table';
import { iconHtml, levelHtml } from './art';
import { boardHtml } from './board-html';
import { bandOf } from './dial';
import { EXAMPLE_INSTANT, EXAMPLE_PLACES } from './drawings';
import { each, escapeHtml, titleHtml } from './html';
import { buildBoard } from './live-board';
import { careHtml, EXAMPLE_LOOK, hoursHtml, sendHtml, waysHtml } from './sections-html';

/**
 * The landing page, written into index.html when the site is built.
 * Everything a person reads is in the file, so it needs no JavaScript.
 */

const SITE = 'https://guilhermeeng99.github.io/timebuddy/';

const IMAGE = `${SITE}og.png`;

/** Asked for right away, so the title is not drawn in one font and then in another. */
const FONTS = [
  './node_modules/@fontsource/dela-gothic-one/files/dela-gothic-one-latin-400-normal.woff2',
  './node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2',
];

/** Fills the two marks that index.html carries. Any other page is left alone. */
export const fillPage = (html: string): string =>
  html.replace('<!--head-->', headHtml).replace('<!--body-->', bodyHtml);

function headHtml(): string {
  const property = (name: string, value: string | number) =>
    `<meta property="og:${name}" content="${escapeHtml(String(value))}" />`;
  const font = (address: string) =>
    `<link rel="preload" href="${address}" as="font" type="font/woff2" crossorigin />`;
  return `<title>${escapeHtml(text.meta.title)}</title>
<meta name="description" content="${escapeHtml(text.meta.description)}" />
<meta name="theme-color" content="#eef7fe" />
${each(FONTS, font)}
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

const bodyHtml = (): string => `<div class="window"><div class="page">
<main>
${heroHtml()}
${boardSectionHtml()}
${waysHtml()}
${hoursHtml()}
${careHtml()}
${sendHtml()}
${closingHtml()}
</main>
${footerHtml()}</div></div>`;

const openLink = (name: string, words: string): string =>
  `<a class="${name}" href="./app/">${words}</a>`;

const actHtml = (rest = ''): string =>
  `<p class="act">${openLink('button', text.open + iconHtml('go'))}${rest}</p>`;

const brandHtml = (): string =>
  '<p class="brand"><img src="./src/ui/icon.svg" alt="" width="48" height="48" />TimeBuddy</p>';

/** A question as large as it goes, and the way in. */
function heroHtml(): string {
  const [first, second, last] = text.hero.title;
  return `<section class="tile wide sky hero">
<div class="masthead">${brandHtml()}${openLink('button small', text.openShort)}</div>
<h1><span>${first}</span> <span>${second} <span class="last">${last}</span></span></h1>
<div class="pitch"><p>${text.hero.body}</p>${actHtml(`<span>${text.free}</span>`)}</div>
</section>`;
}

function boardSectionHtml(): string {
  const example = buildBoard(zones, EXAMPLE_PLACES, EXAMPLE_INSTANT);
  return `<section class="tile white board" id="board" aria-label="${text.board.label}" data-example>${boardHtml(example, EXAMPLE_LOOK)}</section>`;
}

/** A whole day stands on the lower edge of the last tile, one bar for each hour. */
function closingHtml(): string {
  const bars = Array.from({ length: 24 }, (_, hour) => levelHtml(bandOf(hour), { at: hour + 0.5 }));
  return `<section class="tile wide peach closing">
<h2>${titleHtml(text.closing.title)}</h2>${actHtml()}
<div class="skyline" aria-hidden="true">${bars.join('')}</div></section>`;
}

const footerHtml = (): string => `<footer class="foot masthead">${brandHtml()}
<nav class="links" aria-label="${text.footer.label}"><a class="link" href="https://github.com/guilhermeeng99/timebuddy">${text.footer.code}</a>
<a class="link" href="https://www.linkedin.com/in/guigapassos/">LinkedIn</a></nav>
</footer>`;
