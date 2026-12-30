import { describe, expect, it } from 'vitest';
import { type Board, firstBoard, saveCity, saveZone } from '../board/board';
import { cities, cityByCode } from '../cities/catalog';
import { fold } from '../cities/fold';
import { toIsoDate } from '../time/dates';
import { zones } from '../time/zone-table';
import { readRequest } from './read';
import { suggest } from './suggest';

// A Wednesday.
const today = { year: 2026, month: 12, day: 30 };
const read = (text: string, monthFirst = false) => {
  const { time, date, ...rest } = readRequest(text, { monthFirst });
  const two = (value: number) => String(value).padStart(2, '0');
  return {
    ...rest,
    time: time && `${two(time.hour)}:${two(time.minute)}`,
    date: date && toIsoDate(date(today)),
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
    ['midnight in Dar es Salaam', '00:00', 'dar es salaam'],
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
  ])('reads "%s"', (text, time, place) => {
    expect(read(text)).toMatchObject({ time, place, impossible: null });
  });

  it.each([
    '25h em Lisboa',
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
  ])('reads "%s"', (text, date, time, place) => {
    expect(read(text)).toMatchObject({ date, time, place, impossible: null });
  });

  it('puts the month first where people do, unless that makes no sense', () => {
    expect(read('4/3', true).date).toBe('2027-04-03');
    expect(read('25/12', true).date).toBe('2027-12-25');
    expect(read('12/25').date).toBe('2027-12-25');
  });
});

// "Santo Domingo", "Rio de Janeiro" and "Chiang Mai" all hide a word for a date.
describe('the name of a city', () => {
  const names = cities.flatMap(({ name, pt, aliases = [] }) => [name, pt ?? name, ...aliases]);
  it.each([
    ['%s', null],
    ['15h %s', '15:00'],
    ['%s 3pm', '15:00'],
    ['%s 15 horas', '15:00'],
    ['9:30 %s', '09:30'],
  ])('is never taken for a date in "%s"', (form, time) => {
    const misread = [...new Set(names)].filter((name) => {
      const asked = read(form.replace('%s', name));
      // "Time" may go: "3pm London time" and "Coordinated Universal Time" end alike.
      const isWhole = fold(asked.place) === fold(name).replace(/ time$/, '');
      return !isWhole || asked.date !== null || asked.time !== time;
    });
    expect(misread).toEqual([]);
  });
});

describe('suggestions', () => {
  const city = (code: string) => {
    const found = cityByCode(code);
    if (!found) throw new Error(code);
    return saveCity(found);
  };
  const board: Board = {
    ...firstBoard('America/Sao_Paulo'),
    cities: [{ ...city('lisbon'), nickname: 'Ana' }, city('mumbai')],
  };
  const now = Date.UTC(2026, 11, 30, 13, 20, 40);
  const answersOn = (own: Board, at: number, text: string) => {
    const gridZone = zones.has(own.home.zoneId) ? own.home.zoneId : 'UTC';
    const day = zones.localAt(gridZone, at);
    const asked = readRequest(text, { monthFirst: false });
    return suggest(asked, { zones, board: own, gridZone, day, now: at }).map((item) =>
      item.kind === 'moment'
        ? `${item.city.key} ${new Date(item.moment.utcInstant).toISOString().slice(0, 16)}`
        : item.kind === 'now'
          ? 'now'
          : `${item.kind} ${item.city.key}${item.now ? ' now' : ''}`,
    );
  };
  const answers = (text: string) => answersOn(board, now, text);

  it('converts a time to the minute, inside the day on the screen', () => {
    expect(answers('15h em Mumbai')).toEqual(['mumbai 2026-12-30T09:30']);
    // 3 in the morning of the 31st in Tokyo is still the 30th here.
    expect(answers('3h em Tóquio')).toEqual(['tokyo 2026-12-30T18:00']);
    expect(answers('10h')).toEqual(['sao-paulo 2026-12-30T13:00']);
  });

  it('takes the date as the one of the city that was named', () => {
    expect(answers('1/1 9h em Tóquio')).toEqual(['tokyo 2027-01-01T00:00']);
  });

  it('takes "tomorrow" as the one of the city that was named', () => {
    // 22:00 on the 30th in São Paulo, and already the 31st in Tokyo.
    const evening = Date.UTC(2026, 11, 31, 1);
    expect(answersOn(board, evening, 'tomorrow 9am in Tokyo')).toEqual(['tokyo 2027-01-01T00:00']);
    // 10:00 on the 30th in Auckland, and still the 29th in Los Angeles.
    const auckland = firstBoard('Pacific/Auckland');
    const morning = Date.UTC(2026, 11, 29, 21);
    const soon = ['los-angeles 2026-12-29T23:00'];
    expect(answersOn(auckland, morning, 'today 3pm in Los Angeles')).toEqual(soon);
    expect(answersOn(auckland, morning, '3pm in Los Angeles')).toEqual(soon);
  });

  it('takes 24h as the end of the day', () => {
    expect(answers('24h de 31/12 em Lisboa')).toEqual(['lisbon 2027-01-01T00:00']);
    expect(answers('24h')).toEqual(['sao-paulo 2026-12-31T03:00']);
    expect(answers('0h')).toEqual(['sao-paulo 2026-12-30T03:00']);
  });

  it('counts from now when asked to', () => {
    expect(answers('em 2 horas em Lisboa')).toEqual(['lisbon 2026-12-30T15:20']);
    expect(answers('in 45 minutes')).toEqual(['sao-paulo 2026-12-30T14:05']);
  });

  it('reaches a city 25 hours away', () => {
    const pago = firstBoard('Pacific/Pago_Pago');
    // 23:30 on the 30th there: only the 1st in Kiritimati has a 00:30 inside that day.
    const night = Date.UTC(2026, 11, 31, 10, 30);
    expect(answersOn(pago, night, '0:30 kiritimati')).toEqual(['kiritimati 2026-12-31T10:30']);
  });

  it('converts for a known city even when home is not', () => {
    const lost = { home: saveZone('Mars/Olympus'), cities: [city('lisbon')] };
    expect(answersOn(lost, now, '15h em Lisboa')).toEqual(['lisbon 2026-12-30T15:00']);
    expect(answersOn(lost, now, '15h')).toEqual([]);
  });

  it('knows the abbreviations of the zones people name', () => {
    expect(answers('3pm EST')[0]).toBe('new-york 2026-12-30T20:00');
    expect(answers('3pm IST')[0]).toBe('delhi 2026-12-30T09:30');
  });

  it('offers a new city, and points at one already there', () => {
    expect(answers('londres')).toEqual(['add london']);
    expect(answers('lisboa')).toEqual(['show lisbon']);
  });

  it('knows people by their nickname', () => {
    expect(answers('9h ana')[0]).toBe('lisbon 2026-12-30T09:00');
    const withJoao = { ...board, cities: [{ ...city('tokyo'), nickname: 'João' }] };
    expect(answersOn(withJoao, now, '15h João')[0]).toBe('tokyo 2026-12-30T06:00');
  });

  it('goes back to now, and has no answer for nonsense', () => {
    expect(answers('agora')).toEqual(['now']);
    expect(answers('que horas são em Lisboa agora?')).toEqual(['show lisbon now']);
    expect(answers('25h em Lisboa')).toEqual([]);
    expect(answers('1/1/2200')).toEqual([]);
    expect(answers('xyzzy')).toEqual([]);
  });
});
