import { type Language, pickLanguage } from '../i18n/language';
import { siteEn } from '../i18n/site.en';
import { sitePtBR } from '../i18n/site.pt-BR';
import { defaultPreferences } from '../preferences/preferences';
import { deviceZone } from '../time/browser';
import { createClock } from '../time/clock';
import { zones } from '../time/zone-table';
import { type BoardLook, boardHtml, clocksHtml } from './board-html';
import { dialHandSvg } from './drawings';
import { type BoardPlace, boardFor, place } from './live-board';

/**
 * What the landing page gains with JavaScript: the example board turns into the
 * visitor's own, and the other language is offered to whoever reads it better.
 */

const language: Language = document.documentElement.lang === 'pt-BR' ? 'pt-BR' : 'en';
const text = language === 'pt-BR' ? sitePtBR : siteEn;

/** A zone the table does not know is not replaced in silence: the row has a city's name. */
function visitorPlace(): BoardPlace {
  const zoneId = deviceZone();
  return zoneId && zones.has(zoneId) ? { code: null, zoneId } : place('sao-paulo');
}

function draw(home: BoardPlace, utcInstant: number): void {
  const { clock } = defaultPreferences(navigator.language);
  const look: BoardLook = { zones, text, language, clock, now: utcInstant };
  const live = boardFor(zones, home, utcInstant);
  fill('board', boardHtml(live, look));
  fill(
    'clocks',
    `<ul role="list" class="clocks">${clocksHtml(live.rows.slice(1), look, utcInstant)}</ul>`,
  );
  fill('dial-hand', dialHandSvg(zones.localAt(home.zoneId, utcInstant)));
}

function fill(id: string, html: string): void {
  const box = document.getElementById(id);
  if (!box) return;
  box.innerHTML = html;
  delete box.dataset.example;
}

/** Offered, never forced: the link already there says so in the visitor's language. */
function offerOtherLanguage(): void {
  if (pickLanguage(navigator.languages) === language) return;
  const link = document.querySelector<HTMLElement>('.top .link');
  if (!link?.dataset.offer) return;
  link.textContent = link.dataset.offer;
  link.classList.add('offered');
}

const clock = createClock();
const home = visitorPlace();
const board = document.getElementById('board');
draw(home, clock.now());
// The dots grow when the board first appears, and not again at every minute.
board?.classList.add('swelling');
clock.subscribe(() => {
  board?.classList.remove('swelling');
  draw(home, clock.now());
});
offerOtherLanguage();
