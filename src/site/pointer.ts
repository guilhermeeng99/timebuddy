import { stir } from './marks';
import { stretch } from './motion';

/**
 * How the drawings feel a mouse or a finger. A finger only slides sideways here: up and
 * down it scrolls the page, which `touch-action` in track.css leaves to the browser. A pen
 * does as a finger.
 */

const isFinger = ({ pointerType }: PointerEvent): boolean => pointerType !== 'mouse';

/** A pen that only hovers points at nothing yet. */
const isInTheAir = (event: PointerEvent): boolean => isFinger(event) && !event.buttons;

/** No finger is still. The browser needs about as much to tell a scroll from a tap. */
const SHAKE_PX = 12;

function isSideways(from: PointerEvent, to: PointerEvent): boolean {
  const across = Math.abs(to.clientX - from.clientX);
  return across > SHAKE_PX && across > Math.abs(to.clientY - from.clientY);
}

/** What a mouse can point from. A finger has to be on the hours themselves. */
const AREA = '.grid';

/** How far along the hours an event is, from 0 to 1, or null outside them. */
function shareOf(box: HTMLElement, event: PointerEvent): number | null {
  const track = box.querySelector('.track');
  const on = event.target instanceof Element ? event.target : null;
  if (!track || !on?.closest(isFinger(event) ? '.track' : AREA)) return null;
  const { left, width } = track.getBoundingClientRect();
  const share = (event.clientX - left) / width;
  // A finger that began on the hours may slide past their end.
  return isFinger(event) || (share >= 0 && share <= 1) ? share : null;
}

type How = 'slide' | 'tap';

/**
 * Tells when nobody points at these boxes any more. A mouse only has to leave. What a finger
 * picked stays, so it can be read, until it taps something else.
 */
function whenGone(boxes: readonly HTMLElement[], gone: (how: How) => void): void {
  let isByMouse = false;
  const note = (event: PointerEvent) => {
    if (!isInTheAir(event)) isByMouse = !isFinger(event);
  };
  for (const box of boxes) {
    box.addEventListener('pointerdown', note);
    box.addEventListener('pointermove', note);
    // Where a pen or a finger picked, the browser may still say that a mouse has left.
    box.addEventListener('pointerleave', (event) => {
      if (!isFinger(event) && isByMouse) gone('slide');
    });
  }
  // The end of a touch and not its start: what scrolls the page has no such end.
  document.addEventListener('pointerup', ({ target }) => {
    if (target instanceof Node && !boxes.some((box) => box.contains(target))) gone('tap');
  });
}

/**
 * A finger on the hours may tap, slide along them, or turn out to scroll the page. `remember`
 * gives back what takes a slide away again.
 */
function createFinger(remember: () => () => void) {
  // Where it landed, until it goes sideways. Before that it may be about to scroll.
  let landed: PointerEvent | null = null;
  let takeBack: (() => void) | null = null;
  const lift = () => {
    [landed, takeBack] = [null, null];
  };
  return {
    lift,
    land(event: PointerEvent): void {
      [landed, takeBack] = [event, null];
    },
    isSliding(event: PointerEvent): boolean {
      if (!landed) return true;
      if (!isSideways(landed, event)) return false;
      landed = null;
      takeBack = remember();
      return true;
    },
    /** The browser took it to scroll or to zoom, maybe to read the clocks further down. */
    lose(): void {
      takeBack?.();
      lift();
    },
  };
}

/**
 * Tells each time that somebody points at something in a box. A mouse only has to pass over it.
 * `remember` gives back what takes a slide away again, for when it turns out to be the page that
 * moves.
 */
function followPointer(
  box: HTMLElement,
  tell: (event: PointerEvent, how: How) => void,
  remember: () => () => void,
): void {
  const finger = createFinger(remember);
  box.addEventListener('pointermove', (event) => {
    // A second finger zooms.
    if (isInTheAir(event) || !event.isPrimary) return;
    if (!isFinger(event) || finger.isSliding(event)) tell(event, 'slide');
  });
  box.addEventListener('pointerdown', (event) => {
    if (!isFinger(event)) tell(event, 'tap');
    else if (event.isPrimary) finger.land(event);
  });
  box.addEventListener('pointerup', (event) => {
    if (!isFinger(event) || !event.isPrimary) return;
    finger.lift();
    tell(event, 'tap');
  });
  box.addEventListener('pointercancel', ({ isPrimary }) => {
    if (isPrimary) finger.lose();
  });
}

/** Tells where on the hours somebody points, and null when they leave. */
export function followHours(
  box: HTMLElement,
  pointed: (share: number | null, how: How) => void,
  remember: () => () => void,
): void {
  followPointer(box, (event, how) => pointed(shareOf(box, event), how), remember);
  whenGone([box], (how) => pointed(null, how));
}

interface Swelling {
  told: (hour: number | null) => void;
  remember: () => () => void;
  /** What belongs to the same picture can be touched without letting the hour go. */
  together?: readonly HTMLElement[];
}

/** Tells the hour under the pointer, and null when it is gone, for a drawing that swells there. */
export function swellUnder(
  drawing: HTMLElement,
  hourOf: (event: PointerEvent, box: DOMRect) => number,
  { told, remember, together = [] }: Swelling,
): void {
  followPointer(drawing, (event) => told(hourOf(event, drawing.getBoundingClientRect())), remember);
  whenGone([drawing, ...together], () => told(null));
}

/** For a drawing that only swells: what a slide that was no slide leaves is its rest. */
function stirUnder(drawing: HTMLElement, hours: number): void {
  const told = (hour: number | null) => stir(drawing, hour);
  swellUnder(drawing, hoursAcross(hours), { told, remember: () => () => told(null) });
}

/**
 * Tells when somebody chooses something whole: a mouse that comes over it, or the tap of a
 * finger. A finger that lands may only be about to scroll, and then it never lifts here.
 */
export function whenChosen(thing: HTMLElement, chosen: () => void): void {
  thing.addEventListener('pointerenter', (event) => {
    if (!isFinger(event)) chosen();
  });
  thing.addEventListener('pointerup', (event) => {
    if (isFinger(event) && event.isPrimary) chosen();
  });
}

/** How far along a row of hours a pointer is, in hours. */
const hoursAcross =
  (hours: number) =>
  ({ clientX }: PointerEvent, { left, width }: DOMRect): number =>
    ((clientX - left) / width) * hours;

/** The drawings that nobody picks from still answer, and so does any bar that is touched. */
export function wakeBars(): void {
  document.addEventListener('pointerdown', ({ target }) => {
    const level = target instanceof Element && target.closest('.level');
    if (level) stretch(level);
  });
  for (const skyline of document.querySelectorAll<HTMLElement>('.skyline')) {
    stirUnder(skyline, skyline.childElementCount);
  }

  for (const strips of document.querySelectorAll<HTMLElement>('.strips')) {
    const hours = Number(strips.style.getPropertyValue('--hours'));
    for (const strip of strips.querySelectorAll<HTMLElement>('.strip')) {
      stirUnder(strip, hours);
    }
  }
}
