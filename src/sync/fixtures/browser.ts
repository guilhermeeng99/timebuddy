import { vi } from 'vitest';
import { allCities, type Board, type SavedCity, saveCity } from '../../board/board';
import { createBoardStore, isBoardKey } from '../../board/board-store';
import { cityByCode } from '../../cities/catalog';
import { createPreferencesStore } from '../../preferences/preferences-store';
import type { KeyValueStore } from '../../storage/storage';
import { createAccount } from '../account';
import type { Page } from '../page';
import type { RemoteUser } from '../remote';
import { openSession } from '../session';
import type { Cloud } from './memory-cloud';

export const city = (code: string): SavedCity => {
  const found = cityByCode(code);
  if (!found) throw new Error(`no city ${code}`);
  return saveCity(found);
};
export const board = (home: string, ...codes: string[]): Board => ({
  home: city(home),
  cities: codes.map(city),
});
export const keys = (value: Board | null) => value && allCities(value).map(({ key }) => key);

type Values = Record<string, string>;

/** One `localStorage`, shared by every tab opened on it, which hear each other. */
export function createBrowser(values: Values = {}) {
  const kept = new Map(Object.entries(values));
  /** Keys that the browser has no room for. */
  const refused = new Set<string>();
  const tabs: { heard: (key: string | null) => void }[] = [];
  /** Never in the middle of what the other tab is doing, as in a real browser. */
  const tell = (from: object, key: string) =>
    queueMicrotask(() => {
      for (const tab of tabs) if (tab !== from) tab.heard(key);
    });
  const storageOf = (tab: object): KeyValueStore => ({
    getItem: (key) => kept.get(key) ?? null,
    setItem(key, value) {
      if (kept.get(key) === value) return;
      if (refused.has(key)) throw new Error('no room');
      kept.set(key, value);
      tell(tab, key);
    },
    removeItem(key) {
      if (kept.delete(key)) tell(tab, key);
    },
  });
  return {
    refused,
    values: () => Object.fromEntries(kept),
    json: (key: string): unknown => JSON.parse(kept.get(key) ?? 'null'),
    openTab: (cloud: Cloud, options: TabOptions = {}) => openTab(cloud, storageOf, tabs, options),
  };
}

interface TabOptions {
  /** Who Firebase still remembers in this browser. */
  user?: RemoteUser | null;
  zoneId?: string;
  offline?: boolean;
}

/** One tab of the app, with everything the account needs, and a way to play with it. */
function openTab(
  cloud: Cloud,
  storageOf: (tab: object) => KeyValueStore,
  tabs: { heard: (key: string | null) => void }[],
  { user = null, zoneId = 'America/Sao_Paulo', offline = false }: TabOptions,
) {
  const listeners = { hidden: noListeners(), visible: noListeners(), online: noListeners() };
  const onStorage = new Set<(key: string | null) => void>();
  const tab = {
    asleep: false,
    heard: (key: string | null) => {
      if (tab.asleep) return;
      for (const listener of [...onStorage]) listener(key);
    },
  };
  tabs.push(tab);

  const storage = storageOf(tab);
  const { remote, wire } = cloud.device(user);
  wire.offline = offline;
  const page: Page = {
    isOnline: () => !wire.offline,
    on(event, listener) {
      listeners[event].add(listener);
      return () => void listeners[event].delete(listener);
    },
    onStorage(listener) {
      onStorage.add(listener);
      return () => void onStorage.delete(listener);
    },
  };
  const boardStore = createBoardStore(storage, zoneId);
  const preferences = createPreferencesStore(storage, 'pt-BR');
  // This part belongs to the screen.
  onStorage.add((key) => {
    if (isBoardKey(key)) boardStore.reload();
  });
  const loadRemote = vi.fn(async () => {
    if (wire.offline) throw new TypeError('Failed to fetch dynamically imported module');
    return { createRemote: () => remote, openSession };
  });
  const account = createAccount({ storage, board: boardStore, preferences, loadRemote, page });
  return {
    account,
    board: boardStore,
    preferences,
    loadRemote,
    wire,
    /** Freezes the tab, as the browser does with one nobody looks at. */
    sleep: () => {
      tab.asleep = true;
    },
    cities: () => keys(boardStore.getState().board),
    state: account.getState,
    async is(event: 'hidden' | 'visible' | 'online'): Promise<void> {
      if (event === 'online') wire.offline = false;
      if (event === 'visible') tab.asleep = false;
      for (const listener of [...listeners[event]]) listener();
      await vi.advanceTimersByTimeAsync(0);
    },
  };
}
export type Tab = ReturnType<typeof openTab>;

const noListeners = () => new Set<() => void>();

/** Long enough for a change to go up. */
export const settle = () => vi.advanceTimersByTimeAsync(2_000);

/** A promise that the test decides when to resolve, to hold a request on its way. */
export function createGate() {
  let open = () => {};
  const closed = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { closed, open: () => open() };
}
