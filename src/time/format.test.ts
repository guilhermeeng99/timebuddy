import { describe, expect, it } from 'vitest';
import {
  addDays,
  calendarDate,
  dateLimits,
  daysBetween,
  fromIsoDate,
  toIsoDate,
  weekdayOf,
} from './dates';
import cases from './fixtures/flutter-cases.json';
import {
  formatClock,
  formatDate,
  formatDay,
  formatDifference,
  formatHour,
  formatOffset,
  halfOfDay,
  readsMonthFirst,
} from './format';
import { zones } from './zone-table';

const withRealMinus = (text: string | null) => text?.replace('-', '−') ?? null;

it.each(cases.relativeOffsetLabel)('writes an offset of $min minutes', ({ min, rel, abs }) => {
  expect(formatOffset(min)).toBe(withRealMinus(abs));
  expect(formatDifference(min)).toBe(withRealMinus(rel));
});

it.each([
  [0, '00:05', '12:05 AM'],
  [9, '09:05', '9:05 AM'],
  [12, '12:05', '12:05 PM'],
  [15, '15:05', '3:05 PM'],
])('writes %i:05 in both clocks', (hour, h24, h12) => {
  expect(formatClock({ hour, minute: 5, second: 9 }, 'h24')).toBe(h24);
  expect(formatClock({ hour, minute: 5, second: 9 }, 'h12')).toBe(h12);
});

it.each([
  [0, '00', '12', 'AM'],
  [9, '09', '9', 'AM'],
  [12, '12', '12', 'PM'],
  [15, '15', '3', 'PM'],
  [23, '23', '11', 'PM'],
])('names the hour %i in both clocks', (hour, h24, h12, half) => {
  expect(formatHour(hour, 'h24')).toBe(h24);
  expect(formatHour(hour, 'h12')).toBe(h12);
  expect(halfOfDay(hour)).toBe(half);
});

it('adds the seconds when asked', () => {
  expect(formatClock({ hour: 15, minute: 5, second: 9 }, 'h24', true)).toBe('15:05:09');
  expect(formatClock({ hour: 15, minute: 5, second: 9 }, 'h12', true)).toBe('3:05:09 PM');
});

it('names the date in the order of the region', () => {
  const date = { year: 2026, month: 12, day: 30 };
  expect(formatDate(date, 'en-GB', 'long')).toBe('Wednesday 30 December');
  expect(formatDate(date, 'en-GB', 'short')).toBe('Wed 30 Dec');
  expect(formatDate(date, 'en', 'dayMonth')).toBe('Dec 30');
});

it('names the year only when it is not this one', () => {
  const today = { year: 2026, month: 12, day: 30 };
  const soon = { year: 2026, month: 12, day: 31 };
  const later = { year: 2030, month: 10, day: 27 };
  const read = (date: typeof today, locale: string) =>
    (['short', 'long', 'dayMonth'] as const).map((style) => formatDay(date, locale, today, style));
  expect(read(soon, 'en-GB')).toEqual(['Thu 31 Dec', 'Thursday 31 December', '31 Dec']);
  expect(read(later, 'en-GB')).toEqual([
    'Sun, 27 Oct 2030',
    'Sunday, 27 October 2030',
    '27 Oct 2030',
  ]);
  expect(read(later, 'en-US')).toEqual([
    'Sun, Oct 27, 2030',
    'Sunday, October 27, 2030',
    'Oct 27, 2030',
  ]);
});

describe('dates', () => {
  it('step over the end of a year and a leap day', () => {
    expect(addDays({ year: 2026, month: 12, day: 31 }, 1)).toEqual({
      year: 2027,
      month: 1,
      day: 1,
    });
    expect(addDays({ year: 2028, month: 3, day: 1 }, -1)).toEqual({
      year: 2028,
      month: 2,
      day: 29,
    });
  });

  it('go to the date field and back', () => {
    const date = { year: 2027, month: 3, day: 4 };
    expect(toIsoDate(date)).toBe('2027-03-04');
    expect(fromIsoDate('2027-03-04')).toEqual(date);
    expect(fromIsoDate('2027-02-30')).toBeNull();
    expect(fromIsoDate('yesterday')).toBeNull();
  });

  it('know the weekday and the distance', () => {
    expect(weekdayOf({ year: 2026, month: 12, day: 30 })).toBe(3);
    expect(daysBetween({ year: 2026, month: 12, day: 30 }, { year: 2027, month: 1, day: 2 })).toBe(
      3,
    );
    expect(calendarDate(2027, 2, 29)).toBeNull();
  });

  it('stay ten years around today and inside the table', () => {
    // Limits of its own: the ones of the table the app ships move on every January.
    const table = {
      ...zones,
      firstInstant: Date.UTC(2016, 0, 1),
      endInstant: Date.UTC(2047, 0, 1),
    };
    const { first, last } = dateLimits(table, { year: 2026, month: 12, day: 30 });
    expect(toIsoDate(first)).toBe('2016-12-28');
    expect(toIsoDate(last)).toBe('2036-12-28');
    const early = dateLimits(table, { year: 2026, month: 1, day: 1 });
    expect(toIsoDate(early.first)).toBe('2016-01-03');
  });
});

it('knows who writes the month first', () => {
  const locales = ['en-US', 'en-GB', 'en-AU', 'pt-BR', 'de-DE', 'sv-SE', 'ja-JP'];
  expect(locales.filter(readsMonthFirst)).toEqual(['en-US', 'ja-JP']);
});
