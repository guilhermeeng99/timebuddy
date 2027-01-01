import { DEFAULT_WORKING_HOURS } from '../time/band';
import { dayOf, type LocalHour, localHours, type Span } from '../time/hours';
import { type Meeting, sharedHours } from '../time/meeting';
import { HOUR, type Zones } from '../time/zones';
import { COMPANY, COMPANY_SETS, SITE_CITIES, type SiteCityCode } from './cities';

/** A city on the board. The visitor's own row has a zone but no city we can name. */
export interface BoardPlace {
  code: SiteCityCode | null;
  zoneId: string;
}

export interface BoardRow extends BoardPlace {
  hours: LocalHour[];
}

/** One day of the first row's city, read on every other city's clock. */
export interface LiveBoard {
  day: Span;
  rows: BoardRow[];
  meeting: Meeting;
}

export const place = (code: SiteCityCode): BoardPlace => ({ code, zoneId: SITE_CITIES[code] });

/** The board for the local day of `places[0]` that holds `utcInstant`. */
export function buildBoard(
  zones: Zones,
  places: readonly BoardPlace[],
  utcInstant: number,
): LiveBoard {
  const [home] = places;
  if (!home) throw new RangeError('a board needs at least one place');
  const day = dayOf(zones, home.zoneId, zones.localAt(home.zoneId, utcInstant));
  const rows = places.map((at) => ({
    ...at,
    hours: localHours(zones, at.zoneId, day, DEFAULT_WORKING_HOURS),
  }));
  return {
    day,
    rows,
    meeting: sharedHours(
      rows.map(({ hours }) => hours),
      day,
    ),
  };
}

/**
 * The visitor's row and three cities they could really talk to today: the first set
 * that leaves at least one hour good for everyone. Someone in New York would find
 * none with Mumbai, and a page about shared hours should open with one.
 */
export function boardFor(zones: Zones, home: BoardPlace, utcInstant: number): LiveBoard {
  const boards = COMPANY_SETS.map((codes) =>
    buildBoard(zones, [home, ...companyOf(zones, home, codes, utcInstant)], utcInstant),
  );
  const found = boards.find((board) => lengthOf(longestSpan(board.meeting)) >= HOUR);
  const [first] = boards;
  if (!first) throw new RangeError('no set of cities');
  return found ?? first;
}

/** Leaves out whoever reads the same clock as the visitor: the row would say nothing. */
function companyOf(
  zones: Zones,
  home: BoardPlace,
  codes: readonly SiteCityCode[],
  utcInstant: number,
): BoardPlace[] {
  const mine = zones.offsetAt(home.zoneId, utcInstant);
  return codes
    .map(place)
    .filter(({ zoneId }) => zones.offsetAt(zoneId, utcInstant) !== mine)
    .slice(0, COMPANY);
}

const lengthOf = (span: Span | null) => (span ? span.until - span.from : 0);

/** The stretch the sentence names. A day can have two, one at each end. */
export const longestSpan = ({ spans }: Meeting): Span | null =>
  spans.reduce<Span | null>((best, span) => (lengthOf(span) > lengthOf(best) ? span : best), null);

/** When a city is at work inside the day shown, as whole stretches. */
export function workSpans({ hours }: BoardRow, day: Span): Span[] {
  const spans: Span[] = [];
  for (const { band, from, until } of hours) {
    if (band !== 'work') continue;
    const last = spans.at(-1);
    const end = Math.min(until, day.until);
    if (last?.until === from) last.until = end;
    else spans.push({ from: Math.max(from, day.from), until: end });
  }
  return spans;
}
