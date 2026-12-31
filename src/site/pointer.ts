import { hourAround } from './pick';

/**
 * How the drawings feel a mouse or a finger. A finger only slides sideways here: up and
 * down it scrolls the page, which `touch-action` in picking.css leaves to the browser. A pen
 * does as a finger.
 */

const isFinger = ({ pointerType }: PointerEvent): boolean => pointerType !== 'mouse';

/** Lets the dots swell around an hour of a drawing, counted from its start. Null rests them. */
export function stir(drawing: HTMLElement | SVGElement, hour: number | null): void {
  drawing.classList.toggle('stirred', hour !== null);
  if (hour === null) drawing.style.removeProperty('--near');
  else drawing.style.setProperty('--near', hour.toFixed(2));
}

/** No finger is still. The browser needs about as much to tell a scroll from a tap. */
const SHAKE_PX = 12;

function isSideways(from: PointerEvent, to: PointerEvent): boolean {
  const across = Math.abs(to.clientX - from.clientX);
  return across > SHAKE_PX && across > Math.abs(to.clientY - from.clientY);
}

/** What a mouse can point from. A finger has to be on the hours themselves. */
const AREA = '.grid-lines, .picking';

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
 * Tells where on the hours somebody points, and null when they leave. A mouse only has to
 * pass over them. What a finger picked stays, so it can be read, until it taps something
 * else. `remember` gives back what takes a slide away again, for when it turns out to be the
 * page that moves.
 */
export function followHours(
  box: HTMLElement,
  pointed: (share: number | null, how: How) => void,
  remember: () => () => void,
): void {
  const tell = (event: PointerEvent, how: How) => pointed(shareOf(box, event), how);
  // Where a finger landed, until it goes sideways. Before that it may be about to scroll.
  let landed: PointerEvent | null = null;
  let takeBack: (() => void) | null = null;

  function slide(event: PointerEvent): void {
    // Neither a second finger, which zooms, nor a pen in the air.
    if (isFinger(event) && !(event.isPrimary && event.buttons)) return;
    if (landed) {
      if (!isSideways(landed, event)) return;
      landed = null;
      takeBack = remember();
    }
    tell(event, 'slide');
  }

  box.addEventListener('pointermove', slide);
  box.addEventListener('pointerdown', (event) => {
    if (!isFinger(event)) tell(event, 'tap');
    else if (event.isPrimary) [landed, takeBack] = [event, null];
  });
  box.addEventListener('pointerup', (event) => {
    if (!isFinger(event) || !event.isPrimary) return;
    [landed, takeBack] = [null, null];
    tell(event, 'tap');
  });
  box.addEventListener('pointerleave', (event) => isFinger(event) || pointed(null, 'slide'));
  // The browser took the finger to scroll or to zoom, maybe to read the clocks further down.
  box.addEventListener('pointercancel', ({ isPrimary }) => {
    if (!isPrimary) return;
    takeBack?.();
    [landed, takeBack] = [null, null];
  });
  // The end of a touch and not its start: what scrolls the page has no such end.
  document.addEventListener('pointerup', ({ target }) => {
    if (target instanceof Node && !box.contains(target)) pointed(null, 'tap');
  });
}

/** Swells the dots of a drawing under the pointer, and lets them rest when it goes. */
function swellUnder<Drawing extends HTMLElement | SVGElement>(
  drawing: Drawing,
  hourOf: (event: PointerEvent, box: DOMRect) => number,
): void {
  const swell = (event: Event) => {
    if (!(event instanceof PointerEvent)) return;
    stir(drawing, hourOf(event, drawing.getBoundingClientRect()));
  };
  const rest = () => stir(drawing, null);
  for (const name of ['pointerdown', 'pointermove']) drawing.addEventListener(name, swell);
  for (const name of ['pointerleave', 'pointercancel']) drawing.addEventListener(name, rest);
}

/** The rows and the wave that nobody picks from still answer. */
export function wakeDrawings(): void {
  for (const strip of document.querySelectorAll<HTMLElement>('.strip')) {
    const hours = Number(strip.style.getPropertyValue('--hours'));
    swellUnder(strip, ({ clientX }, { left, width }) => ((clientX - left) / width) * hours);
  }
  const dial = document.querySelector<SVGElement>('.dial');
  if (!dial) return;
  swellUnder(dial, ({ clientX, clientY }, { left, top, width, height }) =>
    hourAround(clientX - left - width / 2, clientY - top - height / 2),
  );
}
