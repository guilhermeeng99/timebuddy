import { describe, expect, it } from 'vitest';
import { cityByCode } from '../cities/catalog';
import { KEYS, type KeyValueStore } from '../storage/storage';
import { addCity, allCities, type Board, removeCity, type SavedCity, saveCity } from './board';
import { createBoardStore } from './board-store';

const city = (code: string): SavedCity => {
  const found = cityByCode(code);
  if (!found) throw new Error(`no city ${code}`);
  return saveCity(found);
};
const text = (home: string, ...codes: string[]) =>
  JSON.stringify({ version: 1, home: city(home), cities: codes.map(city) });
const keys = (board: Board) => allCities(board).map(({ key }) => key);

/** One browser whose storage can run out of room. */
function createStorage(values: Record<string, string> = {}) {
  const kept = new Map(Object.entries(values));
  const room = { isFull: false };
  const storage: KeyValueStore = {
    getItem: (key) => kept.get(key) ?? null,
    setItem(key, value) {
      if (room.isFull) throw new Error('no room');
      kept.set(key, value);
    },
    removeItem: (key) => void kept.delete(key),
  };
  return { kept, room, storage };
}

describe('a browser without room', () => {
  const full = () => {
    const browser = createStorage({ [KEYS.board]: text('sao-paulo', 'lisbon', 'tokyo') });
    browser.room.isFull = true;
    const store = createBoardStore(browser.storage, 'America/Sao_Paulo');
    store.change((board) => addCity(board, city('london')));
    return { ...browser, store };
  };

  it('opens the saved board, and says that a change was not saved', () => {
    const { store } = full();
    expect(keys(store.getState().board)).toEqual(['sao-paulo', 'lisbon', 'tokyo', 'london']);
    expect(store.getState().unsaved).toBe(true);
  });

  it('keeps that change when another tab saves something', () => {
    const { store, kept } = full();
    kept.set(KEYS.board, text('sao-paulo', 'lisbon'));
    store.reload();
    expect(keys(store.getState().board)).toEqual(['sao-paulo', 'lisbon', 'london']);
    expect(store.getState().unsaved).toBe(true);
  });

  it('saves it as soon as there is room', () => {
    const { store, kept, room } = full();
    room.isFull = false;
    store.reload();
    expect(store.getState().unsaved).toBe(false);
    expect(kept.get(KEYS.board)).toBe(text('sao-paulo', 'lisbon', 'tokyo', 'london'));
  });

  it('joins the first board of another tab with the one it never saved', () => {
    const { storage, room, kept } = createStorage();
    room.isFull = true;
    const store = createBoardStore(storage, 'America/Sao_Paulo');
    store.change((board) => addCity(board, city('london')));
    kept.set(KEYS.board, text('sao-paulo', 'tokyo'));
    store.reload();
    expect(keys(store.getState().board).sort()).toEqual(['london', 'sao-paulo', 'tokyo']);
  });

  it('forgets it when the person signs out in another tab', () => {
    const { store, kept } = full();
    kept.clear();
    store.reload();
    expect(keys(store.getState().board)).toEqual(['sao-paulo']);
  });
});

it('follows what another tab removed', () => {
  const { storage } = createStorage({ [KEYS.board]: text('sao-paulo', 'lisbon', 'tokyo') });
  const [one, other] = [createBoardStore(storage, null), createBoardStore(storage, null)];
  one.change((board) => removeCity(board, 'lisbon'));
  other.reload();
  expect(keys(other.getState().board)).toEqual(['sao-paulo', 'tokyo']);
});
