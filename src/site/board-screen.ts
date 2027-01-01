import { siteText as text } from '../text/site';
import { type ClockFormat, formatClock } from '../time/format';
import { zones } from '../time/zone-table';
import { MINUTE } from '../time/zones';
import { type BoardLook, boardHtml, whoHtml } from './board-html';
import { type BoardPlace, boardFor, type LiveBoard } from './live-board';
import { APART_MS, pointRows } from './marks';
import { burst, knock, moveOnce, rewrite, settle } from './motion';
import { holds, quarterAt } from './pick';
import { followHours } from './pointer';

/** The bars of the day stand by then, and the green has its turn. */
const GREEN_TURN_MS = 750;

/** By then a string on its way is close enough to where it goes. */
const ALMOST_THERE_MS = 240;

type How = 'slide' | 'tap' | 'key';

/** Hears what hour it is at home at the time shown. */
type Seen = (localHour: number) => void;

/** The live board on the screen: the present, or the hour somebody points at. */
export function createScreenBoard(
  box: HTMLElement,
  home: BoardPlace,
  clock: ClockFormat,
  seen: Seen,
) {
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

  /** Points at the hour on the screen: the string, the knob, the beads and the keyboard's range. */
  function mark(shown: LiveBoard): HTMLElement[] {
    const at = picked ?? now;
    const local = zones.localAt(home.zoneId, at);
    const time = formatClock(local, clock);
    box.classList.toggle('stirred', picked !== null);
    box.dataset.hour = works(picked) ? 'works' : picked === null ? 'now' : 'picked';
    const moved = pointRows(box, shown, at, clock);
    const knob = box.querySelector('.knob b');
    if (knob) knob.textContent = picked === null ? text.board.now : time;
    seen(local.hour);
    const range = box.querySelector<HTMLInputElement>('.range');
    if (range) {
      range.value = String((at - shown.day.from) / MINUTE);
      range.ariaValueText = works(picked) ? `${time}, ${text.hours.shared.name}` : time;
    }
    return moved;
  }

  function pick(utcInstant: number | null, how: How): void {
    if (!board) return;
    box.classList.toggle('sliding', how === 'slide' && utcInstant !== null);
    if (utcInstant === picked && how !== 'tap') return;
    const worked = works(picked);
    picked = utcInstant;
    write(board);
    const moved = mark(board);
    const beads = how === 'tap' && picked !== null ? box.querySelectorAll('.bead') : moved;
    if (how !== 'slide') for (const [i, bead] of [...beads].entries()) knock(bead, i * APART_MS);
    if (works(picked) && !worked) setTimeout(cheer, how === 'slide' ? 0 : ALMOST_THERE_MS);
  }

  /** Only the clocks change with the hour: the bars are never drawn again for it. */
  function write({ day, rows }: LiveBoard): void {
    const [first] = rows;
    for (const [i, words] of [...box.querySelectorAll('li .words')].entries()) {
      const row = rows[i];
      if (row && first) rewrite(words, whoHtml(row, first, day, look()));
    }
  }

  /** Green flies as the knob comes into an hour that works for everyone. */
  function cheer(): void {
    const knob = box.querySelector('.knob b');
    if (!knob || !works(picked)) return;
    const { left, top, width, height } = knob.getBoundingClientRect();
    burst(left + width / 2, top + height / 2, width / 2);
    knock(knob);
  }

  /** The day opens from morning to night, and then the hour that works says so, once. */
  function open(): void {
    moveOnce(box, 'opening');
    setTimeout(() => {
      const green = box.querySelector('.shared');
      if (!green) return;
      const { left, top, width, height } = green.getBoundingClientRect();
      burst(left + width / 2, top + height / 2, width / 2);
      knock(green);
    }, GREEN_TURN_MS);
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
