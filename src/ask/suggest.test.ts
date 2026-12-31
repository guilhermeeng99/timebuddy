import { describe, expect, it } from 'vitest';
import { type Board, firstBoard, saveCity, saveZone } from '../board/board';
import { cityByCode } from '../cities/catalog';
import { zones } from '../time/zone-table';
import type { CalendarDate } from '../time/zones';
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
  const answersOn = (own: Board, at: number, text: string, shown?: CalendarDate) => {
    const gridZone = zones.has(own.home.zoneId) ? own.home.zoneId : 'UTC';
    const day = shown ?? zones.localAt(gridZone, at);
    const asked = readRequest(text, { monthFirst: false });
    const { options } = suggest(asked, { zones, board: own, gridZone, day, now: at });
    return options.map((item) =>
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

  it('says when a date is beyond the zone table, and not when the words are at fault', () => {
    const isOutOfReach = (text: string) => {
      const asked = readRequest(text, { monthFirst: false });
      const day = zones.localAt('America/Sao_Paulo', now);
      const context = { zones, board, gridZone: 'America/Sao_Paulo', day, now };
      return suggest(asked, context).isOutOfReach;
    };
    expect(isOutOfReach('15h em Lisboa 5/1/2060')).toBe(true);
    expect(isOutOfReach('15h em Lisboa 5/1/2027')).toBe(false);
    expect(isOutOfReach('15h em Xyzzy 5/1/2060')).toBe(false);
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

  it('ends the day of the city that was named, also to the west', () => {
    const newYork = ['new-york 2026-12-31T05:00'];
    expect(answers('meia-noite em Nova York')).toEqual(newYork);
    expect(answers('hoje à meia-noite em Nova York')).toEqual(newYork);
    expect(answers('24h em Nova York')).toEqual(newYork);
    expect(answers('midnight PT')[0]).toBe('los-angeles 2026-12-31T08:00');
    expect(answers('meia-noite e meia em Nova York')).toEqual(['new-york 2026-12-31T05:30']);
    expect(answers('midnight in Tokyo')).toEqual(['tokyo 2026-12-30T15:00']);
    // 2:20 of the 31st in Auckland, and still the 30th in Tokyo, for 100 minutes more.
    const auckland = firstBoard('Pacific/Auckland');
    const soon = ['tokyo 2026-12-30T15:00'];
    expect(answersOn(auckland, now, 'midnight in Tokyo')).toEqual(soon);
    expect(answersOn(auckland, now, 'midnight tonight in Tokyo')).toEqual(soon);
    // With another day on the screen, it is the end of that one.
    const chosen = { year: 2027, month: 3, day: 27 };
    expect(answersOn(board, now, 'meia-noite em Lisboa', chosen)).toEqual([
      'lisbon 2027-03-28T00:00',
    ]);
    expect(answersOn(board, now, 'meia-noite em Nova York', chosen)).toEqual([
      'new-york 2027-03-28T04:00',
    ]);
    // More than a day apart.
    const pago = firstBoard('Pacific/Pago_Pago');
    expect(answersOn(pago, now, 'midnight kiritimati')).toEqual(['kiritimati 2026-12-31T10:00']);
    const kiritimati = firstBoard('Pacific/Kiritimati');
    expect(answersOn(kiritimati, Date.UTC(2026, 11, 30), 'midnight pago pago')).toEqual([
      'pago-pago 2026-12-30T11:00',
    ]);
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
    '15h par',
    '15h em pa',
    '15h lá',
    'min 15h',
    'in 2 days 3pm',
    '9am tonight',
    '1am tonight',
    'hoje à noite 0h',
    '10 para as 3',
    '9h às 18h',
    '15h em Lisboa e Tóquio',
    '15h 16h',
    '15h 16 horas',
    'friday the 13th',
    'amanhã dia 5 15h',
    'amanhã + 2h',
    '1/2 hora',
    'in 1 1/2 hours',
    // Not Casablanca, Dar es Salaam, San Diego, Mariehamn, Novosibirsk nor João Pessoa.
    '15h sala',
    '15h Diego',
    '15h Mari',
    '15h novo',
    '15h João',
    // Not Valletta, Milan nor Davis.
    'vale, 15h',
    '15h Mila',
    '15h Davi',
  ])('has no answer for "%s", which it does not understand', (text) => {
    expect(answers(text)).toEqual([]);
  });

  it.each([
    ['15h em lon', 'london 2026-12-30T15:00'],
    ['3pm in par', 'paris 2026-12-30T14:00'],
    ['15h no jap', 'tokyo 2026-12-30T06:00'],
    ['amanhã às 15h em lisb', 'lisbon 2026-12-31T15:00'],
    ['reunião 15h em lisb', 'lisbon 2026-12-30T15:00'],
  ])('completes the place that is being typed in "%s"', (text, first) => {
    expect(answers(text)[0]).toBe(first);
  });

  it.each(['15h em casa', '3pm at home', '15h em ponto', '3pm sharp'])(
    'takes "%s" for the home city',
    (text) => expect(answers(text)).toEqual(['sao-paulo 2026-12-30T18:00']),
  );

  it('knows a name that is almost whole', () => {
    expect(answers('15h em Lisbo')).toEqual(['lisbon 2026-12-30T15:00']);
    expect(answers('15h em nova yor')[0]).toBe('new-york 2026-12-30T20:00');
    // Without a time nothing is converted, so the list may guess earlier.
    expect(answers('casa')).toEqual(['add casablanca']);
  });

  it('does not take a greeting for Mumbai, whose airport is BOM', () => {
    expect(answers('bom dia, 15h')).toEqual(['sao-paulo 2026-12-30T18:00']);
  });

  it('takes "tomorrow" as the one here when the weekday says so', () => {
    // 22:00 on Wednesday in São Paulo, and already Thursday in Tokyo.
    const evening = Date.UTC(2026, 11, 31, 1);
    expect(answersOn(board, evening, 'amanhã, quinta, 15h em Tóquio')).toEqual([
      'tokyo 2026-12-31T06:00',
    ]);
    expect(answersOn(board, evening, 'amanhã, sexta, 15h em Tóquio')).toEqual([
      'tokyo 2027-01-01T06:00',
    ]);
  });

  it('still knows short names, whole', () => {
    expect(answers('15h SP')[0]).toBe('sao-paulo 2026-12-30T18:00');
    expect(answers('15h no Irã')[0]).toBe('tehran 2026-12-30T11:30');
    expect(answers('15h EST')).toEqual(['new-york 2026-12-30T20:00']);
  });

  it('takes a small word alone for a name still being typed', () => {
    expect(answers('de').slice(0, 2)).toEqual(['add delhi', 'add denver']);
    expect(answers('15h de')).toEqual(['sao-paulo 2026-12-30T18:00']);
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
    expect(answers('3pm CT')).toEqual(['chicago 2026-12-30T21:00']);
    expect(answers('3pm Central')).toEqual(['chicago 2026-12-30T21:00']);
    expect(answers('3pm Pacific Time')).toEqual(['los-angeles 2026-12-30T23:00']);
  });

  it('puts first the meaning that a short form has at home', () => {
    const [denver, cuiaba] = ['denver 2026-12-30T22:00', 'cuiaba 2026-12-30T19:00'];
    const [angeles, lisbon] = ['los-angeles 2026-12-30T23:00', 'lisbon 2026-12-30T15:00'];
    const from = (zoneId: string, text: string) => answersOn(firstBoard(zoneId), now, text);
    expect(from('America/Sao_Paulo', '15h MT')).toEqual([cuiaba, denver]);
    expect(from('America/New_York', '3pm MT')).toEqual([denver, cuiaba]);
    expect(from('Europe/Lisbon', '15h em PT')).toEqual([lisbon, angeles]);
    expect(from('America/New_York', '3pm PT')).toEqual([angeles, lisbon]);
    // A name typed in full keeps its order: the country before Atlanta's state.
    expect(from('America/New_York', '3pm Georgia')[0]).toBe('tbilisi 2026-12-30T11:00');
    // Neither is home, so the best known goes first.
    expect(from('Europe/London', '3pm PT')).toEqual([angeles, lisbon]);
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
    ["D'Ávila", '15h davila'],
    ['Dom Pedro', 'Dom Pedro 15h'],
    ['Segunda casa', '15h segunda casa'],
    ['Cliente 2', 'cliente 2 às 15h'],
    ['Straße', '15h strasse'],
    ['24h', '15h 24h'],
    ['🏠', '15h 🏠'],
    ['Ana 🇯🇵', '15h Ana'],
  ])('finds the line called "%s" whatever its words mean', (nickname, text) => {
    const own = { ...board, cities: [{ ...city('tokyo'), nickname }] };
    expect(answersOn(own, now, text)[0]).toBe('tokyo 2026-12-30T06:00');
    expect(answersOn(own, now, nickname)[0]).toBe('show tokyo');
  });

  it.each([
    ['João', 'hora do João'],
    ['João', 'o João'],
    ['Ana', 'horário da Ana'],
    ['Ana', 'time for Ana'],
    ['Ana', 'reunião Ana'],
    ['Diego', 'Diego time'],
    ['Boss', 'the boss'],
    ['Office', 'the office'],
  ])('finds the line called "%s" among the small words of "%s"', (nickname, text) => {
    const own = { ...board, cities: [{ ...city('tokyo'), nickname }] };
    expect(answersOn(own, now, text)[0]).toBe('show tokyo');
  });

  it.each([
    ['June', '5 June', 'sao-paulo 2027-06-05T15:00'],
    ['June', 'June 5', 'sao-paulo 2027-06-05T15:00'],
    ['June', 'June 5th', 'sao-paulo 2027-06-05T15:00'],
    ['Jan', '8 de jan', 'sao-paulo 2027-01-08T15:00'],
    ['PM', '3 pm', 'sao-paulo 2026-12-30T18:00'],
    ['PM', '3:30 pm', 'sao-paulo 2026-12-30T18:30'],
    ['PM', '12 pm', 'sao-paulo 2026-12-30T15:00'],
    ['AM', '9 am', 'sao-paulo 2026-12-30T12:00'],
  ])(
    'does not break a date or an hour for the line called "%s": "%s"',
    (nickname, text, answer) => {
      const own = { ...board, cities: [{ ...city('tokyo'), nickname }] };
      expect(answersOn(own, now, text)).toEqual([answer]);
      // With an hour of its own, the name is only a name.
      expect(answersOn(own, now, `15h ${nickname}`)[0]).toBe('tokyo 2026-12-30T06:00');
      expect(answersOn(own, now, nickname)[0]).toBe('show tokyo');
    },
  );

  it('is not confused by the number and the colon after a nickname', () => {
    const own = { ...board, cities: [{ ...city('tokyo'), nickname: 'Cliente 2' }] };
    expect(answersOn(own, now, 'Cliente 2: 15h')).toEqual(['tokyo 2026-12-30T06:00']);
  });

  it('needs the whole nickname', () => {
    const own = { ...board, cities: [{ ...city('tokyo'), nickname: 'Time Brasil' }] };
    expect(answersOn(own, now, '15h Brasil')[0]).toBe('sao-paulo 2026-12-30T18:00');
    // Maria is not Mari, and Alana is not Lana, though what is left is a small word.
    const others = ['Mari', 'Lana'].map((nickname) => ({ ...city('tokyo'), nickname }));
    expect(
      others.flatMap((line) => answersOn({ ...board, cities: [line] }, now, '15h Maria')),
    ).toEqual([]);
    expect(
      others.flatMap((line) => answersOn({ ...board, cities: [line] }, now, '15h Alana')),
    ).toEqual([]);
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
