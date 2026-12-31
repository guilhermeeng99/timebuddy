import { describe, expect, it } from 'vitest';
import { cities } from '../cities/catalog';
import { fold } from '../cities/fold';
import { toIsoDate } from '../time/dates';
import { readRequest } from './read';

// A Wednesday.
const today = { year: 2026, month: 12, day: 30 };
const read = (text: string, monthFirst = false) => {
  const { time, date, ...rest } = readRequest(text, { monthFirst });
  const two = (value: number) => String(value).padStart(2, '0');
  const day = date?.(today);
  return {
    ...rest,
    time: time && `${two(time.hour)}:${two(time.minute)}`,
    // Null for no date at all, which is not the same as one that contradicts itself.
    date: date && (day ? toIsoDate(day) : 'contradiction'),
  };
};

describe('times', () => {
  it.each([
    ['15h in Lisbon', '15:00', 'lisbon'],
    ['15h30 Lisbon', '15:30', 'lisbon'],
    ['Lisbon at 15:30', '15:30', 'lisbon'],
    ['3pm in London', '15:00', 'london'],
    ['3:30 p.m. Tokyo', '15:30', 'tokyo'],
    ['12am new york', '00:00', 'new york'],
    ['12 pm new york', '12:00', 'new york'],
    ['8 at night in New York', '20:00', 'new york'],
    ['7h in the morning in Rio de Janeiro', '07:00', 'rio de janeiro'],
    ['3:30 in the afternoon in Paris', '15:30', 'paris'],
    ['noon in Tokyo', '12:00', 'tokyo'],
    ['midday in Tokyo', '12:00', 'tokyo'],
    ['0h in Dar es Salaam', '00:00', 'dar es salaam'],
    ['24h in Madrid', '24:00', 'madrid'],
    ['15:30h in Lisbon', '15:30', 'lisbon'],
    ['15h30min Lisbon', '15:30', 'lisbon'],
    ['15 h 30 Lisbon', '15:30', 'lisbon'],
    ['9.30am London', '09:30', 'london'],
    ['3 o’clock London', '03:00', 'london'],
    ['Rio de Janeiro 15 hours', '15:00', 'rio de janeiro'],
    ['Rio de Janeiro 3 in the afternoon', '15:00', 'rio de janeiro'],
    ['15h in Pará', '15:00', 'para'],
    ['9 Lisbon', '09:00', 'lisbon'],
    ['15', '15:00', ''],
    ['at 9 in Berlin', '09:00', 'berlin'],
    ['what time is it in Rome?', null, 'rome'],
    ['what is the time in Rome', null, 'rome'],
    ['Mexico City', null, 'mexico city'],
    ['15 : 30 Lisbon', '15:30', 'lisbon'],
    ['15: 30 Lisbon', '15:30', 'lisbon'],
    ['15 :30 Lisbon', '15:30', 'lisbon'],
    ['10h AM in Lisbon', '10:00', 'lisbon'],
    ['12 noon London', '12:00', 'london'],
    // The minutes are followed by a city, and not by the unit of another hour.
    ['15h30 Hong Kong', '15:30', 'hong kong'],
    ['9h30 Honduras', '09:30', 'honduras'],
    ['15 h 30 Helsinki', '15:30', 'helsinki'],
    ['at 15h30, Brasília time', '15:30', 'brasilia'],
    ['15h30h', '15:30', ''],
    ['15h30 hs', '15:30', ''],
  ])('reads "%s"', (text, time, place) => {
    expect(read(text)).toMatchObject({ time, place, impossible: null });
  });

  // The words are the end of the day, and digits are what they say.
  it.each([
    ['midnight in Dar es Salaam', '24:00', 'dar es salaam'],
    ['midnight', '24:00', ''],
    ['12 midnight', '24:00', ''],
    ['12:00 midnight', '24:00', ''],
    ['12 at night', '24:00', ''],
    ['12h at night in Lisbon', '24:00', 'lisbon'],
    ['12:30 at night', '24:30', ''],
    ['12:30 at night in Lisbon', '24:30', 'lisbon'],
    ['12am', '00:00', ''],
    ['00:00', '00:00', ''],
    ['12:30 in the morning', '00:30', ''],
  ])('reads the midnight of "%s"', (text, time, place) => {
    expect(read(text)).toMatchObject({ time, place, impossible: null });
  });

  it.each([
    ['0h30 at night', '00:30'],
    ['00:30 at night', '00:30'],
    ['1 at night', '01:00'],
    ['1h30 at night', '01:30'],
    ['4 at night', '04:00'],
    ['5 in the evening', '17:00'],
    ['11 at night', '23:00'],
    ['9 in the morning', '09:00'],
    ['3 in the afternoon', '15:00'],
    ['3 afternoon', '15:00'],
    ["8 o'clock at night", '20:00'],
  ])('knows the half of the day in "%s"', (text, time) => {
    expect(read(text)).toMatchObject({ time, place: '', impossible: null });
  });

  it.each([
    ['15h.', ''],
    ['at 15h…', ''],
    ['"15h in Lisbon"', 'lisbon'],
    ['15h in Lisbon.', 'lisbon'],
    ['15h in Lisbon :)', 'lisbon'],
    ['Lisbon: 15h', 'lisbon'],
    ['Lisbon:15h', 'lisbon'],
    ['London: 3pm', 'london'],
    ['15h (Lisbon)', 'lisbon'],
    ['15h (BRT)', 'brt'],
    ['15h – Lisbon', 'lisbon'],
    ['15h — Lisbon', 'lisbon'],
    ['15h - Lisbon', 'lisbon'],
    ['15h/Lisbon', 'lisbon'],
    ['Lisbon/15h', 'lisbon'],
    ['15h Washington D.C.', 'washington dc'],
    ["'15h in Lisbon'", 'lisbon'],
  ])('is not confused by the marks in "%s"', (text, place) => {
    expect(read(text)).toMatchObject({ time: '15:00', place, impossible: null });
  });

  it.each([
    ['15h Brasília time', '15:00', 'brasilia'],
    ['15h (Brasília time)', '15:00', 'brasilia'],
    ['time in Lisbon', null, 'lisbon'],
    ['current time in Tokyo', null, 'tokyo'],
    ['what time is it in Tokyo right now?', null, 'tokyo'],
    ['meeting at 15h in Lisbon', '15:00', 'lisbon'],
    ['meeting 3pm London', '15:00', 'london'],
    ['a meeting at 3pm in London', '15:00', 'london'],
  ])('finds the city in "%s"', (text, time, place) => {
    expect(read(text)).toMatchObject({ time, place, impossible: null });
  });

  it.each([
    '25h in Lisbon',
    '24:30',
    '24h30 Lisbon',
    '10:75 Lisbon',
    '13:00 on 31/2',
    '2027-02-30',
    '15am London',
    '0pm London',
    'the 32nd at 10h',
  ])('says that "%s" does not exist', (text) => {
    expect(read(text).impossible).not.toBeNull();
  });
});

describe('dates', () => {
  it.each([
    ['tomorrow 9h in Tokyo', '2026-12-31', '09:00', 'tokyo'],
    ['day after tomorrow', '2027-01-01', null, ''],
    ['the day after tomorrow at 9am', '2027-01-01', '09:00', ''],
    ['yesterday', '2026-12-29', null, ''],
    ['wednesday at 10h', '2026-12-30', '10:00', ''],
    ['tuesday 10h Lisbon', '2027-01-05', '10:00', 'lisbon'],
    ['next friday 3pm London', '2027-01-01', '15:00', 'london'],
    ['next wednesday 3pm London', '2027-01-06', '15:00', 'london'],
    ['mon 3pm', '2027-01-04', '15:00', ''],
    ['thu 15h Lisbon', '2026-12-31', '15:00', 'lisbon'],
    ['1st of March 9h Lisbon', '2027-03-01', '09:00', 'lisbon'],
    ['9:15 Dec 25 London', '2027-12-25', '09:15', 'london'],
    ['15:30 March 14 London', '2027-03-14', '15:30', 'london'],
    ['24:00 Dec 31 London', '2026-12-31', '24:00', 'london'],
    ['25/12 10h New York', '2027-12-25', '10:00', 'new york'],
    ['4/3/27', '2027-03-04', null, ''],
    ['14 March at 15h in Lisbon', '2027-03-14', '15:00', 'lisbon'],
    ['14 of March 2028', '2028-03-14', null, ''],
    ['March 14 3pm London', '2027-03-14', '15:00', 'london'],
    ['March 14 15 hours London', '2027-03-14', '15:00', 'london'],
    ['29/2', '2028-02-29', null, ''],
    ['2027-03-04 08:15', '2027-03-04', '08:15', ''],
    // "At" already says which number is the hour.
    ['at 3 March 14 in London', '2027-03-14', '03:00', 'london'],
    ['at 9 Jan 5 in Tokyo', '2027-01-05', '09:00', 'tokyo'],
    ['at 9 Mar 28', '2027-03-28', '09:00', ''],
    ['at 3 March 14th in London', '2027-03-14', '03:00', 'london'],
    ['at 9 January 8th in Tokyo', '2027-01-08', '09:00', 'tokyo'],
    ['at 9 January 8th, 2027', '2027-01-08', '09:00', ''],
    // Without a second number it is the day, however it reads.
    ['at 9 March', '2027-03-09', null, ''],
    // A colon after a day is no time yet.
    ['Dec 31: 10pm', '2026-12-31', '22:00', ''],
    ['Jan 8: 10 AM London', '2027-01-08', '10:00', 'london'],
    ['31/12: 10 AM', '2026-12-31', '10:00', ''],
    ['8 jan: 10h', '2027-01-08', '10:00', ''],
    ['the 15th', '2027-01-15', null, ''],
    ['the 3rd: 10 AM', '2027-01-03', '10:00', ''],
    ['the 15th at 3pm London', '2027-01-15', '15:00', 'london'],
    ['3pm on the 15th', '2027-01-15', '15:00', ''],
    ['the 15th of March 3pm', '2027-03-15', '15:00', ''],
    ['fri. 15h', '2027-01-01', '15:00', ''],
    ['25 dec. 15h', '2027-12-25', '15:00', ''],
    ['Dec. 25 3pm London', '2027-12-25', '15:00', 'london'],
    ['Sept 14 3pm', '2027-09-14', '15:00', ''],
    ['Weds 9am', '2026-12-30', '09:00', ''],
    ['Thur 9am', '2026-12-31', '09:00', ''],
    ['tomorrow at 15h.', '2026-12-31', '15:00', ''],
    ['this friday 3pm', '2027-01-01', '15:00', ''],
    ['8pm tonight', '2026-12-30', '20:00', ''],
    ['tonight at 8 in London', '2026-12-30', '20:00', 'london'],
    ['tonight 8h30', '2026-12-30', '20:30', ''],
    ['this afternoon 15h', '2026-12-30', '15:00', ''],
    ['this evening at 7 in London', '2026-12-30', '19:00', 'london'],
    ['tomorrow morning 9am', '2026-12-31', '09:00', ''],
    ['tomorrow evening 7pm London', '2026-12-31', '19:00', 'london'],
    ['midnight today', '2026-12-30', '24:00', ''],
    ['31/12 midnight', '2026-12-31', '24:00', ''],
    ['midnight tonight', '2026-12-30', '24:00', ''],
    // The short day is a word of its own, and not the start of the city.
    ['3pm Montreal Mon', '2027-01-04', '15:00', 'montreal'],
    ['Monterrey mon 9am', '2027-01-04', '09:00', 'monterrey'],
    ['Adelaide Mar 28 3pm', '2027-03-28', '15:00', 'adelaide'],
  ])('reads "%s"', (text, date, time, place) => {
    expect(read(text)).toMatchObject({ date, time, place, impossible: null });
  });

  // How invitations write it. The date counts, and the weekday beside it is no city.
  it.each([
    ['friday, 8 january, 15h', '2027-01-08', ''],
    ['Friday, January 8 at 3pm London', '2027-01-08', 'london'],
    ['friday 8/1 at 15h in Lisbon', '2027-01-08', 'lisbon'],
    ['Fri., 8 Jan. 15h', '2027-01-08', ''],
    ['Fri, 8 Jan 2027 15:00 GMT', '2027-01-08', 'gmt'],
    ['Thursday, January 7, 2027 3:00 PM', '2027-01-07', ''],
    ['friday the 8th 15h', '2027-01-08', ''],
    ['tomorrow the 31st at 15h', '2026-12-31', ''],
    ['tomorrow, thursday, 15h', '2026-12-31', ''],
    ['thursday tomorrow 15h', '2026-12-31', ''],
    ['25/12 15h Santo Domingo', '2027-12-25', 'santo domingo'],
  ])('reads "%s" with its weekday', (text, date, place) => {
    expect(read(text)).toMatchObject({ date, time: '15:00', place, impossible: null });
  });

  it.each([
    ['tomorrow (31/12) at 15h', '2026-12-31'],
    ['today, 30 December, 15h', '2026-12-30'],
    ['next friday, 8/1, 15h', '2027-01-08'],
    ['Fri, 8 Jan 2027 15h', '2027-01-08'],
  ])('reads "%s", which says the same day twice', (text, date) => {
    expect(read(text)).toMatchObject({ date, time: '15:00', place: '', impossible: null });
  });

  it.each([
    'friday the 13th',
    'friday the 7th 15h',
    'tomorrow the 5th 15h',
    'today friday 15h',
    'tomorrow 9/10 15h',
    'Thu, 8 Jan 2027 15:00',
    '3 March 14th',
  ])('sees that the parts of "%s" are not the same day', (text) => {
    expect(read(text).date).toBe('contradiction');
  });

  it('lets the weekday say which number is the month', () => {
    // The usual order there makes it 1 August, a Sunday.
    expect(read('Fri 1/8 3pm ET').date).toBe('2027-01-08');
    expect(read('Tuesday, 1/5, 9am PT').date).toBe('2027-01-05');
    expect(read('Monday 1/4/2027 10am ET').date).toBe('2027-01-04');
    expect(read('friday 8/1 15h', true).date).toBe('2027-01-08');
  });

  it('puts the month first where people do, unless that makes no sense', () => {
    expect(read('4/3', true).date).toBe('2027-04-03');
    expect(read('25/12', true).date).toBe('2027-12-25');
    expect(read('12/25').date).toBe('2027-12-25');
  });
});

describe('time from now', () => {
  it.each([
    ['in 2 hours in Lisbon', 120, 'lisbon'],
    ['in 1h30', 90, ''],
    ['in 1h30min', 90, ''],
    ['in 1:30', 90, ''],
    ['in 1h30 in Tokyo', 90, 'tokyo'],
    ['in 1h 30m', 90, ''],
    ['in 2 hours 15 min', 135, ''],
    ['in 2 hours 15', 135, ''],
    ['in 1 hour and 30 minutes', 90, ''],
    ['in 1 hour 30 minutes', 90, ''],
    ['in half an hour', 30, ''],
    ['in half hour', 30, ''],
    ['in an hour', 60, ''],
    ['in an hour and a half', 90, ''],
    ['in two hours', 120, ''],
    ['2 hours from now', 120, ''],
    ['2 hours ago', -120, ''],
    ['2h ago in Tokyo', -120, 'tokyo'],
    ['1h 10 ago', -70, ''],
    ['half an hour ago', -30, ''],
    ['+2h', 120, ''],
    ['+ 2 hours in Lisbon', 120, 'lisbon'],
    ['now + 2h', 120, ''],
    ['now+1h30', 90, ''],
    ['right now + 45 min', 45, ''],
    ['-2h', -120, ''],
    ['now-2h', -120, ''],
    ['now - 2h', -120, ''],
    ['now -2h in Tokyo', -120, 'tokyo'],
    ['in 1/2 hour', 30, ''],
    ['in 1/2 an hour', 30, ''],
    ['½ hour ago', -30, ''],
  ])('counts "%s"', (text, ahead, place) => {
    expect(read(text)).toMatchObject({ ahead, time: null, date: null, place, impossible: null });
  });

  it.each([
    'in 2 days',
    'in 2 weeks',
    'in 1.5 hours',
    // An hour of today, or a shift of the zone? A sign is never dropped.
    'tomorrow + 2h',
    '15h +1',
    '-5',
  ])('leaves "%s" unread instead of guessing', (text) => {
    expect(read(text).place).toMatch(/\d/);
  });

  it.each(['- 15h Lisbon', '-15h Lisbon'])('is not the dash of a list in "%s"', (text) => {
    expect(read(text)).toMatchObject({ ahead: null, time: '15:00', place: 'lisbon' });
    expect(read('- 15h')).toMatchObject({ ahead: null, time: '15:00', place: '' });
  });
});

// "Montreal", "Marrakesh" and "Jan Mayen" all begin like a word for a date.
describe('the name of a city', () => {
  const names = cities.flatMap(({ name, aliases = [] }) => [name, ...aliases]);
  it.each([
    ['%s', null, null],
    ['15h %s', '15:00', null],
    ['%s 3pm', '15:00', null],
    ['%s 15 hours', '15:00', null],
    ['9:30 %s', '09:30', null],
    ['tomorrow 15h %s', '15:00', '2026-12-31'],
    ['8/1 15h %s', '15:00', '2027-01-08'],
  ])('is never taken for a date in "%s"', (form, time, date) => {
    const misread = [...new Set(names)].filter((name) => {
      const asked = read(form.replace('%s', name));
      // "Time" may go: "3pm London time" and "Coordinated Universal Time" end alike.
      const isWhole = fold(asked.place) === fold(name).replace(/ time$/, '');
      return !isWhole || asked.date !== date || asked.time !== time;
    });
    expect(misread).toEqual([]);
  });
});
