import { afterEach, describe, expect, it, vi } from 'vitest';
import { zones } from '../time/zone-table';
import { cities, cityByCode, cityName, cityOfZone, countryName, matchSavedCity } from './catalog';
import { fold } from './fold';
import { searchCities, searchNamed } from './search';

afterEach(() => vi.restoreAllMocks());

const codes = (query: string) => searchCities(query).map(({ code }) => code);

describe('the catalog', () => {
  it('has only zones the table knows', () => {
    expect(cities.filter(({ zoneId }) => !zones.has(zoneId))).toEqual([]);
  });

  it('is sorted by code, with no code used twice', () => {
    const list = cities.map(({ code }) => code);
    expect(list).toEqual([...new Set(list)].sort());
    expect(list.filter((code) => !/^[a-z]+(-[a-z]+)*$/.test(code))).toEqual([]);
  });

  it('names a country for every city but UTC', () => {
    const nameless = cities.filter(({ country }) => !countryName(country, 'pt-BR'));
    expect(nameless.map(({ code }) => code)).toEqual(['utc']);
  });

  it('has the capital of every Brazilian state', () => {
    const capitals =
      'aracaju belem belo-horizonte boa-vista brasilia campo-grande cuiaba curitiba ' +
      'florianopolis fortaleza goiania joao-pessoa macapa maceio manaus natal palmas ' +
      'porto-alegre porto-velho recife rio-branco rio-de-janeiro salvador sao-luis ' +
      'sao-paulo teresina vitoria';
    const found = capitals.split(' ').filter((code) => cityByCode(code)?.country === 'BR');
    expect(found).toHaveLength(27);
    expect(found.join(' ')).toBe(capitals);
    expect(cityByCode('palmas')?.zoneId).toBe('America/Araguaina');
    expect(cityByCode('macapa')?.zoneId).toBe('America/Belem');
  });

  it('keeps the zone each city has of its own', () => {
    // Equal to Berlin's today. They are still two zones that may part one day.
    expect(cityByCode('stockholm')?.zoneId).toBe('Europe/Stockholm');
    expect(cityByCode('vostok')?.zoneId).toBe('Antarctica/Vostok');
  });
});

describe('names', () => {
  it('follow the language', () => {
    const london = cityByCode('london');
    expect(london && cityName(london, 'pt-BR')).toBe('Londres');
    expect(london && cityName(london, 'en')).toBe('London');
    expect(countryName('GB', 'pt-BR')).toBe('Reino Unido');
  });

  it.each([
    ['SÃO  Paulo', 'sao paulo'],
    ['Łódź', 'lodz'],
    ['Straße', 'strasse'],
    ['İstanbul', 'istanbul'],
    ['Þingeyri', 'thingeyri'],
    ['Tromsø', 'tromso'],
    ['Đà Nẵng', 'da nang'],
    ["St. John's", 'st johns'],
    ['Myanmar (Burma)', 'myanmar burma'],
    ['Trinidad & Tobago', 'trinidad and tobago'],
    ['Porto-Novo', 'porto novo'],
  ])('compares %s as %s', (text, folded) => {
    expect(fold(text)).toBe(folded);
  });
});

describe('search', () => {
  it('finds a city in either language, with or without accents', () => {
    expect(codes('Londres')[0]).toBe('london');
    expect(codes('london')[0]).toBe('london');
    expect(codes('sao paulo')[0]).toBe('sao-paulo');
    expect(codes('toquio')[0]).toBe('tokyo');
    expect(codes('nova iorque')[0]).toBe('new-york');
  });

  it('finds San Francisco by the name Brazilians give it', () => {
    expect(codes('são francisco')[0]).toBe('san-francisco');
    expect(codes('sao francisco')[0]).toBe('san-francisco');
  });

  it('puts the best known city first', () => {
    expect(codes('san').slice(0, 2)).toEqual(['san-francisco', 'santiago']);
    expect(codes('par')[0]).toBe('paris');
  });

  it('reads an abbreviation before a mere beginning', () => {
    expect(codes('la')[0]).toBe('los-angeles');
    expect(codes('sp')[0]).toBe('sao-paulo');
  });

  it('finds by airport code, by country and by part of the name', () => {
    expect(codes('GRU')[0]).toBe('sao-paulo');
    expect(codes('portugal')).toEqual(['lisbon', 'porto', 'azores', 'madeira']);
    expect(codes('janeiro')[0]).toBe('rio-de-janeiro');
  });

  it('puts a country typed in full before a city that only begins like it', () => {
    // Before Indianapolis, Port of Spain, Fort-de-France, Lagos in Nigeria and Bissau.
    const first = (query: string) => cityByCode(codes(query)[0] ?? '')?.country;
    const asked = ['India', 'Spain', 'França', 'Níger', 'Guiné', 'Guiana', 'Geórgia'];
    expect(asked.map(first)).toEqual(['IN', 'ES', 'FR', 'NE', 'GN', 'GY', 'GE']);
    expect(codes('Georgia')).toEqual(['tbilisi', 'atlanta', 'south-georgia']);
  });

  it('finds a city of every country by its name, in both languages', () => {
    const lost = cities.filter(({ country }) =>
      (['en', 'pt-BR'] as const).some((language) => {
        const name = countryName(country, language) ?? 'UTC';
        return cityByCode(codes(name)[0] ?? '')?.country !== country;
      }),
    );
    expect(lost.map(({ code }) => code).filter((code) => code !== 'utc')).toEqual([]);
  });

  it.each([
    ['USA', 'new-york'],
    ['U.S.A.', 'new-york'],
    ['EUA', 'new-york'],
    ['UK', 'london'],
    ['England', 'london'],
    ['Inglaterra', 'london'],
    ['Escócia', 'edinburgh'],
    // Not New South Wales.
    ['Wales', 'london'],
    ['UAE', 'dubai'],
    ['Holanda', 'amsterdam'],
    ['Holland', 'amsterdam'],
    ['Turkey', 'istanbul'],
    ['Turquia', 'istanbul'],
    ['Coreia', 'seoul'],
    ['Korea', 'seoul'],
    ['Czech Republic', 'prague'],
    ['Trinidad and Tobago', 'port-of-spain'],
    ['NY', 'new-york'],
    ['Palmas', 'palmas'],
    ['Tocantins', 'palmas'],
    ['Amapá', 'macapa'],
    ['Bósnia', 'sarajevo'],
    ['Congo', 'kinshasa'],
    ['Arábia', 'riyadh'],
    ['Emirados', 'dubai'],
    ['Myanmar', 'yangon'],
    ['Minas', 'belo-horizonte'],
    ['Vegas', 'las-vegas'],
  ])('knows what people call "%s"', (query, code) => {
    expect(codes(query)[0]).toBe(code);
    // In a sentence too, where half of "Bosnia & Herzegovina" would not be enough.
    expect(searchNamed(query)[0]?.code).toBe(code);
  });

  it('finds China in Safari, which calls it "China continental"', async () => {
    vi.spyOn(Intl.DisplayNames.prototype, 'of').mockReturnValue('China continental');
    // Again from the start, because the names are read once.
    vi.resetModules();
    const safari = await import('./search');
    expect(safari.searchNamed('china')[0]?.code).toBe('beijing');
  });

  it('waits for the whole word before it means a country', () => {
    // "Irlanda do Norte" and "Wales" are of London.
    expect(codes('irl')).toEqual(['dublin']);
    expect(codes('wal')[0]).toBe('mata-utu');
  });

  it('keeps the names that begin like a short word in sight', () => {
    expect(codes('us').slice(0, 3)).toEqual(['new-york', 'ushuaia', 'ust-nera']);
    expect(codes('us')).toContain('los-angeles');
    expect(codes('la').slice(0, 2)).toEqual(['los-angeles', 'lagos']);
    // Not when only whole names count.
    expect(new Set(searchNamed('us').map(({ country }) => country))).toEqual(new Set(['US']));
    expect(searchNamed('usa')[0]?.code).toBe('new-york');
    expect(searchNamed('ush')).toEqual([]);
  });

  it('finds a city written with its own country or state', () => {
    expect(codes('Lisbon, Portugal')).toEqual(['lisbon']);
    expect(codes('São Paulo - SP')).toEqual(['sao-paulo']);
    expect(codes('New York, NY, USA')).toEqual(['new-york']);
    expect(codes('London UK')).toEqual(['london']);
    expect(codes('Portland, Oregon')).toEqual(['portland']);
    expect(codes('San Juan, Argentina')).toEqual(['san-juan-ar']);
    expect(codes('Paris, FR')).toEqual(['paris']);
  });

  it('finds a city whose state or country comes after a small word', () => {
    expect(codes('Belém do Pará')).toEqual(['belem']);
    expect(codes('Santarém no Pará')).toEqual(['santarem']);
    expect(codes('Santiago do Chile')).toEqual(['santiago']);
    expect(codes('Paris na França')).toEqual(['paris']);
    expect(codes('New York in the USA')).toEqual(['new-york']);
    expect(codes('Paris in Texas')).toEqual([]);
  });

  it('never drops a place that is not the one of that city', () => {
    const others = ['Paris, Texas', 'Lagos, Portugal', 'London, Ontario', 'Lisbon Tokyo'];
    expect(others.map(codes)).toEqual([[], [], [], []]);
  });

  it('is not slowed down by a name repeated', () => {
    // Each repeat used to double the work, and ten thousand of them ended in an error.
    expect(codes(`lisboa ${'portugal '.repeat(40)}x`)).toEqual([]);
    expect(codes('sp '.repeat(10_000))).toEqual(['sao-paulo']);
  });

  it('takes the beginning of a name in a sentence only when it is almost whole', () => {
    const named = (query: string) => searchNamed(query).map(({ code }) => code);
    expect(named('lisbo')).toEqual(['lisbon']);
    expect(named('barcel')).toEqual(['barcelona']);
    expect(named('Paris, France')).toEqual(['paris']);
    // The beginning of "Eastern", but the whole of Easter Island.
    expect(named('easter')).toEqual(['easter-island']);
    expect(
      ['casa', 'novo', 'como', 'vale', 'sala', 'diego', 'george', 'par'].flatMap(named),
    ).toEqual([]);
  });

  it('answers nothing for nothing', () => {
    expect(codes('   ')).toEqual([]);
    expect(codes('xyzzy')).toEqual([]);
  });
});

describe('from a zone to a city', () => {
  it.each([
    ['America/Sao_Paulo', 'sao-paulo'],
    ['Asia/Calcutta', 'kolkata'],
    ['Europe/Kiev', 'kyiv'],
    ['America/Buenos_Aires', 'buenos-aires'],
    ['Europe/Stockholm', 'stockholm'],
    ['Asia/Dubai', 'dubai'],
    ['Pacific/Barbados', undefined],
  ])('takes %s to %s', (zoneId, code) => {
    expect(cityOfZone(zoneId)?.code).toBe(code);
  });
});

describe('a city saved by the Flutter app', () => {
  it.each([
    ['Sao Paulo', 'America/Sao_Paulo', 'BR', 'sao-paulo'],
    ['Rio de Janeiro', 'America/Sao_Paulo', 'BR', 'rio-de-janeiro'],
    ['San Juan', 'America/Puerto_Rico', 'PR', 'san-juan-pr'],
    ['San Juan', 'America/Argentina/San_Juan', 'AR', 'san-juan-ar'],
    // Saved under the zone it shared with Berlin.
    ['Stockholm', 'Europe/Berlin', 'SE', 'stockholm'],
    // Renamed since: the old catalog called it by the island.
    ['Barbados', 'America/Barbados', 'BB', 'bridgetown'],
    // Saved with the wrong zone: the country is what still finds it.
    ['Vostok', 'Asia/Urumqi', 'AQ', 'vostok'],
    ['Atlantis', 'Atlantic/Azores', 'PT', undefined],
  ])('%s in %s is found again', (label, zoneId, country, code) => {
    expect(matchSavedCity(label, zoneId, country)?.code).toBe(code);
  });
});
