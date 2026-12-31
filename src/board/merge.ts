import { allCities, type Board, type SavedCity, tidyBoard } from './board';

export const sameBoard = (a: Board, b: Board): boolean => JSON.stringify(a) === JSON.stringify(b);

const keysOf = (cities: SavedCity[]) => cities.map(({ key }) => key);

/**
 * Joins two boards that grew apart. `base` is the last one both sides had, and what
 * was done here since then (added, removed, moved, renamed, new home) is done again
 * on top of `theirs`. Both sides reach the same cities whoever arrives first.
 */
export function mergeBoards(base: Board, mine: Board, theirs: Board): Board {
  if (sameBoard(base, mine)) return theirs;
  if (sameBoard(base, theirs)) return mine;
  const before = new Set(keysOf(allCities(base)));
  const kept = new Set(keysOf(allCities(mine)));
  const removed = (key: string) => before.has(key) && !kept.has(key);

  const all = new Map(allCities(theirs).map((city) => [city.key, city]));
  for (const city of allCities(mine)) {
    const old = allCities(base).find(({ key }) => key === city.key);
    // Added on both sides, and only there somebody gave it a name.
    if (!old && !city.nickname && all.has(city.key)) continue;
    if (!old || JSON.stringify(old) !== JSON.stringify(city)) all.set(city.key, city);
  }

  const homeKey = base.home.key === mine.home.key ? theirs.home.key : mine.home.key;
  // Someone may have removed here the city that became home there. It stays: a home
  // that vanishes would change every hour on the screen.
  const home = all.get(homeKey) ?? mine.home;
  const order = mergeOrder(base, mine, theirs).filter((key) => key !== homeKey && !removed(key));
  return tidyBoard(
    home,
    order.map((key) => all.get(key)).filter((city) => city !== undefined),
  );
}

/** Their order, with mine wherever I moved something, and my new cities in place. */
function mergeOrder(base: Board, mine: Board, theirs: Board): string[] {
  const before = keysOf(allCities(base));
  const here = keysOf(allCities(mine));
  const there = keysOf(allCities(theirs));
  const shared = new Set(here.filter((key) => there.includes(key)));
  const inOrder = (keys: string[]) => keys.filter((key) => shared.has(key) && before.includes(key));
  const moved = inOrder(here).join() !== inOrder(before).join();

  const mineShared = here.filter((key) => shared.has(key));
  const result = moved
    ? there.map((key) => (shared.has(key) ? (mineShared.shift() ?? key) : key))
    : [...there];
  here.forEach((key, i) => {
    if (result.includes(key) || before.includes(key)) return;
    const previous = here.slice(0, i).findLast((other) => result.includes(other));
    result.splice(previous ? result.indexOf(previous) + 1 : 0, 0, key);
  });
  return result;
}

/** Cities of `mine` that `theirs` lacks: what signing in would otherwise drop. */
export function citiesOnlyIn(mine: Board, theirs: Board): SavedCity[] {
  const there = new Set(keysOf(allCities(theirs)));
  return allCities(mine).filter(({ key }) => !there.has(key));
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
