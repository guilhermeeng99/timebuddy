import { expect, it, vi } from 'vitest';
import type { Clock } from '../time/clock';
import { createMoment, STEP } from './moment';

function manualClock(start: number) {
  let now = start;
  const listeners = new Set<() => void>();
  const clock: Clock = {
    now: () => now,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setSeconds: () => {},
  };
  const tick = (to: number) => {
    now = to;
    for (const listener of listeners) listener();
  };
  return { clock, tick, listeners };
}

it('follows the present until somebody chooses, and again after they go back', () => {
  const { clock, tick } = manualClock(1000);
  const moment = createMoment(clock);
  tick(2000);
  expect(moment.instant()).toBe(2000);
  moment.choose(2000 + STEP);
  tick(3000);
  expect(moment.instant()).toBe(2000 + STEP);
  moment.choose(null);
  expect(moment.instant()).toBe(3000);
});

it('remembers the time that a clock change took away, until the next choice', () => {
  const moment = createMoment(manualClock(1000).clock);
  const missed = { zoneId: 'Europe/London', hour: 1, minute: 30 };
  moment.choose(5000, missed);
  expect(moment.missed()).toEqual(missed);
  moment.choose(6000);
  moment.choose(5000);
  expect(moment.missed()).toBeNull();
});

it('tells who listens about both, and lets go of both', () => {
  const { clock, tick, listeners } = manualClock(1000);
  const moment = createMoment(clock);
  const listener = vi.fn();
  const stop = moment.subscribe(listener);
  tick(2000);
  moment.choose(5000);
  expect(listener).toHaveBeenCalledTimes(2);
  stop();
  moment.choose(null);
  expect(listener).toHaveBeenCalledTimes(2);
  expect(listeners.size).toBe(0);
});
