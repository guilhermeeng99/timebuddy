import { type RefObject, useEffectEvent, useLayoutEffect } from 'react';
import { leave, type Place, placeInWindow } from './motion';

/**
 * Plays the end of an element when its component goes away. The element has to be the one
 * the component itself draws, or React would have taken it out before this is called.
 */
export function useLeaving(
  ref: RefObject<HTMLElement | null>,
  end: Keyframe,
  also?: () => void,
): void {
  const play = useEffectEvent((element: HTMLElement, where: Place) => {
    leave(element, document.body, where, end);
    also?.();
  });
  useLayoutEffect(() => {
    const element = ref.current;
    return () => {
      if (!element) return;
      const where = placeInWindow(element);
      // In development React takes every effect out and puts it back once. Only what is
      // really gone by then has an end to play.
      queueMicrotask(() => element.isConnected || play(element, where));
    };
  }, [ref]);
}
