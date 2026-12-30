import { allCities, type Board, readBoard, type SavedCity } from '../board/board';
import type { BoardStore } from '../board/board-store';
import { importBoard, importPreferences } from '../board/flutter';
import { citiesOnlyIn, mergeBoards, sameBoard } from '../board/merge';
import { mergePreferences, type Preferences, readPreferences } from '../preferences/preferences';
import type { PreferencesStore } from '../preferences/preferences-store';
import {
  asFields,
  type Fields,
  KEYS,
  type KeyValueStore,
  readJson,
  writeJson,
} from '../storage/storage';
import type { NewDocument, OldDocument } from './remote';

/** One of the two things the account keeps, seen from this browser. */
export interface Side<T> {
  /** Its place in `KEYS.synced`, which is also the name of the Flutter document. */
  name: OldDocument;
  document: NewDocument;
  read(value: unknown): T | null;
  importOld(document: Fields | null): T | null;
  /**
   * What is on this browser now. `chosen` is false when nobody ever touched it, and
   * then it only shows where the device is and must never replace what somebody did.
   * `isKept` is false while the browser refuses to save it.
   */
  here(): { value: T; chosen: boolean; isKept: boolean };
  keep(value: T): void;
  /** Takes the account's value for the first time, offering what it would drop. */
  adopt(theirs: T): void;
  /**
   * Joins both, and keeps the result. `base` is the last value both had. Null when there
   * was never one: what a side lacks is then unknown to it, not something it removed.
   */
  join(base: T | null, theirs: T): void;
}

export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

interface BoardOptions {
  storage: KeyValueStore;
  board: BoardStore;
  /** Receives the cities that would otherwise vanish. */
  offer: (cities: SavedCity[]) => void;
}

export function boardSide({ storage, board, offer }: BoardOptions): Side<Board> {
  function here() {
    // Another tab may have saved since, or emptied this browser, and a frozen tab
    // never hears about it.
    const saved = readBoard(readJson(storage, KEYS.board));
    const { board: held, untouched, unsaved } = board.getState();
    const isBehind = saved ? unsaved || !sameBoard(saved, held) : !unsaved && !untouched;
    if (isBehind) board.reload();
    const state = board.getState();
    return { value: state.board, chosen: !state.untouched, isKept: !state.unsaved };
  }
  function keep(value: Board): void {
    board.change(() => value);
    if (!board.getState().untouched) return;
    // It looks like the board of somebody who has just arrived, and the store does not
    // save those: on a trip, home would follow the device. It is the account's now.
    writeJson(storage, KEYS.board, { version: 1, ...value });
    board.reload();
  }

  return {
    name: 'board',
    document: 'board-web',
    read: readBoard,
    importOld: importBoard,
    here,
    keep,
    adopt(theirs) {
      const { value, chosen } = here();
      if (chosen) offer(citiesOnlyIn(value, theirs));
      keep(theirs);
    },
    join(base, theirs) {
      const { value: mine, chosen } = here();
      if (!chosen) return keep(theirs);
      // Without a base nothing here was removed or moved, and home was not changed.
      const joined = mergeBoards(base ?? { home: mine.home, cities: [] }, mine, theirs);
      offer(leftOut({ base, mine, theirs, joined }));
      keep(joined);
    },
  };
}

interface Boards extends Record<'mine' | 'theirs' | 'joined', Board> {
  base: Board | null;
}

/**
 * Cities that nobody removed and that are not on the joined board: either they did not
 * fit, or the account never had them.
 */
export function leftOut({ base, mine, theirs, joined }: Boards): SavedCity[] {
  const removed = base ? [...citiesOnlyIn(base, mine), ...citiesOnlyIn(base, theirs)] : [];
  const lost = new Map([...allCities(theirs), ...allCities(mine)].map((city) => [city.key, city]));
  for (const { key } of [...allCities(joined), ...removed]) lost.delete(key);
  return [...lost.values()];
}

export function preferencesSide(
  storage: KeyValueStore,
  preferences: PreferencesStore,
): Side<Preferences> {
  const { defaults } = preferences;
  function here() {
    preferences.retry();
    const saved = readJson(storage, KEYS.preferences);
    const inOtherTab = saved && readPreferences(saved, defaults);
    const isBehind = inOtherTab && !same(inOtherTab, preferences.getState());
    if (isBehind && !preferences.isUnsaved()) preferences.reload();
    const value = preferences.getState();
    const chosen = saved !== null || !same(value, defaults);
    return { value, chosen, isKept: !preferences.isUnsaved() };
  }

  return {
    name: 'preferences',
    document: 'preferences-web',
    read: (value) => (asFields(value) ? readPreferences(value, defaults) : null),
    // Revision zero is what the old app wrote by itself, before anybody chose anything.
    importOld: (document) =>
      document?.revision === 0 ? null : importPreferences(document, defaults),
    here,
    keep: preferences.change,
    adopt: preferences.change,
    join: (base, theirs) => {
      const { value, chosen } = here();
      preferences.change(chosen ? mergePreferences(base ?? defaults, value, theirs) : theirs);
    },
  };
}
