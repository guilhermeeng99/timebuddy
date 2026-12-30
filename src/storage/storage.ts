/** The part of `localStorage` the app uses, so a test can hand over a plain one. */
export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & {
  /** It takes everything and forgets it when the tab closes, so people are warned. */
  isTemporary?: boolean;
};

/**
 * Every key this app writes. They start with `timebuddy.` because the address is
 * shared with other projects of the same owner, and they are removed by name: a
 * `clear()` would wipe the neighbours too.
 */
export const KEYS = {
  board: 'timebuddy.board',
  preferences: 'timebuddy.preferences',
  /** Whether somebody is signed in here, so nobody else downloads Firebase. */
  account: 'timebuddy.account',
  /** What the account and this browser last agreed on. */
  synced: 'timebuddy.synced',
  /** Cities that were only in this browser when the person signed in. */
  leftovers: 'timebuddy.leftovers',
} as const;

/** What the Flutter app left behind. Read by the import, removed on sign-out. */
export const FLUTTER_KEYS = {
  board: 'flutter.timebuddy.board.v1',
  preferences: 'flutter.timebuddy.preferences.v1',
  guest: 'flutter.timebuddy.guest.v1',
  boardDirty: 'flutter.timebuddy.dirty.board',
  preferencesDirty: 'flutter.timebuddy.dirty.preferences',
  redirect: 'flutter.timebuddy.auth.webRedirect.v1',
} as const;

const inMemory = (): KeyValueStore => {
  const values = new Map<string, string>();
  return {
    isTemporary: true,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  };
};

/** The browser's storage, or one that lasts until the tab closes when it is blocked. */
export function openStorage(): KeyValueStore {
  try {
    // Reading is the whole test. A full storage refuses to write, but the person's
    // board is still in there.
    localStorage.getItem(KEYS.board);
    return localStorage;
  } catch {
    return inMemory();
  }
}

/** The stored value, or null when there is none or it cannot be read. */
export function readJson(storage: KeyValueStore, key: string): unknown {
  try {
    return JSON.parse(storage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

/** False when the browser refused, for lack of room or by policy. */
export function writeJson(storage: KeyValueStore, key: string, value: unknown): boolean {
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** Forgets the person on this browser: the new data and the Flutter app's. */
export function forgetEverything(storage: KeyValueStore): void {
  for (const key of [...Object.values(KEYS), ...Object.values(FLUTTER_KEYS)]) {
    storage.removeItem(key);
  }
}

export type Fields = Record<string, unknown>;

/** Stored data is never cast: these say what a value is, or null. */
export const asFields = (value: unknown): Fields | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value))
    : null;

export const asText = (value: unknown): string | null =>
  // Half an emoji, from a text cut short, breaks an address and is refused by Firestore.
  typeof value === 'string' && value.trim() ? value.toWellFormed() : null;

export const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

export const oneOf = <T extends string>(value: unknown, options: readonly T[]): T | null =>
  options.find((option) => option === value) ?? null;
