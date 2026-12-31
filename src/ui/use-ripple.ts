import { useEffect } from 'react';
import type { Span } from '../time/hours';
import { play, tick } from './motion';
import { useServices } from './services';

/** How much later each line is than the one above it. */
const STEP_MS = 24;

const percent = (value: string) => Number.parseFloat(value);

/** The dot of a line that an instant falls on, found by its place on the day. */
function dotAt(hours: Element, at: number): Element | null {
  for (const hour of hours.children) {
    if (!(hour instanceof HTMLElement) || hour.ariaHidden) continue;
    const from = percent(hour.style.left);
    if (at >= from && at < from + percent(hour.style.width)) {
      return hour.querySelector('.board-dot');
    }
  }
  return null;
}

/**
 * Knocks on the dot of each city as the moment enters its hour, from the top line down. A
 * city half an hour off answers half an hour later. It plays over the dots that are there,
 * because moving the hour never draws them again.
 */
export function useRipple(boardRef: React.RefObject<HTMLElement | null>, { from, until }: Span) {
  const { moment } = useServices();
  useEffect(() => {
    const last = new WeakMap<Element, Element>();
    const follow = (isHeard: boolean) => {
      const at = ((moment.instant() - from) / (until - from)) * 100;
      const lines = boardRef.current?.querySelectorAll('.board-hours') ?? [];
      let isNew = false;
      for (const [i, hours] of [...lines].entries()) {
        const dot = dotAt(hours, at);
        if (!dot || last.get(hours) === dot) continue;
        last.set(hours, dot);
        isNew = true;
        if (isHeard) knock(hours, dot, i * STEP_MS);
      }
      if (isNew && isHeard && moment.chosen() !== null) tick(5);
    };
    follow(false);
    return moment.subscribe(() => follow(true));
  }, [boardRef, from, until, moment]);
}

/** From the size it has, which under a mouse is a little larger, and back to it. */
const JUMP = [{}, { scale: 1.34, offset: 0.28 }, {}];

/** A small dot is under the open one of the current hour, once React has drawn that. */
function knock(hours: Element, dot: Element, delay: number): void {
  requestAnimationFrame(() => {
    play(hours.querySelector('.board-dot-open') ?? dot, JUMP, { delay, curve: 'out' });
  });
}
