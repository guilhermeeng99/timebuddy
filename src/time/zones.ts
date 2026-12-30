/**
 * Everything the app knows about time zones. The rules come from a table built
 * out of the IANA files (scripts/zone-table.ts), never from the browser.
 */

export interface ZoneTable {
  /** IANA release, such as "2026f". */
  release: string;
  /** The day the release was last confirmed to be the newest, as yyyy-mm-dd. */
  checked: string;
  /** First year covered. */
  from: number;
  /** First year NOT covered. */
  to: number;
  /** One row per clock: `names|offsets|index of the offset after each change|gaps in minutes`. */
  zones: string[];
  /** Old spellings and what they point at: `Asia/Calcutta=Asia/Kolkata`. */
  links: string;
}

/** A moment when the clocks of a zone move. Offsets are minutes ahead of UTC. */
export interface ClockChange {
  at: number;
  before: number;
  after: number;
}

/** The answer to "which instant is this local time", and how it was reached. */
export interface Resolution {
  utcInstant: number;
  /** The second instant that reads the same, when the clock went back over it. */
  later: number | null;
  /** Minutes the asked time was pushed forward, when the clock jumped over it. */
  skippedMinutes: number;
}

export interface CalendarDate {
  year: number;
  /** 1 to 12. */
  month: number;
  day: number;
}

export interface LocalTime extends CalendarDate {
  hour: number;
  minute: number;
  second: number;
}

interface Zone {
  /** Instants of the changes, ascending. */
  changes: number[];
  /** Offsets in minutes: `offsets[i]` holds until `changes[i]`, so there is one more. */
  offsets: number[];
}

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

function unpack(row: string, start: number): Zone {
  const [, types = '', index = '', gaps = ''] = row.split('|');
  const minutes = types.split(' ').map(Number);
  let at = start;
  return {
    offsets: [...index].map((digit) => minutes[Number.parseInt(digit, 36)] ?? Number.NaN),
    changes: gaps
      ? gaps.split(' ').map((gap) => {
          at += Number.parseInt(gap, 36) * MINUTE;
          return at;
        })
      : [],
  };
}

/**
 * Local fields as one number, so they can be compared and stepped. It is not an
 * instant: only this folder may turn it into one.
 */
function pack({ year, month, day }: CalendarDate, hour = 0, minute = 0): number {
  return Date.UTC(year, month - 1, day, hour, minute);
}

function unpackLocal(packed: number): LocalTime {
  const fields = new Date(packed);
  return {
    year: fields.getUTCFullYear(),
    month: fields.getUTCMonth() + 1,
    day: fields.getUTCDate(),
    hour: fields.getUTCHours(),
    minute: fields.getUTCMinutes(),
    second: fields.getUTCSeconds(),
  };
}

export type Zones = ReturnType<typeof createZones>;

/**
 * Reads a table and answers questions about it. Every answer is for one zone at
 * one instant (rules 1 and 2 of CLAUDE.md): nothing here returns "the offset of a
 * city".
 *
 * ```ts
 * const zones = createZones(table);
 * zones.localAt('Asia/Kolkata', Date.UTC(2026, 0, 1)); // 05:30 on 1 January
 * ```
 */
export function createZones(table: ZoneTable) {
  const start = Date.UTC(table.from, 0, 1);
  const end = Date.UTC(table.to, 0, 1);
  const rows = new Map<string, string>();
  for (const row of table.zones) {
    for (const name of row.slice(0, row.indexOf('|')).split(' ')) rows.set(name, row);
  }
  const links = new Map(table.links.split(' ').map((pair) => pair.split('=') as [string, string]));
  const unpacked = new Map<string, Zone>();

  function zone(zoneId: string): Zone {
    const known = unpacked.get(zoneId);
    if (known) return known;
    const row = rows.get(zoneId);
    if (!row) throw new RangeError(`unknown zone ${zoneId}`);
    const fresh = unpack(row, start);
    unpacked.set(zoneId, fresh);
    return fresh;
  }

  /** How many changes happened up to `utcInstant`, that one included. */
  function changesUntil({ changes }: Zone, utcInstant: number): number {
    if (!(utcInstant >= start && utcInstant < end)) {
      throw new RangeError(`outside the zone table, ${table.from} to ${table.to}`);
    }
    let low = 0;
    let high = changes.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((changes[middle] ?? Number.POSITIVE_INFINITY) <= utcInstant) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  /** Minutes ahead of UTC, at this instant and no other. */
  function offsetAt(zoneId: string, utcInstant: number): number {
    const found = zone(zoneId);
    return found.offsets[changesUntil(found, utcInstant)] ?? Number.NaN;
  }

  const packedAt = (zoneId: string, utcInstant: number) =>
    utcInstant + offsetAt(zoneId, utcInstant) * MINUTE;

  /** What a clock on the wall of that zone shows at this instant. */
  const localAt = (zoneId: string, utcInstant: number): LocalTime =>
    unpackLocal(packedAt(zoneId, utcInstant));

  /** Clock changes with `from <= at < until`, in order. */
  function changesBetween(zoneId: string, from: number, until: number): ClockChange[] {
    const { changes, offsets } = zone(zoneId);
    return changes
      .map((at, i) => ({
        at,
        before: offsets[i] ?? Number.NaN,
        after: offsets[i + 1] ?? Number.NaN,
      }))
      .filter((change) => change.at >= from && change.at < until && change.before !== change.after);
  }

  function resolvePacked(zoneId: string, packed: number): Resolution {
    const hits = [...new Set(zone(zoneId).offsets)]
      .map((offset) => ({ offset, at: packed - offset * MINUTE }))
      .filter(({ offset, at }) => at >= start && at < end && offsetAt(zoneId, at) === offset)
      .map(({ at }) => at)
      .sort((a, b) => a - b);
    const [first, later = null] = hits;
    if (first !== undefined) return { utcInstant: first, later, skippedMinutes: 0 };
    const gap = changesBetween(zoneId, packed - 2 * DAY, packed + 2 * DAY).find(
      ({ at, before, after }) => packed >= at + before * MINUTE && packed < at + after * MINUTE,
    );
    if (!gap) throw new RangeError(`outside the zone table, ${table.from} to ${table.to}`);
    return {
      utcInstant: packed - gap.before * MINUTE,
      later: null,
      skippedMinutes: gap.after - gap.before,
    };
  }

  /**
   * Turns a local time into an instant. A time the clock jumped over moves forward
   * by the size of the jump; one that happens twice takes the first.
   */
  const instantOf = (zoneId: string, date: CalendarDate, hour = 0, minute = 0): Resolution =>
    resolvePacked(zoneId, pack(date, hour, minute));

  /**
   * First instant of a local date and first instant of the next one. They are equal
   * for a date the zone skipped, like 30 December 2011 in Samoa.
   */
  function dayBounds(zoneId: string, date: CalendarDate): { start: number; end: number } {
    return {
      start: resolvePacked(zoneId, pack(date)).utcInstant,
      end: resolvePacked(zoneId, pack({ ...date, day: date.day + 1 })).utcInstant,
    };
  }

  /** Follows the IANA links, so two spellings of one zone compare as equal. */
  function currentName(zoneId: string): string {
    let name = zoneId;
    for (let target = links.get(name); target; target = links.get(name)) name = target;
    return name;
  }

  return {
    release: table.release,
    checked: table.checked,
    firstInstant: start,
    endInstant: end,
    has: (zoneId: string) => rows.has(zoneId),
    names: () => [...rows.keys()],
    sameZone: (a: string, b: string) => currentName(a) === currentName(b),
    currentName,
    offsetAt,
    localAt,
    changesBetween,
    instantOf,
    dayBounds,
  };
}
