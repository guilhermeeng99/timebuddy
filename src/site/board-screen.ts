import { siteText as text } from '../text/site';
import { type ClockFormat, formatClock } from '../time/format';
import { zones } from '../time/zone-table';
import { MINUTE } from '../time/zones';
import { type BoardLook, boardHtml, whoHtml } from './board-html';
import { type BoardPlace, boardFor, type LiveBoard } from './live-board';
import { burst, knock, moveOnce, rewrite, settle } from './motion';
import { dotAt, holds, quarterAt } from './pick';
import { followHours, stir } from './pointer';
import { hoursInto } from './track';

/** The dots of the day are open by then, and the yellow has its turn. */
const YELLOW_TURN_MS = 650;

/** By then a line on its way is close enough to where it goes. */
const ALMOST_THERE_MS = 240;

/** Each row answers a little after the one above it. */
const APART_MS = 24;

type How = 'slide' | 'tap' | 'key';

/** The live board on the screen: the present, or the hour somebody points at. */
export function createScreenBoard(box: HTMLElement, home: BoardPlace, clock: ClockFormat) {
  let now = 0;
  let board: LiveBoard | null = null;
  let picked: number | null = null;
  let isDrawing = false;

  const look = (): BoardLook => ({ zones, clock, now, picked });
  const works = (at: number | null): boolean =>
    at !== null && !!board?.meeting.spans.some((span) => holds(span, at));

  function show(utcInstant: number): LiveBoard {
    now = utcInstant;
    board = boardFor(zones, home, now);
    if (picked !== null && !holds(board.day, picked)) picked = null;
    const hadFocus = box.contains(document.activeElement);
    isDrawing = true;
    settle(box);
    rewrite(box, boardHtml(board, look()));
    isDrawing = false;
    delete box.dataset.example;
    mark(board);
    if (hadFocus) box.querySelector<HTMLElement>('.range')?.focus({ preventScroll: true });
    return board;
  }

  /** Points at the hour on the screen: the line, the flag, the dots and the keyboard's range. */
  function mark({ day, rows }: LiveBoard): void {
    const at = picked ?? now;
    const time = formatClock(zones.localAt(home.zoneId, at), clock);
    stir(box, picked === null ? null : hoursInto(day, picked));
    box.classList.toggle('works', works(picked));
    for (const flag of box.querySelectorAll('.flag')) flag.textContent = time;
    for (const [i, line] of [...box.querySelectorAll('li .track')].entries()) {
      const open = picked === null ? -1 : dotAt(rows[i]?.hours ?? [], day, picked);
      for (const [place, dot] of [...line.querySelectorAll('.dot')].entries()) {
        dot.classList.toggle('open', place === open);
      }
    }
    const range = box.querySelector<HTMLInputElement>('.range');
    if (!range) return;
    range.value = String((at - day.from) / MINUTE);
    range.ariaValueText = works(picked) ? `${time}, ${text.dots.shared.name}` : time;
  }

  const openDots = () => [...box.querySelectorAll('.dot.open')];

  function pick(utcInstant: number | null, how: How): void {
    if (!board) return;
    box.classList.toggle('sliding', how === 'slide' && utcInstant !== null);
    if (utcInstant === picked && how !== 'tap') return;
    const [before, worked] = [openDots(), works(picked)];
    picked = utcInstant;
    write(board);
    mark(board);
    if (how !== 'slide') {
      const isNew = (dot: Element) => how === 'tap' || !before.includes(dot);
      for (const [i, dot] of openDots().entries()) if (isNew(dot)) knock(dot, i * APART_MS);
    }
    if (works(picked) && !worked) setTimeout(cheer, how === 'slide' ? 0 : ALMOST_THERE_MS);
  }

  /** Only the clocks change with the hour: the dots are never drawn again for it. */
  function write({ day, rows }: LiveBoard): void {
    const [first] = rows;
    for (const [i, who] of [...box.querySelectorAll('li .who')].entries()) {
      const row = rows[i];
      if (row && first) rewrite(who, whoHtml(row, first, day, look()));
    }
  }

  /** Yellow flies as the flag comes into an hour that works for everyone. */
  function cheer(): void {
    const ruler = box.querySelector('.ruler .track');
    const flag = box.querySelector('.flag');
    if (!board || picked === null || !ruler || !flag || !works(picked)) return;
    const { left, top, width, height } = ruler.getBoundingClientRect();
    const share = (picked - board.day.from) / (board.day.until - board.day.from);
    burst(left + share * width, top + height / 2, 30);
    knock(flag);
  }

  /** The day opens from morning to night, and then the hour that works says so, once. */
  function open(): void {
    moveOnce(box, 'opening');
    setTimeout(() => {
      const yellow = box.querySelector('.shared');
      if (!yellow) return;
      const { left, top, width, height } = yellow.getBoundingClientRect();
      burst(left + width / 2, top + height / 2, width / 2);
      knock(yellow);
    }, YELLOW_TURN_MS);
  }

  followHours(
    box,
    (share, how) => {
      if (board) pick(share === null ? null : quarterAt(share, board.day), how);
    },
    () => {
      const before = picked;
      return () => pick(before, 'key');
    },
  );
  box.addEventListener('input', ({ target }) => {
    if (!board || !(target instanceof HTMLInputElement)) return;
    pick(board.day.from + target.valueAsNumber * MINUTE, 'key');
  });
  box.addEventListener('keydown', ({ key }) => {
    if (key === 'Escape') pick(null, 'key');
  });
  // Drawing the board again takes the focus out too, for a moment, and that is no goodbye.
  box.addEventListener('focusout', () => {
    if (!isDrawing) pick(null, 'key');
  });

  return { show, open };
}
