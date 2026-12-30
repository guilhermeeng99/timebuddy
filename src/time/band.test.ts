import { expect, it } from 'vitest';
import { areWorkingHoursValid, hourBand } from './band';
import cases from './fixtures/flutter-cases.json';

const names = { good: 'work', fair: 'edge', poor: 'off', night: 'night' };

it.each(cases.hourBand)('classifies $start to $end as the Flutter app did', (item) => {
  const bands = item.bands.map((_, hour) => hourBand(hour, item));
  expect(bands).toEqual(item.bands.map((band) => names[band as keyof typeof names]));
});

it('keeps a night shift awake at 23:00', () => {
  expect(hourBand(23, { start: 22, end: 6 })).toBe('work');
});

it.each([
  [{ start: 9, end: 17 }, true],
  [{ start: 22, end: 6 }, true],
  [{ start: 0, end: 24 }, false], // longer than 16 hours
  [{ start: 9, end: 25 }, false],
  [{ start: 9.5, end: 17 }, false],
  [{ start: Number.NaN, end: 17 }, false],
])('says whether %o can be a workday', (hours, valid) => {
  expect(areWorkingHoursValid(hours)).toBe(valid);
});
