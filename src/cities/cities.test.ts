import { describe, expect, it } from 'vitest';
import { zones } from '../time/zone-table';
import { cities, cityByCode, cityName, cityOfZone, countryName, matchSavedCity } from './catalog';
import { fold } from './fold';
import { searchCities } from './search';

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
