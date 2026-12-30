import { cityOfZone } from '../cities/catalog';
import { type Preferences, readWorkingHours } from '../preferences/preferences';
import {
  asFields,
  asList,
  asText,
  type Fields,
  FLUTTER_KEYS,
  type KeyValueStore,
  oneOf,
  readJson,
} from '../storage/storage';
import { zones } from '../time/zone-table';
import { type Board, readSavedCity, type SavedCity, saveCity, saveZone, tidyBoard } from './board';

/**
 * Reads what the Flutter app saved, in the browser or in Firestore. It only reads:
 * a Flutter tab still open writes these documents whole, so anything new put there
 * could vanish. The import stays for good, because somebody may come back in a year.
 */

/** Flutter's storage plugin wraps the text once more, so it takes two readings. */
export function readFlutterKey(storage: KeyValueStore, key: string): Fields | null {
  const text = readJson(storage, key);
  if (typeof text !== 'string') return asFields(text);
  try {
    return asFields(JSON.parse(text));
  } catch {
    return null;
  }
}

/**
 * Turns a Flutter board into a new one, with the same cities in the same order. The
 * old home was only a zone, so the first saved city of that zone becomes home, and a
 * zone without a saved city gets the best known one.
 *
 * Null for a board nobody ever changed: the old app wrote an empty one by itself.
 */
export function importBoard(document: Fields | null): Board | null {
  if (!document || !hasChanged(document)) return null;
  const saved = asList(document.locations)
    .map(asFields)
    .filter((row) => row !== null)
    .sort((a, b) => position(a) - position(b))
    .map((row) => readSavedCity({ ...row, country: row.countryCode }))
    .filter((city) => city !== null);
  const homeZone = asText(document.homeZoneId);
  const home = saved.find((city) => homeZone && zones.sameZone(city.zoneId, homeZone));
  if (home) return tidyBoard(home, saved);
  if (homeZone) return tidyBoard(homeOf(homeZone), saved);
  return saved[0] ? tidyBoard(saved[0], saved) : null;
}

const hasChanged = ({ revision, locations }: Fields) =>
  revision !== 0 || asList(locations).length > 0;

const position = ({ sortIndex }: Fields) =>
  typeof sortIndex === 'number' ? sortIndex : Number.MAX_SAFE_INTEGER;

function homeOf(zoneId: string): SavedCity {
  const city = cityOfZone(zoneId);
  return city ? saveCity(city) : saveZone(zoneId);
}

/**
 * Turns Flutter preferences into new ones. The palettes are gone, and so is the day
 * the week starts on, which changed nothing.
 *
 * "Follow the system" may never have been a choice: the old app wrote it by itself on
 * the first run. So it only counts for somebody who changed some setting, which is
 * what a revision above zero says. Everybody else gets the light theme.
 */
export function importPreferences(
  document: Fields | null,
  defaults: Preferences,
): Preferences | null {
  if (!document) return null;
  const theme = oneOf(document.themeMode, ['light', 'dark', 'system'] as const);
  const touched = typeof document.revision === 'number' && document.revision > 0;
  return {
    theme: !theme || (theme === 'system' && !touched) ? defaults.theme : theme,
    language: oneOf(document.locale, ['pt-BR', 'en'] as const),
    clock: oneOf(document.hourFormat, ['h24', 'h12'] as const) ?? defaults.clock,
    workingHours: readWorkingHours(document.workingHours) ?? defaults.workingHours,
    showSeconds: document.showSeconds === true,
  };
}

/** Whether the Flutter app may have left a Google session here worth looking for. */
export const mayHaveFlutterSession = (storage: KeyValueStore): boolean =>
  storage.getItem(FLUTTER_KEYS.preferences) !== null &&
  storage.getItem(FLUTTER_KEYS.guest) === null;
