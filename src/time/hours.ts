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

/**
 * When everybody is at work or one hour from it. Each item of `rows` is one city's
 * hours over the same `day`.
 */
export const sharedSpans = (rows: LocalHour[][], day: Span): Span[] =>
  rows.length ? joined(countReachable(rows, day).filter(({ count }) => count === rows.length)) : [];

export const lengthOf = ({ from, until }: Span) => until - from;

/** Cuts the day wherever any city changes hour, and says what hour it is for each in between. */
function bandsThrough(rows: LocalHour[][], day: Span): (Span & { bands: HourBand[] })[] {
  const inside = (at: number) => at > day.from && at < day.until;
  const edges = new Set(rows.flat().flatMap(({ from, until }) => [from, until].filter(inside)));
  const cuts = [day.from, ...edges, day.until].sort((a, b) => a - b);
  return cuts.slice(0, -1).map((from, i) => ({
    from,
    until: cuts[i + 1] ?? day.until,
    bands: rows.flatMap(
      (hours) => hours.find((hour) => hour.from <= from && from < hour.until)?.band ?? [],
    ),
  }));
}

/** How many can talk in each stretch of the day. */
export const countReachable = (rows: LocalHour[][], day: Span): (Span & { count: number })[] =>
  bandsThrough(rows, day).map(({ from, until, bands }) => ({
    from,
    until,
    count: bands.filter(isReachable).length,
  }));

/** Shorter than this is no time to meet, as the quarter of an hour that Nepal leaves over. */
const SHORTEST = HOUR / 2;

export interface BestStretch extends Span {
  /** How many can talk in it. */
  count: number;
  /** How many it would wake up. */
  asleep: number;
}

/** A stretch in which nothing changes of what makes it good. */
interface Piece extends Span {
  /** How many can talk, how many are awake and how many are at work. */
  rank: number[];
}

/**
 * The stretch to propose, out of a day or of what is left of it: the one where the most
 * people can talk, then where the fewest would be woken up, then where the most are at work
 * and not an hour from it. Of two that are equal, the longer one, and then the first.
 *
 * For São Paulo and Tokyo, who never work at the same time, it is still an answer: one of them
 * at work and the other one awake.
 */
export function bestStretch(rows: LocalHour[][], day: Span): BestStretch | null {
  if (!rows.length || day.until <= day.from) return null;
  const shortest = Math.min(SHORTEST, lengthOf(day));
  const left = [0, 1, 2].reduce(
    (pieces, question) => keepBest(pieces, question, shortest),
    alike(bandsThrough(rows, day)),
  );
  const best = joined(left).reduce((one, other) => (lengthOf(other) > lengthOf(one) ? other : one));
  const least = (question: number) => Math.min(...left.map((piece) => answerOf(piece, question)));
  return { ...best, count: least(0), asleep: rows.length - least(1) };
}

const answerOf = ({ rank }: Piece, question: number) => rank[question] ?? 0;

/**
 * Asks one of the three questions, and keeps where the answer is the highest that lasts long
 * enough without a break. It may take a few pieces to last: with Nepal on the board there are
 * quarters of an hour, none of them enough alone.
 */
function keepBest(pieces: Piece[], question: number, shortest: number): Piece[] {
  const answers = pieces.map((piece) => answerOf(piece, question)).sort((a, b) => b - a);
  for (const answer of new Set(answers)) {
    const good = pieces.filter((piece) => answerOf(piece, question) >= answer);
    const runs = joined(good).filter((run) => lengthOf(run) >= shortest);
    const isInside = ({ from }: Span) => runs.some((run) => run.from <= from && from < run.until);
    if (runs.length) return good.filter(isInside);
  }
  return pieces;
}

/** Joins the neighbours that are as good as each other. */
function alike(stretches: (Span & { bands: HourBand[] })[]): Piece[] {
  const result: Piece[] = [];
  for (const { from, until, bands } of stretches) {
    const awake = bands.filter((band) => band !== 'night').length;
    const working = bands.filter((band) => band === 'work').length;
    const rank = [bands.filter(isReachable).length, awake, working];
    const last = result.at(-1);
    if (last && String(last.rank) === String(rank)) last.until = until;
    else result.push({ from, until, rank });
  }
  return result;
}

/** Makes one of the stretches that touch each other. */
export function joined(stretches: Span[]): Span[] {
  const result: Span[] = [];
  for (const { from, until } of stretches) {
    const last = result.at(-1);
    if (last?.until === from) last.until = until;
    else result.push({ from, until });
  }
  return result;
}
