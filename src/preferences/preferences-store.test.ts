import { describe, expect, it } from 'vitest';
import { FLUTTER_KEYS, KEYS, type KeyValueStore } from '../storage/storage';
import { createPreferencesStore } from './preferences-store';

/** One browser whose storage can run out of room, with two tabs open. */
function twoTabs() {
  const kept = new Map<string, string>();
  const room = { isFull: false };
  const storage: KeyValueStore = {
    getItem: (key) => kept.get(key) ?? null,
    setItem(key, value) {
      if (room.isFull) throw new Error('no room');
      kept.set(key, value);
    },
    removeItem: (key) => void kept.delete(key),
  };
  const here = createPreferencesStore(storage, 'en');
  const there = createPreferencesStore(storage, 'en');
  return { kept, room, here, there };
}

describe('the settings of the Flutter app', () => {
  /** What is saved under the new key once the app has opened on them. */
  const savedAfter = (themeMode: string, revision: number) => {
    const old = JSON.stringify({ themeMode, revision, hourFormat: 'h12', locale: 'pt-BR' });
    // That app encoded its text once more, as shared_preferences does.
    const kept = new Map([[FLUTTER_KEYS.preferences as string, JSON.stringify(old)]]);
    createPreferencesStore(
      {
        getItem: (key) => kept.get(key) ?? null,
        setItem: (key, value) => void kept.set(key, value),
        removeItem: (key) => void kept.delete(key),
      },
      'en-US',
    );
    return JSON.parse(kept.get(KEYS.preferences) ?? 'null');
  };

  it('are kept at once, or the dark ones would open light every time', () => {
    expect(savedAfter('dark', 2)).toMatchObject({ version: 1, theme: 'dark', clock: 'h12' });
    expect(savedAfter('dark', 2)).not.toHaveProperty('language');
  });
});

describe('a setting that the browser refused', () => {
  it('survives what another tab saves', () => {
    const { kept, room, here, there } = twoTabs();
    room.isFull = true;
    here.change({ theme: 'dark' });
    expect(here.isUnsaved()).toBe(true);
    room.isFull = false;
    there.change({ showSeconds: true });
    here.reload();
    expect(here.getState()).toMatchObject({ theme: 'dark', showSeconds: true });
    expect(here.isUnsaved()).toBe(false);
    expect(JSON.parse(kept.get(KEYS.preferences) ?? '')).toMatchObject({
      theme: 'dark',
      showSeconds: true,
    });
  });

  it('is saved on top of what another tab saved, and not in its place', () => {
    const { room, here, there } = twoTabs();
    room.isFull = true;
    here.change({ theme: 'dark' });
    room.isFull = false;
    there.change({ showSeconds: true });
    here.retry();
    expect(here.getState()).toMatchObject({ theme: 'dark', showSeconds: true });
  });

  it('goes with everything else when the browser is emptied', () => {
    const { room, here } = twoTabs();
    room.isFull = true;
    here.change({ theme: 'dark' });
    here.startOver();
    expect(here.getState().theme).toBe('light');
    expect(here.isUnsaved()).toBe(false);
  });
});
