import { createStore } from 'zustand/vanilla';
import { FLUTTER_KEYS, KEYS, type KeyValueStore, readJson, writeJson } from '../storage/storage';
import { type Board, firstBoard, readBoard } from './board';
import { importBoard, readFlutterKey } from './flutter';
import { sameBoard } from './merge';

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
  const store = createStore<BoardState>(() => load());

  function load(): BoardState {
    const saved = readBoard(readJson(storage, KEYS.board));
    if (saved) return { board: saved, untouched: false, unsaved: false };
    const imported = importBoard(readFlutterKey(storage, FLUTTER_KEYS.board));
    if (imported) {
      const unsaved = !save(imported);
      return { board: imported, untouched: false, unsaved };
    }
    return { board: firstBoard(deviceZoneId), untouched: true, unsaved: false };
  }

  function save(board: Board): boolean {
    return writeJson(storage, KEYS.board, { version: 1, ...board });
  }

  /** Applies a change and saves it. Nothing happens when the board stays the same. */
  function change(update: (board: Board) => Board): void {
    const { board } = store.getState();
    const next = update(board);
    if (sameBoard(next, board)) return;
    store.setState({ board: next, untouched: false, unsaved: !save(next) });
  }

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    change,
    /** Another tab saved, or the person signed out: read everything again. */
    reload: () => store.setState(load(), true),
  };
}

/** Whether a `storage` event is about the board, null being a wiped storage. */
export const isBoardKey = (key: string | null): boolean => key === null || key === KEYS.board;
