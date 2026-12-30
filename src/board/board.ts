import {
  type City,
  cityByCode,
  cityName,
  cityOfZone,
  countryName,
  matchSavedCity,
} from '../cities/catalog';
import type { Language } from '../i18n/language';
import { asFields, asList, asText } from '../storage/storage';

/** One line of the board. */
export interface SavedCity {
  /** The catalog code, or `zone|label` for a city that is not in it. One per board. */
  key: string;
  /** As it came, even when the table does not know it (rule 5 of CLAUDE.md). */
  zoneId: string;
  /** Shown only when the catalog has no such city. */
  label: string;
  country?: string;
  /** What the person calls this line, such as "Ana". */
  nickname?: string;
}

export interface Board {
  /** The first line, and the clock that the hours at the top follow. */
  home: SavedCity;
  /** The others, in the person's order. `home` is never among them. */
  cities: SavedCity[];
}

/** Without counting the home city. */
export const CITY_LIMIT = 20;
const LONGEST_NICKNAME = 40;

export const saveCity = ({ code, zoneId, name, country }: City): SavedCity => ({
  key: code,
  zoneId,
  label: name,
  ...(country ? { country } : {}),
});

/** A line for a zone that no city of the catalog stands for. */
export const saveZone = (zoneId: string, label = zoneId, country?: string): SavedCity => ({
  key: `${zoneId}|${label}`,
  zoneId,
  label,
  ...(country ? { country } : {}),
});

/** The board of somebody who has just arrived. */
export function firstBoard(deviceZoneId: string | null): Board {
  const zoneId = deviceZoneId ?? 'UTC';
  const city = cityOfZone(zoneId);
  return { home: city ? saveCity(city) : saveZone(zoneId), cities: [] };
}

/** The name on the line: the catalog's, in the person's language, or the saved one. */
export function savedName(city: SavedCity, language: Language): string {
  const known = cityByCode(city.key);
  return known ? cityName(known, language) : city.label;
}

export const savedCountry = (city: SavedCity, language: Language): string | null =>
  countryName(cityByCode(city.key)?.country ?? city.country, language);

/**
 * What tells where a line is, next to its name. The catalog answers with the country.
 * Any other line shows its zone, or a link could call New York's clock "London".
 */
export const savedPlace = (city: SavedCity, language: Language): string | null =>
  savedCountry(city, language) ?? (cityByCode(city.key) ? null : city.zoneId);

export const allCities = ({ home, cities }: Board): SavedCity[] => [home, ...cities];

export const findCity = (board: Board, key: string): SavedCity | null =>
  allCities(board).find((city) => city.key === key) ?? null;

export type AddProblem = 'already-there' | 'full';

/** Why a city cannot be added, or null when it can. */
export function whyNotAdd(board: Board, key: string): AddProblem | null {
  if (findCity(board, key)) return 'already-there';
  return board.cities.length >= CITY_LIMIT ? 'full' : null;
}

/** Puts a city at `index`, or at the end. Leaves the board alone when it cannot. */
export function addCity(board: Board, city: SavedCity, index = board.cities.length): Board {
  if (whyNotAdd(board, city.key)) return board;
  return { ...board, cities: board.cities.toSpliced(index, 0, city) };
}

export const removeCity = (board: Board, key: string): Board => ({
  ...board,
  cities: board.cities.filter((city) => city.key !== key),
});

/** Moves a city to a position among the others, 0 being right below home. */
export function moveCity(board: Board, key: string, index: number): Board {
  const city = board.cities.find((item) => item.key === key);
  if (!city) return board;
  const others = board.cities.filter((item) => item !== city);
  const target = Math.max(0, Math.min(index, others.length));
  return { ...board, cities: others.toSpliced(target, 0, city) };
}

/** The old home takes the first place of the list, so no city leaves the board. */
export function setHome(board: Board, key: string): Board {
  const home = board.cities.find((city) => city.key === key);
  if (!home) return board;
  return { home, cities: [board.home, ...board.cities.filter((city) => city !== home)] };
}

/** Puts another city in the same place, for a zone the table does not know. */
export function replaceCity(board: Board, key: string, city: SavedCity): Board {
  if (findCity(board, city.key)) return board;
  const old = findCity(board, key);
  const fresh = old?.nickname ? { ...city, nickname: old.nickname } : city;
  return changeCity(board, key, () => fresh);
}

export function renameCity(board: Board, key: string, nickname: string): Board {
  const text = nickname.trim().slice(0, LONGEST_NICKNAME).toWellFormed();
  return changeCity(board, key, ({ nickname: _old, ...city }) =>
    text ? { ...city, nickname: text } : city,
  );
}

function changeCity(board: Board, key: string, change: (city: SavedCity) => SavedCity): Board {
  const apply = (city: SavedCity) => (city.key === key ? change(city) : city);
  return { home: apply(board.home), cities: board.cities.map(apply) };
}

/** Reads one stored line, or null when there is no zone to show a clock for. */
export function readSavedCity(value: unknown): SavedCity | null {
  const fields = asFields(value);
  const zoneId = asText(fields?.zoneId);
  if (!fields || !zoneId) return null;
  const label = asText(fields.label) ?? zoneId;
  const country = asText(fields.country) ?? undefined;
  const nickname = asText(fields.nickname)?.slice(0, LONGEST_NICKNAME);
  const known =
    cityByCode(asText(fields.key) ?? '') ?? matchSavedCity(label, zoneId, country ?? '');
  const city = known ? saveCity(known) : saveZone(zoneId, label, country);
  return nickname ? { ...city, nickname } : city;
}

/**
 * Reads a stored board. A line that cannot be read costs only itself; without a home
 * the first city takes its place, and with nothing at all the answer is null.
 */
export function readBoard(value: unknown): Board | null {
  const fields = asFields(value);
  if (!fields) return null;
  const saved = asList(fields.cities).map(readSavedCity);
  const listed = saved.filter((city) => city !== null);
  const home = readSavedCity(fields.home) ?? listed[0];
  return home ? tidyBoard(home, listed) : null;
}

/** Applies the rules every board obeys: no repeated city and at most the limit. */
export function tidyBoard(home: SavedCity, cities: SavedCity[]): Board {
  const seen = new Set([home.key]);
  const unique = cities.filter(({ key }) => !seen.has(key) && seen.add(key));
  return { home, cities: unique.slice(0, CITY_LIMIT) };
}
