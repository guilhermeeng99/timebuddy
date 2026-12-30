import { MINUTE } from './zones';

export interface Clock {
  /** The current instant, cut to the second or to the minute. */
  now(): number;
  /** Calls back when the value of `now` changes. Returns how to stop. */
  subscribe(listener: () => void): () => void;
  /** Ticks every second instead of every minute. */
  setSeconds(on: boolean): void;
}

/**
 * The only reader of the wall clock (rule 4). Everything else receives the instant,
 * which is what lets a test pick it.
 */
export function createClock(read: () => number = Date.now): Clock {
  const listeners = new Set<() => void>();
  let step = MINUTE;
  let current = cut(read());
  let timer: ReturnType<typeof setTimeout> | undefined;

  function cut(utcInstant: number): number {
    return Math.floor(utcInstant / step) * step;
  }

  function tick(): void {
    clearTimeout(timer);
    const next = cut(read());
    if (next !== current) {
      current = next;
      for (const listener of listeners) listener();
    }
    // Aimed at the next turn each time, so it never drifts away from the real one.
    if (listeners.size) timer = setTimeout(tick, step - (read() % step) + 5);
  }

  // A tab in the background, or a laptop that slept, wakes up with an old hour.
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', tick);

  return {
    now: () => current,
    subscribe(listener) {
      listeners.add(listener);
      tick();
      return () => {
        listeners.delete(listener);
        if (!listeners.size) clearTimeout(timer);
      };
    },
    setSeconds(on) {
      step = on ? 1000 : MINUTE;
      tick();
    },
  };
}
