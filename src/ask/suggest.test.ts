import { describe, expect, it } from 'vitest';
import { type Board, firstBoard, saveCity, saveZone } from '../board/board';
import { cityByCode } from '../cities/catalog';
import { zones } from '../time/zone-table';
import { readRequest } from './read';
import { suggest } from './suggest';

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

  it('takes the word midnight as the end of the day too', () => {
    // 10:20 of the 30th in São Paulo: the midnight still to come.
    const tonight = ['sao-paulo 2026-12-31T03:00'];
    expect(answers('meia-noite')).toEqual(tonight);
    expect(answers('hoje à meia-noite')).toEqual(tonight);
    expect(answers('today at midnight')).toEqual(tonight);
    expect(answers('12 da noite')).toEqual(tonight);
    expect(answers('31/12 meia-noite')).toEqual(['sao-paulo 2027-01-01T03:00']);
    expect(answers('midnight London')).toEqual(['london 2026-12-31T00:00']);
    expect(answers('meia-noite e meia')).toEqual(['sao-paulo 2026-12-31T03:30']);
    expect(answers('meia-noite e meia em Lisboa')).toEqual(['lisbon 2026-12-31T00:30']);
    expect(answers('31/12 0h')).toEqual(['sao-paulo 2026-12-31T03:00']);
    expect(answers('12am')).toEqual(['sao-paulo 2026-12-30T03:00']);
  });

  it('finds half past midnight across a clock change', () => {
    // Lisbon goes from 1:00 to 2:00 that night, an hour after midnight and a half.
    const midnight = ['lisbon 2027-03-28T00:30'];
    expect(answers('27/3 meia-noite e meia em Lisboa')).toEqual(midnight);
    // Santiago has no 00:00 to 00:59 on that day: its clocks go straight to 1:00.
    expect(answers('5/9/2026 meia-noite e meia em Santiago')).toEqual([
      'santiago 2026-09-06T04:30',
    ]);
  });

  it('counts from now when asked to', () => {
    expect(answers('em 2 horas em Lisboa')).toEqual(['lisbon 2026-12-30T15:20']);
    expect(answers('in 45 minutes')).toEqual(['sao-paulo 2026-12-30T14:05']);
    expect(answers('em 1h30')).toEqual(['sao-paulo 2026-12-30T14:50']);
    expect(answers('in 2 hours 15 min')).toEqual(['sao-paulo 2026-12-30T15:35']);
    expect(answers('há 2 horas')).toEqual(['sao-paulo 2026-12-30T11:20']);
  });

  // São Paulo at 15:00 of that day, and not the island, Belém, Athens, Prague...
  it.each([
    ['para amanhã 15h', '2026-12-31'],
    ['até sexta 15h', '2027-01-01'],
    ['pra sexta 15h', '2027-01-01'],
    ['esta sexta 15h', '2027-01-01'],
    ['for tomorrow 3pm', '2026-12-31'],
    ['by friday 3pm', '2027-01-01'],
    ['15h para', '2026-12-30'],
  ])('sees no city in the small words of "%s"', (text, date) => {
    expect(answers(text)).toEqual([`sao-paulo ${date}T18:00`]);
  });

  it.each([
    '15 min',
    '15 mins',
    '15h/16h',
    '15h em par',
    '15h lá',
    'min 15h',
    'in 2 days 3pm',
    '9am tonight',
    '1am tonight',
    'hoje à noite 0h',
    '10 para as 3',
    '9h às 18h',
    '15h em Lisboa e Tóquio',
  ])('has no answer for "%s", which it does not understand', (text) => {
    expect(answers(text)).toEqual([]);
  });

  it('still knows short names, whole', () => {
    expect(answers('15h SP')[0]).toBe('sao-paulo 2026-12-30T18:00');
    expect(answers('15h no Irã')[0]).toBe('tehran 2026-12-30T11:30');
    expect(answers('15h EST')).toEqual(['new-york 2026-12-30T20:00']);
  });

  it('knows Pará from "para"', () => {
    const belem = 'belem 2026-12-30T18:00';
    expect(answers('15h Pará')[0]).toBe(belem);
    expect(answers('15h no Para')[0]).toBe(belem);
    expect(answers('pará 15h')[0]).toBe(belem);
    // Alone it may still become Paramaribo.
    expect(answers('para').slice(0, 2)).toEqual(['add belem', 'add paramaribo']);
  });

  it('puts the meeting before the island of the same name', () => {
    const both = ['sao-paulo 2026-12-31T18:00', 'reunion 2026-12-31T11:00'];
    expect(answers('reunião amanhã 15h')).toEqual(both);
    expect(answers('Reunião: amanhã 15h')).toEqual(both);
    expect(answers('amanhã 15h na Reunião')).toEqual(['reunion 2026-12-31T11:00']);
    expect(answers('reunião')).toEqual(['add reunion']);
  });

  it('converts for the country that was named', () => {
    expect(answers('15h na Índia')[0]).toBe('delhi 2026-12-30T09:30');
    expect(answers('15h na Espanha')[0]).toBe('madrid 2026-12-30T14:00');
    expect(answers('3pm in France')[0]).toBe('paris 2026-12-30T14:00');
    expect(answers('3pm in the US')[0]).toBe('new-york 2026-12-30T20:00');
    expect(answers('3pm in the US').join()).not.toContain('ushuaia');
    expect(answers('15h na Inglaterra')[0]).toBe('london 2026-12-30T15:00');
    expect(answers('3pm in Paris, France')).toEqual(['paris 2026-12-30T14:00']);
    expect(answers('3pm in Paris, Texas')).toEqual([]);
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
    expect(answers('3pm ET')).toEqual(['new-york 2026-12-30T20:00']);
    expect(answers('3pm PT')).toEqual(['los-angeles 2026-12-30T23:00']);
    expect(answers('3pm CT')).toEqual(['chicago 2026-12-30T21:00']);
    // In Brazil it is Mato Grosso.
    expect(answers('3pm MT')).toEqual(['denver 2026-12-30T22:00', 'cuiaba 2026-12-30T19:00']);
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

  it.each([
    ['Time Brasil', '15h Time Brasil'],
    ['The boss', '3pm the boss'],
    ['O chefe', '15h o chefe'],
    ['Ana, RH', '15h Ana, RH'],
    ['Ana, RH', 'ana rh 15h'],
    ['Ana (RH)', '15h em Ana (RH)'],
    ['Dom Pedro', 'Dom Pedro 15h'],
    ['Segunda casa', '15h segunda casa'],
    ['Cliente 2', 'cliente 2 às 15h'],
    ['Straße', '15h strasse'],
    ['🏠', '15h 🏠'],
    ['Ana 🇯🇵', '15h Ana'],
  ])('finds the line called "%s" whatever its words mean', (nickname, text) => {
    const own = { ...board, cities: [{ ...city('tokyo'), nickname }] };
    expect(answersOn(own, now, text)[0]).toBe('tokyo 2026-12-30T06:00');
    expect(answersOn(own, now, nickname)[0]).toBe('show tokyo');
  });

  it('needs the whole nickname', () => {
    const own = { ...board, cities: [{ ...city('tokyo'), nickname: 'Time Brasil' }] };
    expect(answersOn(own, now, '15h Brasil')[0]).toBe('sao-paulo 2026-12-30T18:00');
    // A line is offered once, under the first reading that has it.
    const dom = { ...board, home: { ...board.home, nickname: 'Dom' } };
    expect(answersOn(dom, now, 'dom 15h')).toEqual(['sao-paulo 2026-12-30T18:00']);
    const dots = { ...board, cities: [{ ...city('tokyo'), nickname: '...' }] };
    expect(answersOn(dots, now, '15h')).toEqual(['sao-paulo 2026-12-30T18:00']);
  });

  it('goes back to now, and has no answer for nonsense', () => {
    expect(answers('agora')).toEqual(['now']);
    expect(answers('que horas são em Lisboa agora?')).toEqual(['show lisbon now']);
    expect(answers('25h em Lisboa')).toEqual([]);
    expect(answers('1/1/2200')).toEqual([]);
    expect(answers('xyzzy')).toEqual([]);
  });
});
