import { describe, expect, it } from 'vitest';
import { defaultPreferences } from '../preferences/preferences';
import { createPreferencesStore } from '../preferences/preferences-store';
import { FLUTTER_KEYS, forgetEverything, KEYS, type KeyValueStore } from '../storage/storage';
import { allCities, type Board, removeCity } from './board';
import { createBoardStore } from './board-store';
import realStorage from './fixtures/flutter-storage.json';
import { importBoard, importPreferences, mayHaveFlutterSession } from './flutter';

/** flutter-storage.json is what the Flutter app wrote in Chrome on 30 December 2026. */
function storageWith(values: Record<string, string>): KeyValueStore & { values: typeof values } {
  const kept = { ...values };
  return {
    values: kept,
    getItem: (key) => kept[key] ?? null,
    setItem: (key, value) => {
      kept[key] = value;
    },
    removeItem: (key) => {
      delete kept[key];
    },
  };
}

const keys = (board: Board | null) => board && allCities(board).map(({ key }) => key);
const saved = (sortIndex: number, zoneId: string, label: string, countryCode: string) => ({
  id: `id-${sortIndex}`,
  sortIndex,
  zoneId,
  label,
  countryCode,
  addedAt: '2026-08-21T10:00:00.000Z',
});
const document = (homeZoneId: string, ...locations: object[]) => ({
  homeZoneId,
  locations,
  revision: 4,
  updatedAt: '2026-08-21T10:00:00.000Z',
});

describe('the board of the Flutter app', () => {
  it('opens with the same cities, from what the browser really has', () => {
    const storage = storageWith(realStorage);
    const { board, untouched } = createBoardStore(storage, 'Europe/Lisbon').getState();
    expect(keys(board)).toEqual(['sao-paulo', 'vladivostok', 'london']);
    expect(untouched).toBe(false);
  });

  it('is only read: every old key stays as it was', () => {
    const storage = storageWith(realStorage);
    const store = createBoardStore(storage, null);
    store.change((board) => removeCity(board, 'london'));
    expect(storage.values).toMatchObject(realStorage);
    expect(keys(createBoardStore(storage, null).getState().board)).toEqual([
      'sao-paulo',
      'vladivostok',
    ]);
  });

  it('does not come back after signing out', () => {
    const storage = storageWith({ ...realStorage, theme: 'dark' });
    const store = createBoardStore(storage, 'Europe/Lisbon');
    forgetEverything(storage);
    store.reload();
    expect(keys(store.getState().board)).toEqual(['lisbon']);
    // The portfolio shares the address, and its key is not ours to remove.
    expect(storage.values).toEqual({ theme: 'dark' });
  });

  it('keeps the order the person gave, with home taken out of the list', () => {
    const old = document(
      'Europe/Lisbon',
      saved(2, 'Asia/Tokyo', 'Tokyo', 'JP'),
      saved(0, 'America/New_York', 'New York', 'US'),
      saved(1, 'Europe/Lisbon', 'Porto', 'PT'),
    );
    expect(keys(importBoard(old))).toEqual(['porto', 'new-york', 'tokyo']);
  });

  it('shows a home that was never saved as a city', () => {
    const old = document('America/Sao_Paulo', saved(0, 'Asia/Tokyo', 'Tokyo', 'JP'));
    expect(keys(importBoard(old))).toEqual(['sao-paulo', 'tokyo']);
  });

  it('keeps a city whose zone nobody knows', () => {
    const old = document('UTC', saved(0, 'Mars/Olympus', 'Olympus', 'XX'));
    expect(importBoard(old)?.cities[0]).toMatchObject({ zoneId: 'Mars/Olympus', label: 'Olympus' });
  });

  it('puts Vostok back on its own clock', () => {
    const old = document('UTC', saved(0, 'Asia/Urumqi', 'Vostok', 'AQ'));
    expect(importBoard(old)?.cities[0]?.zoneId).toBe('Antarctica/Vostok');
  });

  it('ignores the empty board the old app wrote by itself', () => {
    expect(importBoard({ ...document('America/Sao_Paulo'), revision: 0 })).toBeNull();
    expect(importBoard(null)).toBeNull();
  });

  it('survives rubbish', () => {
    const storage = storageWith({ [FLUTTER_KEYS.board]: '"{broken' });
    expect(keys(createBoardStore(storage, 'Asia/Tokyo').getState().board)).toEqual(['tokyo']);
    expect(keys(importBoard({ homeZoneId: 3, locations: 'none' }))).toBeNull();
  });
});

describe('the settings of the Flutter app', () => {
  const defaults = defaultPreferences('pt-BR');
  const old = {
    themeMode: 'system',
    hourFormat: 'h12',
    workingHours: { start: 22, end: 6 },
    showSeconds: true,
    locale: 'en',
    revision: 3,
  };

  it('come along', () => {
    expect(importPreferences(old, defaults)).toEqual({
      theme: 'system',
      clock: 'h12',
      workingHours: { start: 22, end: 6 },
      showSeconds: true,
      language: 'en',
    });
  });

  it('do not take "follow the system" from somebody who never chose it', () => {
    expect(importPreferences({ ...old, revision: 0 }, defaults)?.theme).toBe('light');
    expect(importPreferences({ ...old, themeMode: 'dark', revision: 0 }, defaults)?.theme).toBe(
      'dark',
    );
  });

  it('lose only the field that makes no sense', () => {
    const strange = { ...old, workingHours: { start: 9 }, hourFormat: 7 };
    expect(importPreferences(strange, defaults)).toMatchObject({
      workingHours: { start: 9, end: 17 },
      clock: 'h24',
      language: 'en',
    });
  });

  it('open from what the browser really has, and saved ones win from then on', () => {
    const storage = storageWith(realStorage);
    const store = createPreferencesStore(storage, 'pt-BR');
    expect(store.getState()).toEqual(defaults);
    store.change({ theme: 'dark' });
    expect(createPreferencesStore(storage, 'pt-BR').getState().theme).toBe('dark');
    expect(storage.values[KEYS.preferences]).toBeDefined();
  });
});

it('looks for a Google session only where the Flutter app may have left one', () => {
  expect(mayHaveFlutterSession(storageWith({}))).toBe(false);
  expect(mayHaveFlutterSession(storageWith(realStorage))).toBe(false);
  const { [FLUTTER_KEYS.guest]: _guest, ...signedIn } = realStorage;
  expect(mayHaveFlutterSession(storageWith(signedIn))).toBe(true);
});
