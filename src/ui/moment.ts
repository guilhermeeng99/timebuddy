import { createStore } from 'zustand/vanilla';
import type { Clock } from '../time/clock';
import { MINUTE } from '../time/zones';

/** The step of the arrows and of dragging. */
export const STEP = 15 * MINUTE;

export type Moment = ReturnType<typeof createMoment>;

/**
 * The instant on the screen: the one the person chose, or the present. It lives
 * outside React so that moving it wakes only the parts that show it, never the
 * hour cells.
 */
export function createMoment(clock: Clock) {
  const store = createStore<{ chosen: number | null }>(() => ({ chosen: null }));
  return {
    /** Null while the screen follows the present. */
    chosen: () => store.getState().chosen,
    instant: () => store.getState().chosen ?? clock.now(),
    choose: (chosen: number | null) => store.setState({ chosen }),
    subscribe(listener: () => void): () => void {
      const stops = [store.subscribe(listener), clock.subscribe(listener)];
      return () => {
        for (const stop of stops) stop();
      };
    },
  };
}
