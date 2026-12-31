import { describe, expect, it } from 'vitest';
import { formatClock } from '../time/format';
import { zones } from '../time/zone-table';
import { HOUR } from '../time/zones';
import { buildBoard, place } from './live-board';
import { dotAt, hourAround, newDigits, quarterAt, STEP } from './pick';

const winter = Date.UTC(2026, 11, 30, 15, 37);
const boardOf = (utcInstant: number) =>
  buildBoard(zones, [place('london'), place('mumbai')], utcInstant);

describe('quarterAt', () => {
  const { day } = boardOf(winter);
  const read = (share: number, within = day) =>
    formatClock(zones.localAt('Europe/London', quarterAt(share, within)), 'h24');

  it('stops at the nearest quarter of an hour', () => {
    expect(read(0.5)).toBe('12:00');
    expect(read(0.5 + 7 / 1440)).toBe('12:00');
    expect(read(0.5 + 8 / 1440)).toBe('12:15');
  });

  it('never leaves the day', () => {
    expect(read(-0.2)).toBe('00:00');
    expect(read(1)).toBe('23:45');
    expect(read(3)).toBe('23:45');
  });

  it.each([
    ['23 hours, on the day London springs forward', Date.UTC(2027, 2, 28, 12), 23],
    ['25 hours, on the day it falls back', Date.UTC(2026, 9, 25, 12), 25],
  ])('covers a day of %s', (_name, utcInstant, hours) => {
    const { day: changed } = boardOf(utcInstant);
    expect(quarterAt(1, changed) - quarterAt(0, changed)).toBe(hours * HOUR - STEP);
    expect(read(1, changed)).toBe('23:45');
  });
});

describe('dotAt', () => {
  const { day, rows } = boardOf(winter);
  const [london, mumbai] = rows.map(({ hours }) => hours);
  if (!london || !mumbai) throw new Error('two rows were asked for');

  it('finds the hour of the city itself', () => {
    expect(dotAt(london, day, day.from + 9 * HOUR)).toBe(9);
    expect(dotAt(london, day, day.from + 10 * HOUR - STEP)).toBe(9);
  });

  it('turns half an hour later in a half-hour zone', () => {
    // 05:30 to 06:30 in Mumbai is the hour 5 and then the hour 6.
    const first = dotAt(mumbai, day, day.from);
    expect(dotAt(mumbai, day, day.from + 2 * STEP)).toBe(first + 1);
  });

  it('has none for an instant outside the day', () => {
    expect(dotAt(london, day, day.until)).toBe(-1);
  });
});

it('reads a dial with midnight at the top and noon at the foot', () => {
  expect(hourAround(0, -10)).toBe(0);
  expect(hourAround(10, 0)).toBe(6);
  expect(hourAround(0, 10)).toBe(12);
  expect(hourAround(-10, 0)).toBe(18);
});

it('tells which digits of a time are new', () => {
  const marks = (before: string, after: string) =>
    [...after].filter((_, at) => newDigits(before, after)[at]).join('');
  expect(marks('1:03', '1:04')).toBe('4');
  expect(marks('9:45', '10:45')).toBe('10');
  expect(marks('9:59', '10:00')).toBe('1000');
  expect(marks('12:15', '1:15')).toBe('1');
  expect(marks('8:00', '8:00')).toBe('');
});
