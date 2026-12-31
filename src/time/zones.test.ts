import { describe, expect, it } from 'vitest';
import cases from './fixtures/flutter-cases.json';
import longTable from './fixtures/zone-table-2010.json';
import { localHours } from './hours';
import { zones } from './zone-table';
import { createZones, HOUR, MINUTE } from './zones';

/** The answers in flutter-cases.json came from the Flutter app's own test suite. */
const since2010 = createZones(longTable);
const iso = (utcInstant: number) => new Date(utcInstant).toISOString();
const local = (zoneId: string, utc: string, using = zones) => {
  const { year, month, day, hour, minute } = using.localAt(zoneId, Date.parse(utc));
  return iso(Date.UTC(year, month - 1, day, hour, minute)).slice(0, 16);
};
const failures = <T>(list: T[], isRight: (item: T) => boolean) =>
  list.filter((item) => !isRight(item));

describe('against the Flutter app, from 2010 on', () => {
  it('gives the same offset and the same local time', () => {
    const wrong = failures(cases.stateAt, ({ zone, at, offset, wall }) => {
      const same = since2010.offsetAt(zone, Date.parse(at)) === offset;
      return same && local(zone, at, since2010) === wall.slice(0, 16);
    });
    expect(cases.stateAt).toHaveLength(1140);
    expect(wrong).toEqual([]);
  });

  it('finds the same instant for a local time', () => {
    const wrong = failures(cases.instantFor, (item) => {
      const [year = 0, month = 0, day = 0, hour, minute] = item.local;
      const found = since2010.instantOf(item.zone, { year, month, day }, hour, minute);
      const how = found.skippedMinutes
        ? 'shiftedForward'
        : found.later
          ? 'ambiguousFirst'
          : 'exact';
      return iso(found.utcInstant) === item.utc && how === item.resolution;
    });
    expect(cases.instantFor).toHaveLength(1248);
    expect(wrong).toEqual([]);
  });

  it('gives each day the same hours', () => {
    const wrong = failures(cases.dayIn, ({ zone, date, hourCount, first }) => {
      const [year = 0, month = 0, day = 0] = date.split('-').map(Number);
      const { start, end } = since2010.dayBounds(zone, { year, month, day });
      return Math.ceil((end - start) / HOUR) === hourCount && (!hourCount || iso(start) === first);
    });
    expect(cases.dayIn).toHaveLength(71);
    expect(wrong).toEqual([]);
  });

  it('finds the same next clock change', () => {
    const wrong = failures(cases.nextTransition, ({ zone, from, next }) => {
      const start = Date.parse(from);
      const [change] = since2010.changesBetween(zone, start, start + 400 * 24 * HOUR);
      return (change ? iso(change.at) : null) === (next?.atUtc ?? null);
    });
    expect(cases.nextTransition).toHaveLength(171);
    expect(wrong).toEqual([]);
  });

  it('reads every old spelling the old app knew', () => {
    // Not a place, and one the old app had wrong: Vostok does not follow Urumqi.
    const skipped = ['Factory', 'Antarctica/Vostok'];
    const pairs = Object.entries(cases.aliases).filter(([name]) => !skipped.includes(name));
    // The table moves on a year each January, and these cases with it.
    const first = new Date(zones.firstInstant).getUTCFullYear();
    const months = Array.from({ length: 240 }, (_, i) => Date.UTC(first, i, 1));
    const wrong = failures(pairs, ([name, target]) =>
      months.every((at) => zones.offsetAt(name, at) === zones.offsetAt(target, at)),
    );
    expect(pairs).toHaveLength(596);
    expect(wrong).toEqual([]);
  });
});

describe('the table the app ships', () => {
  it.each([
    // Changed in 2026: the Flutter app showed all of these an hour off.
    ['Africa/Casablanca', '2026-12-30T12:00', '2026-12-30T12:00'],
    ['Africa/El_Aaiun', '2026-12-30T12:00', '2026-12-30T12:00'],
    ['America/Vancouver', '2026-12-30T12:00', '2026-12-30T05:00'],
    ['America/Edmonton', '2026-12-30T12:00', '2026-12-30T06:00'],
    ['America/Yellowknife', '2026-12-30T12:00', '2026-12-30T06:00'],
    ['America/Winnipeg', '2026-12-30T12:00', '2026-12-30T07:00'],
    ['America/Inuvik', '2026-12-30T12:00', '2026-12-30T06:00'],
    ['America/Havana', '2026-12-30T12:00', '2026-12-30T08:00'],
    ['Antarctica/Vostok', '2026-12-30T12:00', '2026-12-30T17:00'],
    // No summer time since 2019, which old rules still announce.
    ['America/Sao_Paulo', '2026-12-30T12:00', '2026-12-30T09:00'],
  ])('shows the right hour in %s', (zoneId, utc, expected) => {
    expect(local(zoneId, `${utc}Z`)).toBe(expected);
  });

  it('handles offsets that are not whole hours', () => {
    expect(local('Asia/Kolkata', '2026-12-30T00:00Z')).toBe('2026-12-30T05:30');
    expect(local('Asia/Kathmandu', '2026-12-30T00:00Z')).toBe('2026-12-30T05:45');
    expect(local('Pacific/Chatham', '2026-12-30T00:00Z')).toBe('2026-12-30T13:45');
  });

  it('refuses an instant it does not cover, and a zone it does not have', () => {
    expect(() => zones.offsetAt('UTC', zones.firstInstant - 1)).toThrow(/outside the zone table/);
    expect(() => zones.offsetAt('UTC', zones.endInstant)).toThrow(/outside the zone table/);
    expect(() => zones.offsetAt('Mars/Olympus', 0)).toThrow(/unknown zone/);
  });

  it('covers ten years back and at least nineteen ahead of its last check', () => {
    const year = Number(zones.checked.slice(0, 4));
    expect(new Date(zones.firstInstant).getUTCFullYear()).toBeLessThanOrEqual(year - 10);
    expect(new Date(zones.endInstant).getUTCFullYear()).toBeGreaterThanOrEqual(year + 20);
  });
});

describe('spellings', () => {
  it('knows that two names are one zone', () => {
    expect(zones.sameZone('Asia/Calcutta', 'Asia/Kolkata')).toBe(true);
    expect(zones.sameZone('Europe/Kiev', 'Europe/Kyiv')).toBe(true);
  });

  it('does not join zones that only behave alike', () => {
    expect(zones.sameZone('Europe/London', 'Europe/Lisbon')).toBe(false);
    expect(zones.sameZone('Europe/Berlin', 'Africa/Ceuta')).toBe(false);
  });
});

describe('local time to instant', () => {
  const date = { year: 2026, month: 3, day: 8 };

  it('pushes a time the clock jumped over forward by the jump', () => {
    // New York goes from 02:00 to 03:00 on 8 March 2026.
    const found = zones.instantOf('America/New_York', date, 2, 30);
    expect(found.skippedMinutes).toBe(60);
    expect(zones.localAt('America/New_York', found.utcInstant)).toMatchObject({
      hour: 3,
      minute: 30,
    });
  });

  it('takes the first of a time that happens twice, and says so', () => {
    // And back from 02:00 to 01:00 on 1 November.
    const found = zones.instantOf('America/New_York', { year: 2026, month: 11, day: 1 }, 1, 30);
    expect(iso(found.utcInstant)).toBe('2026-11-01T05:30:00.000Z');
    expect(found.later).toBe(found.utcInstant + HOUR);
  });

  it('gives a skipped date no length', () => {
    // Samoa crossed the date line: 30 December 2011 never happened there.
    const { start, end } = since2010.dayBounds('Pacific/Apia', { year: 2011, month: 12, day: 30 });
    expect(end - start).toBe(0);
  });
});

describe('hours of a city', () => {
  const nineToFive = { start: 9, end: 17 };
  const hoursIn = (zoneId: string, home: string, year: number, month: number, day: number) => {
    const { start, end } = zones.dayBounds(home, { year, month, day });
    return localHours(zones, zoneId, { from: start, until: end }, nineToFive);
  };

  it('start when that city strikes, half a step aside in India', () => {
    const [first, second] = hoursIn('Asia/Kolkata', 'America/Sao_Paulo', 2026, 12, 30);
    // Midnight in São Paulo is 08:30 in India.
    expect(first).toMatchObject({ hour: 8, band: 'edge' });
    expect(iso(first?.from ?? 0)).toBe('2026-12-30T02:30:00.000Z');
    expect(second).toMatchObject({ hour: 9, band: 'work' });
  });

  it('leave out the hour that a clock change skips', () => {
    const hours = hoursIn('America/New_York', 'America/New_York', 2026, 3, 8);
    expect(hours.map(({ hour }) => hour).slice(0, 4)).toEqual([0, 1, 3, 4]);
    expect(hours).toHaveLength(23);
  });

  it('repeat the hour that a clock change repeats', () => {
    const hours = hoursIn('America/New_York', 'America/New_York', 2026, 11, 1);
    expect(hours.map(({ hour }) => hour).slice(0, 4)).toEqual([0, 1, 1, 2]);
    expect(hours).toHaveLength(25);
  });

  it('survive a change of half an hour', () => {
    // Lord Howe goes from 02:00 to 02:30 on 4 October 2026.
    const hours = hoursIn('Australia/Lord_Howe', 'Australia/Lord_Howe', 2026, 10, 4);
    const two = hours.find(({ hour }) => hour === 2);
    expect((two?.until ?? 0) - (two?.from ?? 0)).toBe(30 * MINUTE);
    expect(hours.map(({ hour }) => hour)).toEqual([...Array(24).keys()]);
  });

  it('mark where the local date turns', () => {
    const turns = hoursIn('Asia/Tokyo', 'America/Sao_Paulo', 2026, 12, 30).filter(
      ({ startsDay }) => startsDay,
    );
    expect(turns.map(({ from, hour }) => [iso(from), hour])).toEqual([
      ['2026-12-30T15:00:00.000Z', 0],
    ]);
  });

  it('cover the whole day without a hole, whatever the pair of cities', () => {
    for (const zoneId of ['Asia/Kathmandu', 'Pacific/Chatham', 'Australia/Lord_Howe', 'UTC']) {
      const hours = hoursIn(zoneId, 'Europe/London', 2026, 3, 29);
      hours.slice(1).forEach((hour, i) => {
        expect(hour.from).toBe(hours[i]?.until);
      });
    }
  });
});
