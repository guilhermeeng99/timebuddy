import { newDigits } from './pick';

/**
 * Movement that only code can time. It is played over the page by the browser's own
 * animations: nothing is left behind, and nothing at all happens for people who ask for
 * less of it. The app has the same family in src/ui/motion.ts, which only it may import.
 */
export const isStill = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A curve of tokens.css. An older browser refuses `linear()`, and gets a plain one. */
function curveOf(name: 'spring' | 'out'): string {
  const written = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
  return CSS.supports('transition-timing-function', written) ? written : 'ease-out';
}

function play(
  element: Element,
  keyframes: Keyframe[],
  curve: 'spring' | 'out',
  duration: number,
  delay = 0,
): Animation {
  return element.animate(keyframes, { duration, delay, easing: curveOf(curve), fill: 'backwards' });
}

/** A small jump, from whatever size the thing has now and back to it. */
export function knock(element: Element, delay = 0): void {
  if (!isStill()) play(element, [{}, { scale: 1.3, offset: 0.28 }, {}], 'out', 450, delay);
}

/** A bar that was touched, or is talked about: taller, and back with a wobble. */
export function stretch(bar: Element): void {
  if (isStill()) return;
  const steps = [{}, { scale: '1 1.2', offset: 0.3 }, { scale: '1 0.94', offset: 0.62 }, {}];
  play(bar, steps, 'out', 460);
}

/** Longer than any movement that begins with a class. */
const LASTS_MS = 2600;

/** Starts a movement of motion.css. The class leaves again, or what is drawn later would move. */
export function moveOnce(
  element: Element,
  name: 'arrived' | 'opening' | 'written' | 'cheering',
): void {
  if (isStill()) return;
  element.classList.add(name);
  setTimeout(() => element.classList.remove(name), LASTS_MS);
}

/** Before a piece is drawn again: what is new in it would open or arrive a second time. */
export const settle = (piece: Element): void =>
  piece.closest('.arrived, .opening')?.classList.remove('arrived', 'opening');

const DOTS = 12;

/** Green dots that fly from a point of the window: an hour that works for everyone. */
export function burst(x: number, y: number, clear: number): void {
  if (isStill()) return;
  const cloud = document.createElement('div');
  cloud.className = 'burst';
  cloud.ariaHidden = 'true';
  Object.assign(cloud.style, { left: `${x}px`, top: `${y}px` });
  document.body.append(cloud);
  const flights = Array.from({ length: DOTS }, (_, i) => fly(cloud, i, clear));
  Promise.allSettled(flights.map(({ finished }) => finished)).then(() => cloud.remove());
}

/** Three rings instead of chance: it looks as loose, and is the same every time. */
function fly(cloud: HTMLElement, i: number, clear: number): Animation {
  const dot = document.createElement('span');
  cloud.append(dot);
  const angle = (i / DOTS) * 2 * Math.PI;
  const ring = i % 3;
  const at = (far: number) =>
    `${Math.cos(angle) * (clear + far)}px ${Math.sin(angle) * (clear * 0.5 + far)}px`;
  const end = at(26 + ring * 14);
  // What it ends in, or the dot would come back to the middle until the others land.
  Object.assign(dot.style, { translate: end, scale: '0' });
  return dot.animate(
    [
      { translate: at(0), scale: 0.5, easing: curveOf('out') },
      { translate: end, scale: 1.2 - ring * 0.2, offset: 0.6, easing: 'ease-in' },
      { translate: end, scale: 0 },
    ],
    620 + ring * 120,
  );
}

/** What a clock says, without its AM or PM. */
const numbersOf = (time: Element): string =>
  [...time.childNodes]
    .filter(({ nodeName }) => nodeName !== 'SMALL')
    .map(({ textContent }) => textContent)
    .join('');

/** Writes a piece of the page again. In its clocks, only the digits that changed roll in. */
export function rewrite(box: Element, html: string): void {
  const before = [...box.querySelectorAll('time')].map(numbersOf);
  box.innerHTML = html;
  if (isStill()) return;
  for (const [i, time] of [...box.querySelectorAll('time')].entries()) {
    const old = before[i];
    if (old !== undefined) roll(time, old);
  }
}

/** Writes one clock again, rolling only the digits that changed. */
export function rewriteTime(time: HTMLTimeElement, html: string): void {
  const before = numbersOf(time);
  time.innerHTML = html;
  if (!isStill()) roll(time, before);
}

/** Puts the digits apart to move them, and together again, or some would be spelled aloud. */
function roll(time: HTMLTimeElement, before: string): void {
  const numbers = time.firstChild;
  if (!(numbers instanceof Text) || numbers.data === before) return;
  const { data: after } = numbers;
  const isNew = newDigits(before, after);
  const whole = document.createElement('span');
  const moves = [...after].flatMap((digit, place) => {
    if (!isNew[place] || digit === ' ') {
      whole.append(digit);
      return [];
    }
    const piece = document.createElement('span');
    piece.className = 'digit';
    piece.textContent = digit;
    whole.append(piece);
    return [piece];
  });
  numbers.replaceWith(whole);
  const rolling = moves.map((piece) =>
    play(piece, [{ opacity: 0, translate: '0 0.5em' }, {}], 'spring', 340),
  );
  Promise.allSettled(rolling.map(({ finished }) => finished)).then(() => whole.replaceWith(after));
}
