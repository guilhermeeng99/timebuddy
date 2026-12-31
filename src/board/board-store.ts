import { createStore } from 'zustand/vanilla';
import { FLUTTER_KEYS, KEYS, type KeyValueStore, readJson, writeJson } from '../storage/storage';
import { type Board, firstBoard, readBoard } from './board';
import { importBoard, readFlutterKey } from './flutter';
import { leftOut, mergeBoards, sameBoard } from './merge';

export interface BoardState {
  board: Board;
  /** Nobody has changed this board yet: it only shows where the device is. */
  untouched: boolean;
  /** The browser refused the last save, so the board lasts until the tab closes. */
  unsaved: boolean;
}

export type BoardStore = ReturnType<typeof createBoardStore>;

/**
 * The board on this browser. The first time, it brings what the Flutter app left.
 *
 * ```ts
 * store.change((board) => removeCity(board, 'lisbon'));
 * ```
 */
export function createBoardStore(storage: KeyValueStore, deviceZoneId: string | null) {
  /** The last board this tab read from the browser or managed to save there. */
  let kept: Board | null = null;
  const readStored = () => readBoard(readJson(storage, KEYS.board));
  const store = createStore<BoardState>(() => load());

  function load(): BoardState {
    const saved = readStored();
    kept = saved;
    if (saved) return { board: saved, untouched: false, unsaved: false };
    const imported = importBoard(readFlutterKey(storage, FLUTTER_KEYS.board));
    if (imported) {
      const unsaved = !save(imported);
      return { board: imported, untouched: false, unsaved };
    }
    return { board: firstBoard(deviceZoneId), untouched: true, unsaved: false };
  }

  function save(board: Board): boolean {
    const isSaved = writeJson(storage, KEYS.board, { version: 1, ...board });
    if (isSaved) kept = board;
    return isSaved;
  }

  /** Applies a change and saves it. Nothing happens when the board stays the same. */
  function change(update: (board: Board) => Board): void {
    const { board, unsaved } = store.getState();
    const next = update(board);
    if (sameBoard(next, board)) return;
    if (!unsaved) {
      store.setState({ board: next, untouched: false, unsaved: !save(next) });
      return;
    }
    // Another tab may have saved something that this one still has to join.
    store.setState({ board: next });
    reload();
  }

  /**
   * Another tab saved, or the person signed out: read everything again. What the
   * browser refused to save here is done again on top, and gets another chance.
   */
  function reload(): void {
    const { board: held, unsaved } = store.getState();
    const stored = unsaved ? readStored() : null;
    // Never saved, so nobody can have erased it.
    if (unsaved && !stored && !kept) {
      if (save(held)) store.setState({ unsaved: false });
      return;
    }
    if (!stored) {
      store.setState(load(), true);
      return;
    }
    const base = kept ?? { ...held, cities: [] };
    const joined = mergeBoards(base, held, stored);
    // Too many cities for one board. This tab goes on warning that it is not saved,
    // which is better than dropping one of them in silence.
    if (leftOut({ base, mine: held, theirs: stored, joined }).length) return;
    const isSaved = save(joined);
    if (isSaved || !sameBoard(joined, held)) {
      store.setState({ board: joined, untouched: false, unsaved: !isSaved });
    }
    kept = isSaved ? joined : stored;
  }

  /** This browser was emptied, and with it goes what it had refused to save. */
  function startOver(): void {
    store.setState(load(), true);
  }

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    /** The browser blocks its storage, so nothing here outlives the tab. */
    isTemporary: storage.isTemporary === true,
    change,
    reload,
    startOver,
  };
}

/** Whether a `storage` event is about the board, null being a wiped storage. */
export const isBoardKey = (key: string | null): boolean => key === null || key === KEYS.board;
