/**
 * Movement played on top of the page. It goes through the browser's own animations and not
 * through styles or React: nothing is left behind, the dots are not drawn again for it, and
 * whoever asked their system for less motion gets none.
 */
export const isStill = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The curves of tokens.css. */
type Curve = 'spring' | 'glide' | 'out';

const curves = new Map<Curve, string>();

/** An older browser refuses `linear()` with an error, and a plain curve is better than that. */
function curveOf(name: Curve): string {
  const known = curves.get(name);
  if (known) return known;
  const written = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
  const curve = CSS.supports('transition-timing-function', written) ? written : 'ease-out';
  curves.set(name, curve);
  return curve;
}

interface Pace {
  duration?: number;
  delay?: number;
  curve?: Curve;
}

/**
 * ```ts
 * play(button, [{ scale: 0.8 }, { scale: 1 }]);
 * ```
 */
export function play(
  element: Element,
  keyframes: Keyframe[],
  { duration = 450, delay = 0, curve = 'spring' }: Pace = {},
): Animation | null {
  if (isStill()) return null;
  return element.animate(keyframes, { duration, delay, easing: curveOf(curve), fill: 'backwards' });
}

const LEAVING = 200;

/** Where something was seen, and how far down it was scrolled. */
export interface Place {
  style: Partial<CSSStyleDeclaration>;
  scrollTop?: number;
}

/**
 * Lets something that has left the page be seen going away. React takes an element out at
 * once, so a copy that nobody can press or hear plays the end.
 */
export function leave(
  element: HTMLElement,
  into: HTMLElement,
  { style, scrollTop = 0 }: Place,
  end: Keyframe,
): void {
  if (isStill()) return;
  const copy = copyOf(element);
  Object.assign(copy.style, { margin: '0', pointerEvents: 'none', ...style });
  into.append(copy);
  copy.scrollTop = scrollTop;
  const playing = copy.animate([{}, end], {
    duration: LEAVING,
    easing: 'ease-in',
    fill: 'forwards',
  });
  playing.finished.finally(() => copy.remove());
}

/** The same to the eye, and nothing to a click, to the keyboard or to a form. */
function copyOf(element: HTMLElement): HTMLElement {
  const copy = element.cloneNode(true) as HTMLElement; // a clone is of the same kind
  if (copy instanceof HTMLDialogElement) copy.open = true;
  copy.inert = true;
  copy.ariaHidden = 'true';
  // It is on its way out, so it does not play its arrival again.
  copy.classList.add('is-leaving');
  // What a list has chosen is the one thing that a clone forgets.
  const lists = element.querySelectorAll('select');
  for (const [i, list] of copy.querySelectorAll('select').entries()) {
    list.selectedIndex = lists[i]?.selectedIndex ?? -1;
  }
  for (const named of [copy, ...copy.querySelectorAll('[id], [name]')]) {
    named.removeAttribute('id');
    named.removeAttribute('name');
  }
  return copy;
}

/** The browser rounds the sizes it tells. A hair too narrow, the last word would wrap. */
const HAIR = 0.02;

/**
 * The same place in the window, for what does not belong to a list. A button that was just
 * pressed is still smaller, so its size and its scale are told apart: written at the smaller
 * size, its text would break.
 */
export function placeInWindow(element: Element): Place {
  const seen = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  const width = Number.parseFloat(style.width) + HAIR;
  const height = Number.parseFloat(style.height) + HAIR;
  const place = {
    position: 'fixed',
    zIndex: '50',
    inset: 'auto',
    left: `${seen.left + (seen.width - width) / 2}px`,
    top: `${seen.top + (seen.height - height) / 2}px`,
    width: `${width}px`,
    height: `${height}px`,
    scale: style.scale,
    opacity: style.opacity,
  };
  return { style: place, scrollTop: element.scrollTop };
}

/** A small knock in the hand, on the phones that have it. */
export function tick(milliseconds = 8): void {
  if ('vibrate' in navigator && !isStill()) navigator.vibrate(milliseconds);
}
