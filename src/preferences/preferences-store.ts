import { createStore } from 'zustand/vanilla';
import { importPreferences, readFlutterKey } from '../board/flutter';
import { FLUTTER_KEYS, KEYS, type KeyValueStore, readJson, writeJson } from '../storage/storage';
import { defaultPreferences, type Preferences, readPreferences } from './preferences';

export type PreferencesStore = ReturnType<typeof createPreferencesStore>;

/** The settings on this browser. The first time, it brings the Flutter app's. */
export function createPreferencesStore(storage: KeyValueStore, locale: string) {
  const defaults = defaultPreferences(locale);
  const store = createStore<Preferences>(() => load());
  let unsaved = false;

  function load(): Preferences {
    const saved = readJson(storage, KEYS.preferences);
    if (saved) return readPreferences(saved, defaults);
    const old = readFlutterKey(storage, FLUTTER_KEYS.preferences);
    return importPreferences(old, defaults) ?? defaults;
  }

  return {
    defaults,
    getState: store.getState,
    subscribe: store.subscribe,
    change(changes: Partial<Preferences>): void {
      const next = { ...store.getState(), ...changes };
      store.setState(next, true);
      unsaved = !writeJson(storage, KEYS.preferences, { version: 1, ...next });
    },
    /** The browser refused the last change, so it lasts until the tab closes. */
    isUnsaved: () => unsaved,
    reload(): void {
      unsaved = false;
      store.setState(load(), true);
    },
  };
}
