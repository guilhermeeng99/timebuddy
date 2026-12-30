import type { Language } from '../i18n/language';
import { zones } from '../time/zone-table';
import rows from './cities.json';
import { fold } from './fold';

/**
 * A city the app knows. `cities.json` is edited by hand: one line per city, sorted
 * by code. A code is used in shared links and saved boards, so it never changes and
 * is never used again for another city.
 */
export interface City {
  code: string;
  zoneId: string;
  /** Name in English. */
  name: string;
  /** Name in Portuguese, when it is not the same. */
  pt?: string;
  /** ISO 3166 code. UTC has none. */
  country?: string;
  /** How likely it is to be the one meant: 100 for a world hub, absent for the rest. */
  weight?: number;
  /** Other names people type, airport codes included. */
  aliases?: string[];
}

export const cities: readonly City[] = rows;

const byCode = new Map(cities.map((city) => [city.code, city]));

export const cityByCode = (code: string): City | null => byCode.get(code) ?? null;

export const cityName = (city: City, language: Language): string =>
  (language === 'pt-BR' && city.pt) || city.name;

const countryNames = new Map<string, Intl.DisplayNames>();

/** The country's name in the person's language, or null for a place without one. */
export function countryName(country: string | undefined, language: Language): string | null {
  if (!country) return null;
  let names = countryNames.get(language);
  if (!names) {
    names = new Intl.DisplayNames([language], { type: 'region' });
    countryNames.set(language, names);
  }
  try {
    return names.of(country) ?? country;
  } catch {
    return null;
  }
}

const heavier = (a: City, b: City) => ((b.weight ?? 0) > (a.weight ?? 0) ? b : a);

const placeOf = (zoneId: string) => fold(zoneId.split('/').at(-1)?.replaceAll('_', ' ') ?? '');

/**
 * The city to show for a device that only says `Asia/Calcutta`: the one that names
 * the zone, under its old or its current spelling, or else the best known one there.
 * Null for a zone without a city in the catalog.
 */
export function cityOfZone(zoneId: string): City | null {
  const own = cities.filter((city) => city.zoneId === zoneId);
  const inZone = own.length ? own : cities.filter((city) => zones.sameZone(city.zoneId, zoneId));
  const [first, ...rest] = inZone;
  if (!first) return null;
  const places = [placeOf(zoneId), placeOf(zones.currentName(zoneId))];
  const namesake = inZone.find((city) => places.includes(fold(city.name)));
  return namesake ?? rest.reduce(heavier, first);
}

/**
 * Finds the catalog entry of a city saved by name, as the Flutter app did. The name
 * must match, and the zone or the country as well: the old catalog gave Vostok the
 * zone of Urumqi, and the country is what still tells it apart. A name goes before
 * an alias, because "Sao Paulo" is also how people look for Campinas.
 */
export function matchSavedCity(label: string, zoneId: string, country: string): City | null {
  const wanted = fold(label);
  const called = (names: string[]) => names.some((name) => fold(name) === wanted);
  const candidates = [
    ...cities.filter((city) => called([city.name, city.pt ?? ''])),
    ...cities.filter((city) => called(city.aliases ?? [])),
  ];
  return (
    candidates.find((city) => zones.sameZone(city.zoneId, zoneId)) ??
    candidates.find((city) => city.country === country) ??
    null
  );
}
