import { addCity, findCity, type SavedCity } from '../board/board';
import type { BoardStore } from '../board/board-store';
import type { KeyValueStore } from '../storage/storage';
import { readLeftovers, writeLeftovers } from './records';
import { RemoteError } from './remote';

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
  // Read each time: another tab may have offered more while this one was frozen.
  const waiting = () => readLeftovers(storage);

  return {
    offer(more: SavedCity[]): void {
      const cities = waiting();
      const fresh = more.filter(({ key }) => !cities.some((city) => city.key === key));
      if (!fresh.length) return;
      const next = [...cities, ...fresh];
      // They are about to leave the board, so with no room to write them down it is
      // better to stop here than to lose them when the tab closes.
      if (!writeLeftovers(storage, next)) throw new RemoteError('no-room');
      onChange(next);
    },
    /** Takes out what is on the board by now, however it got there. */
    settle(): void {
      const cities = waiting();
      const shown = board.getState().board;
      const missing = cities.filter(({ key }) => !findCity(shown, key));
      if (missing.length === cities.length) return;
      // This runs inside the person's own change, so a browser that refuses is no reason
      // to stop: at worst the next visit offers a city that the board already has.
      writeLeftovers(storage, missing);
      onChange(missing);
    },
    /** Adds the ones that fit. The board says what it took, and `settle` hears it. */
    addAll: () =>
      board.change((shown) => waiting().reduce((sum, city) => addCity(sum, city), shown)),
    dismiss(): void {
      writeLeftovers(storage, []);
      onChange([]);
    },
    /** Reads them again, after another tab changed them or this browser was emptied. */
    reload: () => onChange(waiting()),
  };
}
