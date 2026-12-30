import { createStore } from 'zustand/vanilla';
import type { Clock } from '../time/clock';
import { MINUTE } from '../time/zones';

/** The step of the arrows and of dragging. */
export const STEP = 15 * MINUTE;

/** A time of day that a clock change took away for one day, and whose clock it was. */
export interface MissedTime {
  zoneId: string;
  hour: number;
  minute: number;
}

export type Moment = ReturnType<typeof createMoment>;

/**
 * The instant on the screen: the one the person chose, or the present. It lives
 * outside React so that moving it wakes only the parts that show it, never the
 * hour cells.
 */
export function createMoment(clock: Clock) {
  const store = createStore<{ chosen: number | null; missed: MissedTime | null }>(() => ({
    chosen: null,
    missed: null,
  }));
  return {
    /** Null while the screen follows the present. */
    chosen: () => store.getState().chosen,
    instant: () => store.getState().chosen ?? clock.now(),
    /** `missed` is what was asked for, when the screen had to stop somewhere else. */
    choose: (chosen: number | null, missed: MissedTime | null = null) =>
      store.setState({ chosen, missed }),
    /** Forgotten with the next choice: by then the person has seen where they are. */
    missed: () => store.getState().missed,
    subscribe(listener: () => void): () => void {
      const stops = [store.subscribe(listener), clock.subscribe(listener)];
      return () => {
        for (const stop of stops) stop();
      };
    },
  };
}
