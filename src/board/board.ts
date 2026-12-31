import { type City, cityByCode, cityOfZone, countryName, matchSavedCity } from '../cities/catalog';
import { asFields, asList, asText } from '../storage/storage';
import { zones } from '../time/zone-table';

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

/** The name on the line: the catalog's, or the saved one. */
export const savedName = ({ key, label }: SavedCity): string => cityByCode(key)?.name ?? label;

export const savedCountry = ({ key, country }: SavedCity): string | null =>
  countryName(cityByCode(key)?.country ?? country);

/**
 * What tells where a line is, next to its name. The catalog answers with the country.
 * Any other line shows its zone, or a link could call New York's clock "London".
 */
export const savedPlace = (city: SavedCity): string | null =>
  savedCountry(city) ?? (cityByCode(city.key) ? null : city.zoneId);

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

/**
 * Moves a line to a place on the whole board, 0 being the first. The first one is home, so
 * what lands there becomes the person's own city, and what led the board goes down one.
 *
 * It returns the same board when nothing would change. That includes a line whose zone
 * nobody knows coming first: the hours at the top would be in UTC and seem to be its own.
 */
export function arrange(board: Board, key: string, place: number): Board {
  const moved = putBack(board, key, place);
  return moved.home === board.home || zones.has(moved.home.zoneId) ? moved : board;
}

/**
 * Takes back a change of home: the line that was moved returns to its place, and the old
 * home leads again, whatever else moved in the meantime.
 */
export function undoHome(board: Board, oldHome: string, moved: string, place: number): Board {
  if (!findCity(board, oldHome)) return board;
  return putBack(putBack(board, moved, place), oldHome, 0);
}

/** The same as `arrange`, also for a line whose zone nobody knows: it may have been home before. */
export function putBack(board: Board, key: string, place: number): Board {
  const lines = allCities(board);
  const line = lines.find((city) => city.key === key);
  if (!line) return board;
  const others = lines.filter((city) => city !== line);
  const target = Math.max(0, Math.min(place, others.length));
  const [home, ...cities] = others.toSpliced(target, 0, line);
  if (!home || lines.indexOf(line) === target) return board;
  return { home, cities };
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
