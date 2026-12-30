import { addCity, findCity, type SavedCity } from '../board/board';
import type { BoardStore } from '../board/board-store';
import type { KeyValueStore } from '../storage/storage';
import { readLeftovers, writeLeftovers } from './records';

export type Leftovers = ReturnType<typeof createLeftovers>;

/**
 * The cities that signing in, or joining two full boards, would drop in silence. They
 * wait here, across reloads, until the person adds or dismisses them.
 */
export function createLeftovers(
  storage: KeyValueStore,
  board: BoardStore,
  onChange: (cities: SavedCity[]) => void,
) {
  let cities = readLeftovers(storage);

  function set(next: SavedCity[]): void {
    writeLeftovers(storage, next);
    cities = next;
    onChange(cities);
  }

  return {
    offer(more: SavedCity[]): void {
      const fresh = more.filter(({ key }) => !cities.some((city) => city.key === key));
      if (fresh.length) set([...cities, ...fresh]);
    },
    /** Takes out what is on the board by now, however it got there. */
    settle(): void {
      const shown = board.getState().board;
      const missing = cities.filter(({ key }) => !findCity(shown, key));
      if (missing.length < cities.length) set(missing);
    },
    /** Adds the ones that fit. The board says what it took, and `settle` hears it. */
    addAll: () => board.change((shown) => cities.reduce((sum, city) => addCity(sum, city), shown)),
    dismiss: () => set([]),
    /** Reads them again, after another tab changed them or this browser was emptied. */
    reload(): void {
      cities = readLeftovers(storage);
      onChange(cities);
    },
  };
}
