import { isStill, play } from './motion';

const DOTS = 12;
const LASTS = 900;

/**
 * Dots that fly out of a spot. Kept for the two moments worth it: an hour that works for
 * everyone, and a new city of one's own.
 */
export function burst(from: Element, color: '--shared-hour' | '--action'): void {
  if (isStill()) return;
  const { left, top, width, height } = from.getBoundingClientRect();
  const cloud = document.createElement('div');
  cloud.className = 'burst';
  cloud.ariaHidden = 'true';
  cloud.style.left = `${left + width / 2}px`;
  cloud.style.top = `${top + height / 2}px`;
  cloud.style.color = `var(${color})`;
  document.body.append(cloud);
  for (let i = 0; i < DOTS; i++) fly(cloud, i, width / 2);
  setTimeout(() => cloud.remove(), LASTS);
}

/** Three rings instead of chance: it looks as loose, and is the same every time. */
function fly(cloud: HTMLElement, i: number, clear: number): void {
  const dot = document.createElement('span');
  cloud.append(dot);
  const angle = (i / DOTS) * 2 * Math.PI;
  const ring = i % 3;
  const [x, y] = [Math.cos(angle), Math.sin(angle)];
  const at = (far: number, scale: number) => ({
    translate: `${x * (clear + far)}px ${y * (clear * 0.6 + far)}px`,
    scale,
  });
  const far = 24 + ring * 13;
  // They keep their size on the way and shrink at the end, or nobody would see them.
  const frames = [at(0, 0.4), { ...at(far * 0.85, 1.2 - ring * 0.2), offset: 0.8 }, at(far, 0)];
  play(dot, frames, { duration: 560 + ring * 120, curve: 'out' });
  // What the animation ends in, or the dot would come back to the middle.
  Object.assign(dot.style, at(far, 0));
}
