import { countReachable, joined, type LocalHour, lengthOf, type Span, sharedSpans } from './hours';

export interface Meeting {
  /** Stretches where everybody is reachable, in order. */
  spans: Span[];
  /** Without any, the longest stretch with the most people, and how many. */
  best: (Span & { count: number }) | null;
}

/**
 * When everybody can talk, and the most that can on a day when everybody never can. Only the
 * landing page says it, so it is not in the file that the app loads.
 */
export function sharedHours(rows: LocalHour[][], day: Span): Meeting {
  const spans = sharedSpans(rows, day);
  if (spans.length || !rows.length) return { spans, best: null };
  const stretches = countReachable(rows, day);
  const most = Math.max(...stretches.map(({ count }) => count));
  const candidates = joined(stretches.filter(({ count }) => count === most));
  const longest = candidates.reduce<Span | null>(
    (best, span) => (best && lengthOf(best) >= lengthOf(span) ? best : span),
    null,
  );
  return { spans, best: longest && most > 0 ? { ...longest, count: most } : null };
}
