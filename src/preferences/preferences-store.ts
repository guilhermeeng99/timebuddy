import { createStore } from 'zustand/vanilla';
import { importPreferences, readFlutterKey } from '../board/flutter';
import { FLUTTER_KEYS, KEYS, type KeyValueStore, readJson, writeJson } from '../storage/storage';
import {
  defaultPreferences,
  mergePreferences,
  type Preferences,
  readPreferences,
} from './preferences';

export type PreferencesStore = ReturnType<typeof createPreferencesStore>;

/** The settings on this browser. The first time, it brings the Flutter app's. */
export function createPreferencesStore(storage: KeyValueStore, locale: string) {
  const defaults = defaultPreferences(locale);
  /** The last settings this tab read from the browser or managed to save there. */
  let kept = defaults;
  let unsaved = false;
  const store = createStore<Preferences>(() => load());

  function readStored(): Preferences | null {
    const saved = readJson(storage, KEYS.preferences);
    return saved ? readPreferences(saved, defaults) : null;
  }

  function load(): Preferences {
    const old = () =>
      importPreferences(readFlutterKey(storage, FLUTTER_KEYS.preferences), defaults);
    kept = readStored() ?? old() ?? defaults;
    return kept;
  }

  function save(next: Preferences): void {
    unsaved = !writeJson(storage, KEYS.preferences, { version: 1, ...next });
    if (!unsaved) kept = next;
  }

  return {
    defaults,
    getState: store.getState,
    subscribe: store.subscribe,
    change(changes: Partial<Preferences>): void {
      const next = { ...store.getState(), ...changes };
      store.setState(next, true);
      save(next);
    },
    /** The browser refused the last change, so it lasts until the tab closes. */
    isUnsaved: () => unsaved,
    /** Gives a refused change another chance, on top of what other tabs saved since. */
    retry(): void {
      if (!unsaved) return;
      const stored = readStored();
      const held = store.getState();
      const next = stored ? mergePreferences(kept, held, stored) : held;
      save(next);
      // Only for news: whoever listens would take it for one more change to send.
      if (JSON.stringify(next) !== JSON.stringify(held)) store.setState(next, true);
    },
    reload(): void {
      unsaved = false;
      store.setState(load(), true);
    },
  };
}
