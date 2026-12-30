import { describe, expect, it } from 'vitest';
import { type Board, firstBoard, saveCity } from '../board/board';
import { cityByCode } from '../cities/catalog';
import { toIsoDate } from '../time/dates';
import { zones } from '../time/zone-table';
import { readRequest } from './read';
import { suggest } from './suggest';

// A Wednesday.
const today = { year: 2026, month: 12, day: 30 };
const read = (text: string, monthFirst = false) => {
  const { time, date, ...rest } = readRequest(text, { monthFirst, today });
  const two = (value: number) => String(value).padStart(2, '0');
  return {
    ...rest,
    time: time && `${two(time.hour)}:${two(time.minute)}`,
    date: date && toIsoDate(date),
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
    ['24h em Madri', '00:00', 'madri'],
    ['9 Lisboa', '09:00', 'lisboa'],
    ['15', '15:00', ''],
    ['às 9 em Berlim', '09:00', 'berlim'],
    ['what time is it in Rome?', null, 'rome'],
    ['que horas são em Roma', null, 'roma'],
    ['Cidade do México', null, 'cidade do mexico'],
  ])('reads "%s"', (text, time, place) => {
    expect(read(text)).toMatchObject({ time, place, impossible: null });
  });

  it.each(['25h em Lisboa', '10:75 Lisboa', '13:00 e 31/2', '2027-02-30'])(
    'says that "%s" does not exist',
    (text) => {
      expect(read(text).impossible).not.toBeNull();
    },
  );
});

describe('dates', () => {
  it.each([
    ['amanhã 9h em Tóquio', '2026-12-31', '09:00', 'toquio'],
    ['depois de amanhã', '2027-01-01', null, ''],
    ['ontem', '2026-12-29', null, ''],
    ['quarta às 10h', '2026-12-30', '10:00', ''],
    ['terça-feira 10h Lisboa', '2027-01-05', '10:00', 'lisboa'],
    ['next friday 3pm London', '2027-01-01', '15:00', 'london'],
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
  const answers = (text: string) =>
    suggest(readRequest(text, { monthFirst: false, today }), { zones, board, day: today }).map(
      (item) =>
        item.kind === 'moment'
          ? `${item.city.key} ${new Date(item.moment.utcInstant).toISOString().slice(0, 16)}`
          : item.kind === 'now'
            ? 'now'
            : `${item.kind} ${item.city.key}`,
    );

  it('converts a time to the minute, inside the day on the screen', () => {
    expect(answers('15h em Mumbai')).toEqual(['mumbai 2026-12-30T09:30']);
    // 3 in the morning of the 31st in Tokyo is still the 30th here.
    expect(answers('3h em Tóquio')).toEqual(['tokyo 2026-12-30T18:00']);
    expect(answers('10h')).toEqual(['sao-paulo 2026-12-30T13:00']);
  });

  it('takes the date as the one of the city that was named', () => {
    expect(answers('1/1 9h em Tóquio')).toEqual(['tokyo 2027-01-01T00:00']);
  });

  it('offers a new city, and points at one already there', () => {
    expect(answers('londres')).toEqual(['add london']);
    expect(answers('lisboa')).toEqual(['show lisbon']);
  });

  it('knows people by their nickname', () => {
    expect(answers('9h ana')[0]).toBe('lisbon 2026-12-30T09:00');
  });

  it('goes back to now, and has no answer for nonsense', () => {
    expect(answers('agora')).toEqual(['now']);
    expect(answers('25h em Lisboa')).toEqual([]);
    expect(answers('1/1/2200')).toEqual([]);
    expect(answers('xyzzy')).toEqual([]);
  });
});
