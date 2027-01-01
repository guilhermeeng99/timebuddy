import { describe, expect, it } from 'vitest';
import { bestStretch, dayOf, localHours } from './hours';
import { sharedHours } from './meeting';
import { zones } from './zone-table';

const HOME = 'America/Sao_Paulo';
const day = dayOf(zones, HOME, { year: 2026, month: 12, day: 30 });
const rowsOf = (zoneIds: string[]) =>
  zoneIds.map((zoneId) => localHours(zones, zoneId, day, { start: 9, end: 17 }));
const meeting = (...zoneIds: string[]) => sharedHours(rowsOf(zoneIds), day);
const clock = (utcInstant: number) => {
  const { hour, minute } = zones.localAt(HOME, utcInstant);
  return `${hour}:${String(minute).padStart(2, '0')}`;
};
const read = ({ from, until }: { from: number; until: number }) => [clock(from), clock(until)];

it('finds the hours when everybody is reachable', () => {
  // Work plus one hour each side is 8 to 18. In Lisbon that is 5 to 15 here.
  expect(meeting(HOME, 'Europe/Lisbon').spans.map(read)).toEqual([['8:00', '15:00']]);
});

it('keeps the half hour of India', () => {
  // 8:00 to 18:00 in Lisbon is 5:00 to 15:00 here; in Kolkata it is 23:30 to 9:30.
  expect(meeting('Europe/Lisbon', 'Asia/Kolkata').spans.map(read)).toEqual([['5:00', '9:30']]);
});

it('says when most people can, when nobody can bring everyone together', () => {
  const { spans, best } = meeting(HOME, 'Europe/Lisbon', 'Asia/Tokyo');
  expect(spans).toEqual([]);
  expect(best?.count).toBe(2);
  expect(best && read(best)).toEqual(['8:00', '15:00']);
});

it('has nothing to say about an empty board', () => {
  expect(meeting()).toEqual({ spans: [], best: null });
});

describe('the stretch to propose', () => {
  const best = (zoneIds: string[], from = day.from) => {
    const found = bestStretch(rowsOf(zoneIds), { from, until: day.until });
    return found && { at: read(found), count: found.count };
  };

  it('prefers the hours when everybody is at work, and not an hour from it', () => {
    // They share 8 to 15. At 8 São Paulo has not begun, and from 14 Lisbon has finished.
    expect(best([HOME, 'Europe/Lisbon'])).toEqual({ at: ['9:00', '14:00'], count: 2 });
  });

  it('wakes nobody up when no hour works for everyone', () => {
    // From 9 to 11 in São Paulo it is 21 to 23 in Tokyo, still awake. Tokyo at work and São
    // Paulo awake is as good and comes later in the day, so the first one wins.
    expect(best([HOME, 'Asia/Tokyo'])).toEqual({ at: ['9:00', '11:00'], count: 1 });
  });

  it('looks only at what is left of the day', () => {
    const noon = zones.instantOf(HOME, { year: 2026, month: 12, day: 30 }, 12, 15).utcInstant;
    expect(best([HOME, 'Europe/Lisbon'], noon)).toEqual({ at: ['12:15', '14:00'], count: 2 });
  });

  it('does not propose a quarter of an hour while there is something longer', () => {
    // Kathmandu is 8:45 ahead of São Paulo, so its hours are cut at the quarters.
    const found = bestStretch(rowsOf([HOME, 'Asia/Kathmandu', 'Europe/Lisbon']), day);
    expect(found && found.until - found.from).toBeGreaterThanOrEqual(30 * 60_000);
  });

  it('joins two quarters of an hour into a time to meet', () => {
    // All three can talk from 8:00 to 8:30, and in the middle of it Yangon stops being at work.
    const shown = dayOf(zones, HOME, { year: 2027, month: 1, day: 13 });
    const rows = [HOME, 'Asia/Kathmandu', 'Asia/Yangon'].map((zoneId) =>
      localHours(zones, zoneId, shown, { start: 9, end: 17 }),
    );
    const found = bestStretch(rows, shown);
    expect(found && read(found)).toEqual(['8:00', '8:30']);
    expect(found).toMatchObject({ count: 3, asleep: 0 });
  });

  it('wakes nobody up for an hour that is only longer', () => {
    // Three can talk from 8:00 to 8:30 too, in two quarters, and then nobody sleeps. At 0:15
    // it is an hour in one piece, with São Paulo asleep.
    const shown = dayOf(zones, HOME, { year: 2027, month: 1, day: 13 });
    const rows = [HOME, 'Asia/Singapore', 'Asia/Yangon', 'Asia/Kathmandu'].map((zoneId) =>
      localHours(zones, zoneId, shown, { start: 9, end: 17 }),
    );
    const found = bestStretch(rows, shown);
    expect(found && read(found)).toEqual(['8:00', '8:30']);
    expect(found).toMatchObject({ count: 3, asleep: 0 });
  });

  it('has already begun in the last quarter of a working day', () => {
    // 16:45 in São Paulo. Work ends at 17:00, and both can talk until 18:00.
    const late = zones.instantOf(HOME, { year: 2026, month: 12, day: 30 }, 16, 45).utcInstant;
    expect(best([HOME, 'America/Argentina/Buenos_Aires'], late)).toEqual({
      at: ['16:45', '18:00'],
      count: 2,
    });
  });

  it('has nothing to propose to nobody, or when the day is over', () => {
    expect(bestStretch([], day)).toBeNull();
    expect(best([HOME], day.until)).toBeNull();
  });
});
