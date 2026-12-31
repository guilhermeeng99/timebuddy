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
    ['15h em Lisboa', '15:00', 'lisboa'],
    ['15h30 Lisboa', '15:30', 'lisboa'],
    ['Lisboa às 15:30', '15:30', 'lisboa'],
    ['3pm in London', '15:00', 'london'],
    ['3:30 p.m. Tokyo', '15:30', 'tokyo'],
    ['12am new york', '00:00', 'new york'],
    ['12 pm new york', '12:00', 'new york'],
    ['8 da noite em Nova York', '20:00', 'nova york'],
    ['7h da manhã no Rio de Janeiro', '07:00', 'rio de janeiro'],
    ['3 e meia da tarde em Paris', '15:30', 'paris'],
    ['meio-dia em Tóquio', '12:00', 'toquio'],
    ['0h em Dar es Salaam', '00:00', 'dar es salaam'],
    ['24h em Madri', '24:00', 'madri'],
    ['15:30h em Lisboa', '15:30', 'lisboa'],
    ['15h30min Lisboa', '15:30', 'lisboa'],
    ['15 h 30 Lisboa', '15:30', 'lisboa'],
    ['9.30am London', '09:30', 'london'],
    ['3 o’clock London', '03:00', 'london'],
    ['meio-dia e meia em Lisboa', '12:30', 'lisboa'],
    ['Rio de Janeiro 15 horas', '15:00', 'rio de janeiro'],
    ['Rio de Janeiro 3 da tarde', '15:00', 'rio de janeiro'],
    ['15h no Pará', '15:00', 'para'],
    ['9 Lisboa', '09:00', 'lisboa'],
    ['15', '15:00', ''],
    ['às 9 em Berlim', '09:00', 'berlim'],
    ['what time is it in Rome?', null, 'rome'],
    ['que horas são em Roma', null, 'roma'],
    ['Cidade do México', null, 'cidade do mexico'],
    ['15 : 30 Lisboa', '15:30', 'lisboa'],
    ['15: 30 Lisboa', '15:30', 'lisboa'],
    ['15 :30 Lisboa', '15:30', 'lisboa'],
    ['10h AM em Lisboa', '10:00', 'lisboa'],
    ['3 horas e meia', '03:30', ''],
    ['12 noon London', '12:00', 'london'],
    // The minutes are followed by a city, and not by the unit of another hour.
    ['15h30 Hong Kong', '15:30', 'hong kong'],
    ['9h30 Honduras', '09:30', 'honduras'],
    ['15 h 30 Helsinki', '15:30', 'helsinki'],
    ['às 15h30, horário de Brasília', '15:30', 'brasilia'],
    ['15h30 hora de Brasília', '15:30', 'brasilia'],
    ['15h30h', '15:30', ''],
    ['15h30 hs', '15:30', ''],
  ])('reads "%s"', (text, time, place) => {
    expect(read(text)).toMatchObject({ time, place, impossible: null });
  });

  // The words are the end of the day, and digits are what they say.
  it.each([
    ['midnight in Dar es Salaam', '24:00', 'dar es salaam'],
    ['meia-noite', '24:00', ''],
    ['12 midnight', '24:00', ''],
    ['12 da noite em Lisboa', '24:00', 'lisboa'],
    ['12h da noite', '24:00', ''],
    ['12 at night', '24:00', ''],
    ['meia-noite e meia em Lisboa', '24:30', 'lisboa'],
    ['12:30 da noite', '24:30', ''],
    ['12am', '00:00', ''],
    ['00:00', '00:00', ''],
    ['12:30 da madrugada', '00:30', ''],
  ])('reads the midnight of "%s"', (text, time, place) => {
    expect(read(text)).toMatchObject({ time, place, impossible: null });
  });

  it.each([
    ['0h30 da noite', '00:30'],
    ['00:30 da noite', '00:30'],
    ['1 da noite', '01:00'],
    ['1h30 da noite', '01:30'],
    ['4 da noite', '04:00'],
    ['5 da noite', '17:00'],
    ['11 da noite', '23:00'],
    ['9 de manhã', '09:00'],
    ['3 da tarde', '15:00'],
    ['8 à noite', '20:00'],
    ['3 in the afternoon', '15:00'],
    ['9 in the morning', '09:00'],
    ["8 o'clock at night", '20:00'],
  ])('knows the half of the day in "%s"', (text, time) => {
    expect(read(text)).toMatchObject({ time, place: '', impossible: null });
  });

  it.each([
    ['15h.', ''],
    ['às 15h…', ''],
    ['"15h em Lisboa"', 'lisboa'],
    ['15h em Lisboa.', 'lisboa'],
    ['15h em Lisboa :)', 'lisboa'],
    ['Lisboa: 15h', 'lisboa'],
    ['Lisboa:15h', 'lisboa'],
    ['London: 3pm', 'london'],
    ['15h (Lisboa)', 'lisboa'],
    ['15h (BRT)', 'brt'],
    ['15h – Lisboa', 'lisboa'],
    ['15h — Lisboa', 'lisboa'],
    ['15h - Lisboa', 'lisboa'],
    ['15h/Lisboa', 'lisboa'],
    ['Lisboa/15h', 'lisboa'],
    ['15h Washington D.C.', 'washington dc'],
    ["'15h em Lisboa'", 'lisboa'],
  ])('is not confused by the marks in "%s"', (text, place) => {
    expect(read(text)).toMatchObject({ time: '15:00', place, impossible: null });
  });

  it.each([
    ['15h horário de Brasília', '15:00', 'brasilia'],
    ['15h (horário de Brasília)', '15:00', 'brasilia'],
    ['horário em Lisboa', null, 'lisboa'],
    ['current time in Tokyo', null, 'tokyo'],
    ['what time is it in Tokyo right now?', null, 'tokyo'],
    ['reunião às 15h em Lisboa', '15:00', 'lisboa'],
    ['meeting 3pm London', '15:00', 'london'],
    ['Bom dia! 15h em Lisboa', '15:00', 'lisboa'],
  ])('finds the city in "%s"', (text, time, place) => {
    expect(read(text)).toMatchObject({ time, place, impossible: null });
  });

  it.each([
    '25h em Lisboa',
    '24:30',
    '24h30 Lisboa',
    '10:75 Lisboa',
    '13:00 e 31/2',
    '2027-02-30',
    '15am London',
    '0pm London',
    'dia 32 às 10h',
  ])('says that "%s" does not exist', (text) => {
    expect(read(text).impossible).not.toBeNull();
  });
});

describe('dates', () => {
  it.each([
    ['amanhã 9h em Tóquio', '2026-12-31', '09:00', 'toquio'],
    ['depois de amanhã', '2027-01-01', null, ''],
    ['ontem', '2026-12-29', null, ''],
    ['quarta às 10h', '2026-12-30', '10:00', ''],
    ['terça-feira 10h Lisboa', '2027-01-05', '10:00', 'lisboa'],
    ['next friday 3pm London', '2027-01-01', '15:00', 'london'],
    ['next wednesday 3pm London', '2027-01-06', '15:00', 'london'],
    ['próxima quarta 15h Lisboa', '2027-01-06', '15:00', 'lisboa'],
    ['quarta que vem 15h Lisboa', '2027-01-06', '15:00', 'lisboa'],
    ['segunda feira 10h', '2027-01-04', '10:00', ''],
    ['mon 3pm', '2027-01-04', '15:00', ''],
    ['qui 15h Lisboa', '2026-12-31', '15:00', 'lisboa'],
    ['dia 15 às 10h', '2027-01-15', '10:00', ''],
    ['1º de março 9h Lisboa', '2027-03-01', '09:00', 'lisboa'],
    ['9:15 Dec 25 London', '2027-12-25', '09:15', 'london'],
    ['15:30 March 14 London', '2027-03-14', '15:30', 'london'],
    ['24:00 Dec 31 London', '2026-12-31', '24:00', 'london'],
    ['25/12 10h Nova York', '2027-12-25', '10:00', 'nova york'],
    ['4/3/27', '2027-03-04', null, ''],
    ['14 de março às 15h em Lisboa', '2027-03-14', '15:00', 'lisboa'],
    ['14 de março de 2028', '2028-03-14', null, ''],
    ['March 14 3pm London', '2027-03-14', '15:00', 'london'],
    ['29/2', '2028-02-29', null, ''],
    ['2027-03-04 08:15', '2027-03-04', '08:15', ''],
    // "At" already says which number is the hour.
    ['at 3 March 14 in London', '2027-03-14', '03:00', 'london'],
    ['at 9 Jan 5 in Tokyo', '2027-01-05', '09:00', 'tokyo'],
    ['às 9 Mar 28', '2027-03-28', '09:00', ''],
    ['at 3 March 14th in London', '2027-03-14', '03:00', 'london'],
    ['at 9 January 8th in Tokyo', '2027-01-08', '09:00', 'tokyo'],
    ['às 9 January 8th, 2027', '2027-01-08', '09:00', ''],
    ['às 9 de março', '2027-03-09', null, ''],
    // A colon after a day is no time yet.
    ['Dec 31: 10pm', '2026-12-31', '22:00', ''],
    ['Jan 8: 10 AM London', '2027-01-08', '10:00', 'london'],
    ['dia 3: 10 AM', '2027-01-03', '10:00', ''],
    ['31/12: 10 AM', '2026-12-31', '10:00', ''],
    ['8 jan: 10h', '2027-01-08', '10:00', ''],
    ['the 15th', '2027-01-15', null, ''],
    ['the 15th at 3pm London', '2027-01-15', '15:00', 'london'],
    ['3pm on the 15th', '2027-01-15', '15:00', ''],
    ['the 15th of March 3pm', '2027-03-15', '15:00', ''],
    ['sex. 15h', '2027-01-01', '15:00', ''],
    ['25 dez. 15h', '2027-12-25', '15:00', ''],
    ['Dec. 25 3pm London', '2027-12-25', '15:00', 'london'],
    ['Sept 14 3pm', '2027-09-14', '15:00', ''],
    ['Weds 9am', '2026-12-30', '09:00', ''],
    ['Thur 9am', '2026-12-31', '09:00', ''],
    ['amanhã às 15h.', '2026-12-31', '15:00', ''],
    ['this friday 3pm', '2027-01-01', '15:00', ''],
    ['nesta sexta às 15h', '2027-01-01', '15:00', ''],
    ['6ª feira 15h', '2027-01-01', '15:00', ''],
    ['2a-feira 10h', '2027-01-04', '10:00', ''],
    ['8pm tonight', '2026-12-30', '20:00', ''],
    ['tonight at 8 in London', '2026-12-30', '20:00', 'london'],
    ['hoje à noite 8h30', '2026-12-30', '20:30', ''],
    ['esta tarde 15h', '2026-12-30', '15:00', ''],
    ['tomorrow morning 9am', '2026-12-31', '09:00', ''],
    ['tomorrow evening 7pm London', '2026-12-31', '19:00', 'london'],
    ['meia-noite de hoje', '2026-12-30', '24:00', ''],
    ['31/12 meia-noite', '2026-12-31', '24:00', ''],
    ['midnight tonight', '2026-12-30', '24:00', ''],
    // The short day is a word of its own, and not the start of the city.
    ['3pm Montreal Mon', '2027-01-04', '15:00', 'montreal'],
    ['Monterrey mon 9am', '2027-01-04', '09:00', 'monterrey'],
    ['15h Quito qui', '2026-12-31', '15:00', 'quito'],
    // It ends in "de", as "Rio de" does before a month that is no date.
    ['Adelaide Mar 28 3pm', '2027-03-28', '15:00', 'adelaide'],
  ])('reads "%s"', (text, date, time, place) => {
    expect(read(text)).toMatchObject({ date, time, place, impossible: null });
  });

  // How invitations write it. The date counts, and the weekday beside it is no city.
  it.each([
    ['sexta, 8 de janeiro, 15h', '2027-01-08', ''],
    ['Friday, January 8 at 3pm London', '2027-01-08', 'london'],
    ['sexta 8/1 às 15h em Lisboa', '2027-01-08', 'lisboa'],
    ['Sex., 8 jan. 15h', '2027-01-08', ''],
    ['Fri, 8 Jan 2027 15:00 GMT', '2027-01-08', 'gmt'],
    ['Thursday, January 7, 2027 3:00 PM', '2027-01-07', ''],
    ['sexta dia 8 15h', '2027-01-08', ''],
    ['amanhã dia 31 às 15h', '2026-12-31', ''],
    ['amanhã, quinta, 15h', '2026-12-31', ''],
    ['quinta-feira amanhã 15h', '2026-12-31', ''],
    ['25/12 15h Santo Domingo', '2027-12-25', 'santo domingo'],
  ])('reads "%s" with its weekday', (text, date, place) => {
    expect(read(text)).toMatchObject({ date, time: '15:00', place, impossible: null });
  });

  it.each([
    ['amanhã (31/12) às 15h', '2026-12-31'],
    ['hoje, 30 de dezembro, 15h', '2026-12-30'],
    ['próxima sexta, 8/1, 15h', '2027-01-08'],
    ['Fri, 8 Jan 2027 15h', '2027-01-08'],
  ])('reads "%s", which says the same day twice', (text, date) => {
    expect(read(text)).toMatchObject({ date, time: '15:00', place: '', impossible: null });
  });

  it.each([
    'friday the 13th',
    'sexta dia 7 15h',
    'amanhã dia 5 15h',
    'hoje sexta 15h',
    'amanhã 9/10 15h',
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
    expect(read('sexta 8/1 15h', true).date).toBe('2027-01-08');
  });

  it('puts the month first where people do, unless that makes no sense', () => {
    expect(read('4/3', true).date).toBe('2027-04-03');
    expect(read('25/12', true).date).toBe('2027-12-25');
    expect(read('12/25').date).toBe('2027-12-25');
  });
});

describe('time from now', () => {
  it.each([
    ['em 2 horas em Lisboa', 120, 'lisboa'],
    ['em 1h30', 90, ''],
    ['em 1h30min', 90, ''],
    ['em 1:30', 90, ''],
    ['in 1h30 in Tokyo', 90, 'tokyo'],
    ['in 1h 30m', 90, ''],
    ['in 2 hours 15 min', 135, ''],
    ['in 2 hours 15', 135, ''],
    ['in 1 hour and 30 minutes', 90, ''],
    ['em 1 hora 30 minutos', 90, ''],
    ['em 1 hora e meia', 90, ''],
    ['daqui a uma hora e meia', 90, ''],
    ['daqui a meia hora', 30, ''],
    ['in half an hour', 30, ''],
    ['in an hour', 60, ''],
    ['in an hour and a half', 90, ''],
    ['daqui 2 horas', 120, ''],
    ['daqui a duas horas', 120, ''],
    ['2 hours from now', 120, ''],
    ['há 2 horas', -120, ''],
    ['2 hours ago', -120, ''],
    ['2h atrás em Tóquio', -120, 'toquio'],
    ['meia hora atrás', -30, ''],
    ['+2h', 120, ''],
    ['+ 2 horas em Lisboa', 120, 'lisboa'],
    ['agora + 2h', 120, ''],
    ['now+1h30', 90, ''],
    ['right now + 45 min', 45, ''],
    ['-2h', -120, ''],
    ['now-2h', -120, ''],
    ['agora - 2h', -120, ''],
    ['now -2h in Tokyo', -120, 'tokyo'],
    ['em 1/2 hora', 30, ''],
    ['in 1/2 an hour', 30, ''],
    ['há ½ hora', -30, ''],
  ])('counts "%s"', (text, ahead, place) => {
    expect(read(text)).toMatchObject({ ahead, time: null, date: null, place, impossible: null });
  });

  it('is not the month of August', () => {
    expect(read('15h 10 ago')).toMatchObject({ ahead: null, date: '2027-08-10', time: '15:00' });
  });

  it.each([
    'in 2 days',
    'em 2 semanas',
    'in 1.5 hours',
    'há 2 dias',
    // An hour of today, or a shift of the zone? A sign is never dropped.
    'amanhã + 2h',
    '15h +1',
    '-5',
  ])('leaves "%s" unread instead of guessing', (text) => {
    expect(read(text).place).toMatch(/\d/);
  });

  it.each(['- 15h Lisboa', '-15h Lisboa'])('is not the dash of a list in "%s"', (text) => {
    expect(read(text)).toMatchObject({ ahead: null, time: '15:00', place: 'lisboa' });
    expect(read('- 15h')).toMatchObject({ ahead: null, time: '15:00', place: '' });
  });
});

// "Santo Domingo", "Rio de Janeiro" and "Chiang Mai" all hide a word for a date.
describe('the name of a city', () => {
  const names = cities.flatMap(({ name, pt, aliases = [] }) => [name, pt ?? name, ...aliases]);
  it.each([
    ['%s', null, null],
    ['15h %s', '15:00', null],
    ['%s 3pm', '15:00', null],
    ['%s 15 horas', '15:00', null],
    ['9:30 %s', '09:30', null],
    ['amanhã 15h %s', '15:00', '2026-12-31'],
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
