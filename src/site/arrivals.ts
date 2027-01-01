import { isStill, moveOnce } from './motion';

/** What moves as it comes into sight: tiles and words rise, and drawings open. */
const ARRIVING = [
  '.ways-title, .bento > .tile',
  '.dial, .size-words h2, .size-words .lead, .legend > div, .size-words .note',
  '.care h2, .strip-row, .reasons > div',
  '.pair h2, .bubble, .crowd, .points li',
  '.closing h2, .closing .act, .skyline',
].join();

const APART_MS = 70;

/** What is this far inside the window can be seen moving. */
const INSIDE_PX = 48;

/** What acts something out waits until this much of it can be seen, and not only its edge. */
export const ON_STAGE_PX = 130;

type Drawn = HTMLElement | SVGElement;

/**
 * Hides what is still below the window until the person gets there. Only this script hides
 * it, so a page without it has everything in place, and so does whoever asked for less
 * motion. What is in the window when the page opens never waits.
 */
export function watchArrivals(onArrival: (element: Element) => void): void {
  if (isStill()) return;
  const late = [...document.querySelectorAll<Drawn>(ARRIVING)].filter(
    (element) => element.getBoundingClientRect().top >= window.innerHeight,
  );
  for (const element of late) element.classList.add('waiting');
  whenSeen(late, (seen) => {
    // Somebody who jumps to the end does not wait for what was passed on the way.
    const inSight = seen.filter((element) => element.getBoundingClientRect().bottom > 0);
    for (const element of seen) {
      const place = Math.max(0, inSight.indexOf(element));
      element.style.setProperty('--after', `${place * APART_MS}ms`);
      element.classList.remove('waiting');
      moveOnce(element, 'arrived');
      onArrival(element);
    }
  });
}

/** Calls back with the elements that come this far inside the window, once each. */
export function whenSeen<Seen extends Element>(
  elements: Seen[],
  callback: (seen: Seen[]) => void,
  inside = INSIDE_PX,
): void {
  const watcher = new IntersectionObserver(
    (entries) => {
      const reached = new Set(entries.filter((entry) => entry.isIntersecting).map((e) => e.target));
      for (const element of reached) watcher.unobserve(element);
      if (reached.size) callback(elements.filter((element) => reached.has(element)));
    },
    // Everything above the window counts as reached.
    { rootMargin: `1000000px 0px -${inside}px` },
  );
  for (const element of elements) watcher.observe(element);
}
