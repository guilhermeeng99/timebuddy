import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { addCity, arrange, removeCity, renameCity } from '../board/board';
import { board, city, createBrowser, settle, type Tab } from './fixtures/browser';
import { ana, createCloud } from './fixtures/memory-cloud';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const FIRST = ['lisbon', 'tokyo', 'london'];
const LATER = ['paris', 'sydney', 'cairo', 'lima', 'oslo', 'dubai', 'seoul', 'miami', 'quito'];

/** The same numbers every time, so a run that fails can be repeated. */
function dice(seed: number) {
  let state = seed;
  const roll = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  return { roll, pick: <T>(list: T[]): T => list[Math.floor(roll() * list.length)] as T };
}

/**
 * Two devices with two tabs each do things at random, on a terrible connection. `places` is
 * where a line may be dropped: at 0 it becomes home.
 */
async function play(seed: number, places: number[]) {
  const { roll, pick } = dice(seed);
  const cloud = createCloud();
  cloud.put('ana', 'board-web', { version: 1, value: board('sao-paulo', ...FIRST) });
  const devices: Tab[][] = [];
  for (const browser of [createBrowser(), createBrowser()]) {
    const first = browser.openTab(cloud);
    await first.account.signIn();
    const second = browser.openTab(cloud, { user: ana });
    await second.account.start();
    devices.push([first, second]);
  }
  const fresh = [...LATER];
  const removed = new Set<string>();
  const log: string[] = [];

  const moves: ((tabs: Tab[], tab: Tab, some: string) => void | Promise<void>)[] = [
    (_tabs, tab) => {
      const code = fresh.pop();
      if (code) log.push(`add ${code}`);
      if (code) tab.board.change((b) => addCity(b, city(code), 0));
    },
    (_tabs, tab, some) => {
      removed.add(some);
      log.push(`remove ${some}`);
      tab.board.change((b) => removeCity(b, some));
    },
    (_tabs, tab, some) => {
      const place = pick(places);
      log.push(`move ${some} to ${place}`);
      tab.board.change((b) => arrange(b, some, place));
    },
    (_tabs, tab, some) => tab.board.change((b) => renameCity(b, some, `name ${log.length}`)),
    (tabs) => {
      const isLost = roll() < 0.5;
      log.push(isLost ? 'answers get lost' : 'answers arrive');
      for (const { wire } of tabs) wire.loseAnswer = isLost;
    },
    async (tabs) => {
      const isOffline = roll() < 0.5;
      log.push(isOffline ? 'offline' : 'online');
      for (const { wire } of tabs) wire.offline = isOffline;
      if (!isOffline) for (const tab of tabs) await tab.is('online');
    },
    (_tabs, tab) => tab.is('hidden'),
    () => void vi.advanceTimersByTime(3_000),
  ];

  for (let step = 0; step < 30; step++) {
    const tabs = pick(devices);
    const tab = pick(tabs);
    const { cities } = tab.board.getState().board;
    if (cities.length) await pick(moves)(tabs, tab, pick(cities).key);
    await vi.advanceTimersByTimeAsync(pick([0, 10, 500, 2_000]));
  }

  const tabs = devices.flat();
  for (const { wire } of tabs) wire.loseAnswer = false;
  for (const tab of [...tabs, ...tabs]) {
    await tab.is('online');
    await settle();
  }
  const added = ['sao-paulo', ...FIRST, ...LATER.filter((code) => !fresh.includes(code))];
  const expected = added.filter((code) => !removed.has(code)).toSorted();
  return { boards: tabs.map((tab) => tab.cities()), expected, log: `${seed}: ${log.join(', ')}` };
}

it('no city is lost or comes back, whatever two devices do', async () => {
  for (let seed = 1; seed <= 300; seed++) {
    const { boards, expected, log } = await play(seed, [1]);
    expect(boards[0]?.toSorted(), log).toEqual(expected);
    for (const other of boards) expect(other, log).toEqual(boards[0]);
  }
  // Takes a second. On a busy machine it has gone over the usual limit of five.
}, 60_000);

it('no city is lost when home changes too', async () => {
  for (let seed = 1; seed <= 300; seed++) {
    const { boards, expected, log } = await play(seed, [0, 0, 1, 2, 9]);
    // One removed here may stay, because it became home there: see mergeBoards.
    for (const code of expected) expect(boards[0], log).toContain(code);
    for (const other of boards) expect(other, log).toEqual(boards[0]);
  }
}, 60_000);
