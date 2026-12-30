import { type HourBand, hourBand, isReachable, type WorkingHours } from './band';
import { type CalendarDate, HOUR, MINUTE, type Zones } from './zones';

/** One hour of a city's own clock, as a stretch of time: `[from, until)`. */
export interface LocalHour {
  from: number;
  until: number;
  /** The hour its clock shows, 0 to 23. */
  hour: number;
  band: HourBand;
  /** The local date begins here. */
  startsDay: boolean;
}

export interface Span {
  from: number;
  until: number;
}

/**
 * The hours of one city between two instants. They start when that city's clock
 * strikes, so India's sit half a step to the side of São Paulo's (rule 6). An hour
 * cut short by a clock change is shorter, a repeated one appears twice, and a
 * skipped one is not there (rule 7).
 */
export function localHours(
  zones: Zones,
  zoneId: string,
  { from, until }: Span,
  workingHours: WorkingHours,
): LocalHour[] {
  const hours: LocalHour[] = [];
  let at = startOfLocalHour(zones, zoneId, from);
  while (at < until) {
    const { hour, minute } = zones.localAt(zoneId, at);
    const strike = at + HOUR - minute * MINUTE;
    const change = zones.changesBetween(zoneId, at + 1, strike)[0];
    const next = change?.at ?? strike;
    hours.push({
      from: at,
      until: next,
      hour,
      band: hourBand(hour, workingHours),
      startsDay: at > zones.firstInstant && startsDay(zones, zoneId, at),
    });
    at = next;
  }
  return hours;
}

function startOfLocalHour(zones: Zones, zoneId: string, utcInstant: number): number {
  const { minute } = zones.localAt(zoneId, utcInstant);
  const strike = Math.floor(utcInstant / MINUTE) * MINUTE - minute * MINUTE;
  const changes = zones.changesBetween(zoneId, strike, utcInstant + 1);
  return Math.max(strike, zones.firstInstant, changes.at(-1)?.at ?? 0);
}

function startsDay(zones: Zones, zoneId: string, at: number): boolean {
  return zones.localAt(zoneId, at).day !== zones.localAt(zoneId, at - 1).day;
}

/** The hours of a whole local day: 21 to 27 of them, or none (rule 7). */
export const dayOf = (zones: Zones, zoneId: string, date: CalendarDate): Span => {
  const { start, end } = zones.dayBounds(zoneId, date);
  return { from: start, until: end };
};

export interface Meeting {
  /** Stretches where everybody is reachable, in order. */
  spans: Span[];
  /** Without any, the longest stretch with the most people, and how many. */
  best: (Span & { count: number }) | null;
}

/**
 * When everybody is at work or one hour from it. Each item of `rows` is one city's
 * hours over the same `day`.
 */
export function sharedHours(rows: LocalHour[][], day: Span): Meeting {
  if (!rows.length) return { spans: [], best: null };
  const stretches = countReachable(rows, day);
  const spans = joined(stretches.filter(({ count }) => count === rows.length));
  if (spans.length) return { spans, best: null };
  const most = Math.max(...stretches.map(({ count }) => count));
  const candidates = joined(stretches.filter(({ count }) => count === most));
  const longest = candidates.reduce<Span | null>(
    (best, span) => (best && lengthOf(best) >= lengthOf(span) ? best : span),
    null,
  );
  return { spans, best: longest && most > 0 ? { ...longest, count: most } : null };
}

const lengthOf = ({ from, until }: Span) => until - from;

/** Cuts the day wherever any city changes hour and counts who is reachable in each. */
function countReachable(rows: LocalHour[][], day: Span): (Span & { count: number })[] {
  const inside = (at: number) => at > day.from && at < day.until;
  const edges = new Set(rows.flat().flatMap(({ from, until }) => [from, until].filter(inside)));
  const cuts = [day.from, ...edges, day.until].sort((a, b) => a - b);
  return cuts.slice(0, -1).map((from, i) => ({
    from,
    until: cuts[i + 1] ?? day.until,
    count: rows.filter((hours) =>
      hours.some((hour) => hour.from <= from && from < hour.until && isReachable(hour.band)),
    ).length,
  }));
}

function joined(stretches: Span[]): Span[] {
  const result: Span[] = [];
  for (const { from, until } of stretches) {
    const last = result.at(-1);
    if (last?.until === from) last.until = until;
    else result.push({ from, until });
  }
  return result;
}
