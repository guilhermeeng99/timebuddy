import { defaultPreferences } from '../preferences/preferences';
import { deviceZone } from '../time/browser';
import { createClock } from '../time/clock';
import { skyAt } from '../time/sky';
import { zones } from '../time/zone-table';
import { watchArrivals, whenSeen } from './arrivals';
import { clocksHtml } from './board-html';
import { createScreenBoard } from './board-screen';
import { wakeDial } from './dial-screen';
import { type BoardPlace, type LiveBoard, place } from './live-board';
import { rewrite, settle } from './motion';
import { wakeBars } from './pointer';
import { createPicking, letType, wakeBest } from './ways';

/**
 * What the landing page gains with JavaScript: the example board turns into the
 * visitor's own, and everything on the page answers whoever touches it.
 */

/** A zone the table does not know is not replaced in silence: the row has a city's name. */
function visitorPlace(): BoardPlace {
  const zoneId = deviceZone();
  return zoneId && zones.has(zoneId) ? { code: null, zoneId } : place('sao-paulo');
}

const home = visitorPlace();
const { clock: format } = defaultPreferences(navigator.language);
const find = (query: string) => document.querySelector<HTMLElement>(query);

const dialBox = find('.dial');
const dial = dialBox && wakeDial(dialBox, format);

/** The clocks of "Just look" and the dial tell the same present as the board. */
function drawPresent({ rows }: LiveBoard, utcInstant: number): void {
  const look = { zones, clock: format, now: utcInstant };
  const clocks = find('#clocks');
  const list = clocksHtml(rows.slice(1), look, utcInstant);
  if (clocks) {
    settle(clocks);
    rewrite(clocks, `<ul role="list" class="clocks">${list}</ul>`);
  }
  dial?.setNow(zones.localAt(home.zoneId, utcInstant).hour);
}

function startBoard(box: HTMLElement): void {
  const clock = createClock();
  const hero = find('.hero');
  const board = createScreenBoard(box, home, format, (localHour) => {
    // The sky over the question is the one of the hour shown.
    if (hero) hero.dataset.sky = skyAt(localHour);
  });
  const draw = () => drawPresent(board.show(clock.now()), clock.now());
  draw();
  clock.subscribe(draw);
  // In the window already, it opens in the first frame and not in the one after.
  if (box.getBoundingClientRect().top < window.innerHeight) board.open();
  else whenSeen([box], board.open);
}

/** What a tile does by itself when somebody gets to it, once. */
function actsOf(): Map<Element, () => void> {
  const acts = new Map<Element, () => void>();
  const [pick, type, best] = ['.pick', '.type', '.choose'].map(find);
  const box = pick?.querySelector<HTMLElement>('.picking');
  const typed = type?.querySelector<HTMLElement>('.typed');
  if (pick && box) acts.set(pick, createPicking(box).demonstrate);
  if (type && typed) acts.set(type, () => letType(typed));
  if (best) acts.set(best, wakeBest(best).demonstrate);
  return acts;
}

function startDrawings(): void {
  wakeBars();
  const acts = actsOf();
  watchArrivals((element) => acts.get(element)?.());
}

const board = find('#board');
if (board) startBoard(board);
startDrawings();
