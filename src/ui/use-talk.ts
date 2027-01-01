import { allCities } from '../board/board';
import { type HourBand, hourBand, isReachable } from '../time/band';
import { addDays, daysBetween } from '../time/dates';
import { type BestStretch, bestStretch, dayOf, localHours, type Span } from '../time/hours';
import { zones } from '../time/zone-table';
import { STEP } from './moment';
import {
  useBoard,
  useGridZone,
  useInstant,
  useNow,
  usePreferences,
  useShownDay,
  useToday,
} from './services';

export interface Talk {
  /** What hour it is for each city on the board, in its order. */
  bands: HourBand[];
  ready: number;
  /** The hour to propose, or null when there is none to jump to. */
  best: (BestStretch & { isTomorrow: boolean }) | null;
  /** At the moment on the screen as many can talk as it gets, and it wakes up nobody else. */
  isBest: boolean;
}

/** Who can talk at the moment on the screen, and when it would be better. */
export function useTalk(): Talk {
  const { workingHours } = usePreferences();
  const instant = useInstant();
  const cities = allCities(useBoard()).filter(({ zoneId }) => zones.has(zoneId));
  const bands = cities.map(({ zoneId }) =>
    hourBand(zones.localAt(zoneId, instant).hour, workingHours),
  );
  const ready = bands.filter(isReachable).length;
  const best = useBest((span) =>
    bestStretch(
      cities.map(({ zoneId }) => localHours(zones, zoneId, span, workingHours)),
      span,
    ),
  );
  const asleep = bands.filter((band) => band === 'night').length;
  const isBest = best === null || (ready >= best.count && asleep <= best.asleep);
  return { bands, ready, best, isBest };
}

/** The best of the day on the screen. Of today it is what is left, unless tomorrow is better. */
function useBest(bestIn: (span: Span) => BestStretch | null): Talk['best'] {
  const day = useShownDay();
  const today = useToday();
  const now = useNow();
  const tomorrow = dayOf(zones, useGridZone(), addDays(today, 1));
  if (daysBetween(today, day.date) !== 0) return of(bestIn(day), false);
  const left = bestIn({ from: Math.floor(now / STEP) * STEP, until: day.until });
  const next = bestIn(tomorrow);
  return next && isWorthTheWait(next, left) ? of(next, true) : of(left, false);
}

/** More can talk tomorrow. When only one ever can, it is also worth it to wake up nobody. */
function isWorthTheWait(next: BestStretch, left: BestStretch | null): boolean {
  if (!left || next.count > left.count) return true;
  return left.count <= 1 && next.count === left.count && next.asleep < left.asleep;
}

const of = (best: BestStretch | null, isTomorrow: boolean) => best && { ...best, isTomorrow };
