import { useEffect } from 'react';
import type { Span } from '../time/hours';
import { play, tick } from './motion';
import { useServices } from './services';

/** How much later each line is than the one above it. */
const STEP_MS = 24;

const percent = (value: string) => Number.parseFloat(value);

/** The bar of a line that an instant falls on, found by its place on the day. */
function barAt(hours: Element, at: number): Element | null {
  for (const hour of hours.children) {
    if (!(hour instanceof HTMLElement) || hour.ariaHidden) continue;
    const from = percent(hour.style.left);
    if (at >= from && at < from + percent(hour.style.width)) {
      return hour.querySelector('.board-bar');
    }
  }
  return null;
}

/**
 * Makes the bead of each city jump as the moment enters its hour, from the top line down. A
 * city half an hour off answers half an hour later.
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
        const bar = barAt(hours, at);
        if (!bar || last.get(hours) === bar) continue;
        last.set(hours, bar);
        isNew = true;
        if (isHeard) knock(hours, i * STEP_MS);
      }
      if (isNew && isHeard && moment.chosen() !== null) tick(5);
    };
    follow(false);
    return moment.subscribe(() => follow(true));
  }, [boardRef, from, until, moment]);
}

const JUMP = [{}, { scale: '1.28 1.16', offset: 0.28 }, {}];

/** The bead stands on the new hour once React has drawn it there. */
function knock(hours: Element, delay: number): void {
  requestAnimationFrame(() => {
    const bead = hours.querySelector('.board-bead');
    if (bead) play(bead, JUMP, { delay, curve: 'out' });
  });
}
