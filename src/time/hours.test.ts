import { expect, it } from 'vitest';
import { dayOf, localHours, sharedHours } from './hours';
import { zones } from './zone-table';

const HOME = 'America/Sao_Paulo';
const day = dayOf(zones, HOME, { year: 2026, month: 12, day: 30 });
const meeting = (...zoneIds: string[]) =>
  sharedHours(
    zoneIds.map((zoneId) => localHours(zones, zoneId, day, { start: 9, end: 17 })),
    day,
  );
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
