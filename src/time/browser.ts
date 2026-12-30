import { DAY, MINUTE, type Zones } from './zones';

/** The zone the device says it is in, spelled its own way, or null. */
export function deviceZone(): string | null {
  try {
    return new Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/** The browser's own opinion of an offset, in minutes. Null for a zone it lacks. */
export function browserOffset(zoneId: string, utcInstant: number): number | null {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: zoneId,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    }).formatToParts(utcInstant);
    const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);
    const local = Date.UTC(
      read('year'),
      read('month') - 1,
      read('day'),
      read('hour'),
      read('minute'),
    );
    return (local - Math.floor(utcInstant / MINUTE) * MINUTE) / MINUTE;
  } catch {
    return null;
  }
}

const TRUSTED_DAYS = 30;

/** Nobody has confirmed the table against IANA for a month. */
export const isTableOld = (zones: Pick<Zones, 'checked'>, utcInstant: number): boolean =>
  utcInstant - Date.parse(zones.checked) > TRUSTED_DAYS * DAY;

/**
 * Zones to mark as doubtful: the table is old and the browser disagrees with it. A
 * recent table is always right about this, because browsers take weeks to update.
 */
export function doubtfulZones(
  zones: Zones,
  zoneIds: Iterable<string>,
  utcInstant: number,
  readBrowser = browserOffset,
): Set<string> {
  if (!isTableOld(zones, utcInstant)) return new Set();
  const known = [...new Set(zoneIds)].filter(zones.has);
  return new Set(
    known.filter((zoneId) => {
      const theirs = readBrowser(zoneId, utcInstant);
      return theirs !== null && theirs !== zones.offsetAt(zoneId, utcInstant);
    }),
  );
}
