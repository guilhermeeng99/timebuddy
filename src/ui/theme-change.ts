import { flushSync } from 'react-dom';
import { isStill } from './motion';

const LASTS = 480;

/**
 * Changes the look of the whole page as a circle that grows from the button that asked for
 * it. A browser that cannot do this changes it at once.
 */
export function reveal(from: Element, change: () => void): void {
  if (isStill() || !('startViewTransition' in document)) {
    change();
    return;
  }
  const { left, top, width, height } = from.getBoundingClientRect();
  const [x, y] = [left + width / 2, top + height / 2];
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  // The browser takes its second picture when this returns, so React cannot leave it for later.
  const passing = document.startViewTransition(() => flushSync(change));
  const grow = () =>
    document.documentElement.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
      { duration: LASTS, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' },
    );
  letPressesThrough(passing);
  // Refused when the tab is hidden or another change comes on top. The theme is right anyway.
  passing.ready.then(grow, () => undefined);
}

/**
 * While the circle grows, the browser gives every press to the page itself and not to what
 * is under it. So the first one ends the circle and is handed over, and so is its click.
 */
function letPressesThrough(passing: ViewTransition): void {
  const press = (event: PointerEvent) => {
    passing.skipTransition();
    if (event.target !== document.documentElement) return;
    under(event)?.dispatchEvent(new PointerEvent('pointerdown', event));
    addEventListener('click', handOver, { capture: true, once: true });
  };
  addEventListener('pointerdown', press, { capture: true, once: true });
  const stop = () => removeEventListener('pointerdown', press, { capture: true });
  passing.finished.then(stop, stop);
}

const under = ({ clientX, clientY }: MouseEvent) => document.elementFromPoint(clientX, clientY);

function handOver(event: MouseEvent): void {
  if (event.target !== document.documentElement) return;
  const meant = under(event);
  // A list opens with the press and not with the click, so a click alone does nothing.
  if (meant instanceof HTMLSelectElement) {
    meant.focus();
    meant.showPicker?.();
  } else meant?.dispatchEvent(new MouseEvent('click', event));
}
