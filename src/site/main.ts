import { defaultPreferences } from '../preferences/preferences';
import { deviceZone } from '../time/browser';
import { createClock } from '../time/clock';
import { zones } from '../time/zone-table';
import { watchArrivals, whenSeen } from './arrivals';
import { clocksHtml } from './board-html';
import { createScreenBoard } from './board-screen';
import { dialHandSvg } from './drawings';
import { type BoardPlace, type LiveBoard, place } from './live-board';
import { rewrite, settle } from './motion';
import { wakeDrawings } from './pointer';
import { letType, wakePicking } from './ways';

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

/** The clocks beside "Just look" and the hand of the dial tell the same present as the board. */
function drawPresent({ rows }: LiveBoard, utcInstant: number): void {
  const look = { zones, clock: format, now: utcInstant };
  const clocks = document.getElementById('clocks');
  const list = clocksHtml(rows.slice(1), look, utcInstant);
  if (clocks) {
    settle(clocks);
    rewrite(clocks, `<ul role="list" class="clocks">${list}</ul>`);
  }
  const hand = document.getElementById('dial-hand');
  if (!hand) return;
  settle(hand);
  hand.innerHTML = dialHandSvg(zones.localAt(home.zoneId, utcInstant));
}

function startBoard(box: HTMLElement): void {
  const clock = createClock();
  const board = createScreenBoard(box, home, format);
  const draw = () => drawPresent(board.show(clock.now()), clock.now());
  draw();
  clock.subscribe(draw);
  // In the window already, it opens in the first frame and not in the one after.
  if (box.getBoundingClientRect().top < window.innerHeight) board.open();
  else whenSeen([box], board.open);
}

function startDrawings(): void {
  wakeDrawings();
  const box = document.querySelector<HTMLElement>('.picking');
  const picking = box && wakePicking(box);
  watchArrivals((element) => {
    if (element === box) picking?.demonstrate();
    const typed = element.querySelector<HTMLElement>('.typed');
    if (typed) letType(typed);
  });
}

const board = document.getElementById('board');
if (board) startBoard(board);
startDrawings();
