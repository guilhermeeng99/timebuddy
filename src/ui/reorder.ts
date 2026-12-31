import { LINES } from './flip';
import { tick } from './motion';
import { type Line, landing, resist, stepAside } from './reorder-rules';

/** A mouse may shake this many pixels before a press becomes a drag. */
const GIVE = 4;
/** A finger has to rest on a name first, because sliding over it scrolls the page. */
const REST_MS = 350;
const SHAKE = 10;
/** This close to the top or the bottom of the window, the page goes along. */
const EDGE = 64;
const EDGE_PX_PER_MS = 0.55;
/** Buttons on the label that have their own click, so a press on them lifts nothing. */
const OWN_CLICK = '.home-mark, .make-home';

export interface ReorderHost {
  /** Notes where the lines are seen as one is let go, before anything changes. */
  look: (key: string) => void;
  /** Whether this one may become the person's own city. */
  mayLead: (key: string) => boolean;
  /** Gives a line its new place, 0 being the first. False when it goes back to its own. */
  drop: (key: string, place: number) => boolean;
  /** Plays the way back of a line that did not change places. */
  settle: () => void;
}

export interface Dragging {
  /** Lets go of the line in the air: the board changed, and it is measured no more. */
  putDown: () => void;
  stop: () => void;
}

interface Press {
  row: HTMLElement;
  pointerId: number;
  x: number;
  y: number;
  /** Set for a finger on the name, until it has rested long enough. */
  rest?: ReturnType<typeof setTimeout>;
}

type Lifted = ReturnType<typeof lift>;

/** One line in the air. The styles go straight to the page: React knows only the drop. */
function lift(list: HTMLElement, row: HTMLElement, startY: number, mayLead: boolean) {
  const rows = [...list.querySelectorAll<HTMLElement>(LINES)];
  // Caught again on its way to a place, it would go there first and only then follow.
  for (const each of rows) for (const going of each.getAnimations()) going.cancel();
  const from = rows.indexOf(row);
  const lines: Line[] = rows.map((each) => ({ top: each.offsetTop, height: each.offsetHeight }));
  let to = from;
  // It grows from the side of its name, to where the card has a margin.
  row.style.transformOrigin = `${list.closest('.board-scroll')?.scrollLeft ?? 0}px 50%`;
  list.classList.add('is-sorting');
  row.classList.add('is-lifted');
  return {
    key: row.dataset.line ?? '',
    from,
    windowWidth: innerWidth,
    place: () => to,
    follow(pageY: number): void {
      row.style.translate = `0 ${resist(lines, from, pageY - startY)}px`;
      const next = landing(lines, from, pageY - startY);
      if (next === to) return;
      to = next;
      row.classList.toggle('is-leading', to === 0 && mayLead);
      for (const [i, other] of rows.entries()) {
        if (i !== from) other.style.translate = `0 ${stepAside(lines, from, to, i)}px`;
      }
      tick();
    },
    letGo(): void {
      list.classList.remove('is-sorting');
      row.classList.remove('is-lifted', 'is-leading');
      row.style.transformOrigin = '';
      for (const each of rows) each.style.translate = '';
    },
  };
}

const within = ({ target }: Event, selector: string): HTMLElement | null =>
  target instanceof Element ? target.closest<HTMLElement>(selector) : null;

/** The browser takes the end of a drag for a click, which would open the panel of the city. */
function muteTheClick(): void {
  const stop = (event: Event) => event.stopPropagation();
  addEventListener('click', stop, { capture: true });
  setTimeout(() => removeEventListener('click', stop, { capture: true }));
}

/**
 * Lets the lines be dragged to another place. The grip works for everything that points. A
 * mouse may also pull the line by its name, and a finger or a pen too, after resting on it.
 */
export function followLines(list: HTMLElement, host: ReorderHost): Dragging {
  const listening = new AbortController();
  const { signal } = listening;
  let press: Press | null = null;
  let held: Lifted | null = null;
  /** The one that pressed first. Another finger on the screen neither leads nor drops. */
  let leader = -1;
  /** Whether the press that is ending ever lifted a line. */
  let hasLifted = false;
  let pointerY = 0;
  let liftedAt = 0;
  let lastFrame = 0;

  function forget(): void {
    clearTimeout(press?.rest);
    press = null;
  }

  function begin(): void {
    if (!press) return;
    list.setPointerCapture(press.pointerId);
    held = lift(list, press.row, press.y, host.mayLead(press.row.dataset.line ?? ''));
    forget();
    hasLifted = true;
    liftedAt = pointerY;
    lastFrame = 0;
    tick();
    requestAnimationFrame(goAlong);
  }

  /** The edge that the pointer went to. One where it was already resting pulls nothing. */
  function pull(): -1 | 0 | 1 {
    if (pointerY < EDGE && pointerY < liftedAt - SHAKE) return -1;
    if (pointerY > innerHeight - EDGE && pointerY > liftedAt + SHAKE) return 1;
    return 0;
  }

  /** Runs while a line is held, because at the edge the page moves and the pointer does not. */
  function goAlong(now: number): void {
    if (!held) return;
    // By the time that passed, or a screen twice as fast would scroll twice as fast.
    const by = pull() * EDGE_PX_PER_MS * (lastFrame ? now - lastFrame : 0);
    lastFrame = now;
    if (by) scrollBy({ top: by, behavior: 'instant' });
    held.follow(pointerY + scrollY);
    requestAnimationFrame(goAlong);
  }

  function end(isDropped: boolean): void {
    forget();
    if (!held) return;
    // The last move may be newer than the last frame.
    held.follow(pointerY + scrollY);
    const line = held;
    held = null;
    host.look(line.key);
    const isMoved = isDropped && line.place() !== line.from && host.drop(line.key, line.place());
    line.letGo();
    // A line that moved settles when React has drawn the new order.
    if (!isMoved) host.settle();
  }

  function down(event: PointerEvent): void {
    const row = within(event, LINES);
    const grip = within(event, '.board-grip');
    const isOther = press !== null && press.pointerId !== event.pointerId;
    // Ctrl and a click is the menu of a Mac, which keeps the end of the press to itself.
    if (held || isOther || event.button !== 0 || event.ctrlKey || !row) return;
    if (!grip && (!within(event, '.board-label') || within(event, OWN_CLICK))) return;
    forget();
    const { pointerId, clientX, clientY } = event;
    pointerY = clientY;
    leader = pointerId;
    hasLifted = false;
    press = { row, pointerId, x: clientX, y: clientY + scrollY };
    if (event.pointerType !== 'mouse' && !grip) press.rest = setTimeout(begin, REST_MS);
  }

  function move(event: PointerEvent): void {
    if (event.pointerId !== leader) return;
    // Let go where nobody could hear it, such as outside the window.
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      end(false);
      hasLifted = false;
      return;
    }
    pointerY = event.clientY;
    if (!press) return;
    const [dx, dy] = [event.clientX - press.x, event.clientY + scrollY - press.y];
    if (press.rest !== undefined) {
      if (Math.hypot(dx, dy) > SHAKE) forget();
    } else if (Math.abs(dy) > GIVE) begin();
  }

  function up(event: PointerEvent): void {
    if (event.pointerId !== leader) return;
    pointerY = event.clientY;
    // Also after Esc, when the line is back and the button is still down.
    if (hasLifted) muteTheClick();
    hasLifted = false;
    end(true);
  }

  list.addEventListener('pointerdown', down, { signal });
  list.addEventListener('pointermove', move, { signal });
  // On the window: a press may end beside the board before it has lifted anything.
  addEventListener('pointerup', up, { signal });
  addEventListener('pointercancel', ({ pointerId }) => pointerId === leader && end(false), {
    signal,
  });
  // Or the browser would scroll the page away from under a line held by its name.
  const keepStill = (event: Event) => held && event.preventDefault();
  list.addEventListener('touchmove', keepStill, { signal, passive: false });
  list.addEventListener('contextmenu', keepStill, { signal });
  addEventListener('keydown', ({ key }) => key === 'Escape' && held && end(false), { signal });
  // Only the width changes the lines. On a phone the height changes as the page scrolls.
  addEventListener('resize', () => held && held.windowWidth !== innerWidth && end(false), {
    signal,
  });

  function putDown(): void {
    forget();
    held?.letGo();
    held = null;
  }
  return {
    putDown,
    stop: () => {
      putDown();
      listening.abort();
    },
  };
}
