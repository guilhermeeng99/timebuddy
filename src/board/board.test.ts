import { describe, expect, it } from 'vitest';
import { cityByCode } from '../cities/catalog';
import {
  addCity,
  allCities,
  arrange,
  type Board,
  CITY_LIMIT,
  findCity,
  firstBoard,
  readBoard,
  removeCity,
  renameCity,
  replaceCity,
  type SavedCity,
  saveCity,
  savedCountry,
  savedName,
  savedPlace,
  saveZone,
  undoHome,
  whyNotAdd,
} from './board';
import { citiesOnlyIn, mergeBoards } from './merge';

const city = (code: string): SavedCity => {
  const found = cityByCode(code);
  if (!found) throw new Error(`no city ${code}`);
  return saveCity(found);
};
const board = (home: string, ...codes: string[]): Board => ({
  home: city(home),
  cities: codes.map(city),
});
const keys = (value: Board | null) => value && allCities(value).map(({ key }) => key);

describe('the first board', () => {
  it('starts where the device is, whatever spelling the browser uses', () => {
    expect(firstBoard('Asia/Calcutta').home.key).toBe('kolkata');
    expect(firstBoard(null).home.key).toBe('utc');
  });

  it('keeps a zone nobody knows instead of picking another', () => {
    expect(firstBoard('Mars/Olympus').home).toMatchObject({ zoneId: 'Mars/Olympus' });
  });
});

describe('where a line says it is', () => {
  it('is the country, or the zone when only its label speaks for it', () => {
    expect(savedPlace(city('lisbon'))).toBe('Portugal');
    expect(savedPlace(city('utc'))).toBeNull();
    expect(savedPlace(saveZone('America/New_York', 'London'))).toBe('America/New_York');
  });
});

describe('changing the board', () => {
  it('adds two cities of the same zone, but not the same city twice', () => {
    const added = addCity(board('sao-paulo'), city('rio-de-janeiro'));
    expect(keys(added)).toEqual(['sao-paulo', 'rio-de-janeiro']);
    expect(whyNotAdd(added, 'rio-de-janeiro')).toBe('already-there');
    expect(whyNotAdd(added, 'sao-paulo')).toBe('already-there');
    expect(addCity(added, city('sao-paulo'))).toBe(added);
  });

  it('stops at the limit, without counting home', () => {
    const cities = Array.from({ length: CITY_LIMIT }, (_, i) => saveZone(`Etc/GMT+${i}`));
    const full = { home: city('sao-paulo'), cities };
    expect(whyNotAdd(full, 'lisbon')).toBe('full');
    expect(whyNotAdd({ ...full, cities: cities.slice(1) }, 'lisbon')).toBeNull();
  });

  it('puts a removed city back where it was', () => {
    const start = board('sao-paulo', 'lisbon', 'tokyo', 'london');
    const removed = removeCity(start, 'tokyo');
    expect(keys(removed)).toEqual(['sao-paulo', 'lisbon', 'london']);
    expect(addCity(removed, city('tokyo'), 1)).toEqual(start);
  });

  it('moves a city, never past the ends', () => {
    const start = board('sao-paulo', 'lisbon', 'tokyo', 'london');
    expect(keys(arrange(start, 'london', 1))).toEqual(['sao-paulo', 'london', 'lisbon', 'tokyo']);
    expect(keys(arrange(start, 'lisbon', 99))).toEqual(['sao-paulo', 'tokyo', 'london', 'lisbon']);
  });

  it('makes home of what comes first, and keeps the old one on the board', () => {
    const start = board('sao-paulo', 'lisbon', 'tokyo');
    const led = arrange(start, 'tokyo', 0);
    expect(led.home.key).toBe('tokyo');
    expect(keys(led)).toEqual(['tokyo', 'sao-paulo', 'lisbon']);
    // Dragged down, home leaves the lead to the line that was below it.
    expect(keys(arrange(start, 'sao-paulo', 1))).toEqual(['lisbon', 'sao-paulo', 'tokyo']);
    // And the same move the other way is the undo.
    expect(arrange(led, 'tokyo', 2)).toEqual(start);
  });

  it('gives the same board back when a line stays where it is', () => {
    const start = board('sao-paulo', 'lisbon', 'tokyo');
    expect(arrange(start, 'lisbon', 1)).toBe(start);
    expect(arrange(start, 'tokyo', 99)).toBe(start);
    expect(arrange(start, 'london', 0)).toBe(start);
  });

  it('never lets a line lead whose zone nobody knows', () => {
    const lost = saveZone('Mars/Olympus', 'Olympus');
    const start = { home: city('sao-paulo'), cities: [lost, city('lisbon')] };
    expect(arrange(start, lost.key, 0)).toBe(start);
    expect(arrange(start, 'sao-paulo', 1)).toBe(start);
    // But one that already leads does not stop the others from changing places.
    const led = { home: lost, cities: [city('lisbon'), city('tokyo')] };
    expect(keys(arrange(led, 'tokyo', 1))).toEqual([lost.key, 'tokyo', 'lisbon']);
    const other = arrange(led, 'tokyo', 0);
    expect(keys(other)).toEqual(['tokyo', lost.key, 'lisbon']);
    // The undo of that has to bring it back.
    expect(arrange(other, 'tokyo', 2)).toBe(other);
    expect(undoHome(other, lost.key, 'tokyo', 2)).toEqual(led);
  });

  it('gives the lead back to the old home, whatever moved in the meantime', () => {
    const start = board('sao-paulo', 'lisbon', 'mumbai', 'tokyo');
    const moved = arrange(arrange(start, 'tokyo', 0), 'sao-paulo', 2);
    expect(keys(moved)).toEqual(['tokyo', 'lisbon', 'sao-paulo', 'mumbai']);
    expect(undoHome(moved, 'sao-paulo', 'tokyo', 3)).toEqual(start);
    // Removed in the meantime, it is not there to lead.
    const removed = removeCity(moved, 'sao-paulo');
    expect(undoHome(removed, 'sao-paulo', 'tokyo', 3)).toBe(removed);
  });

  it('gives a line a nickname, and takes it back', () => {
    const named = renameCity(board('sao-paulo', 'lisbon'), 'lisbon', '  Ana ');
    expect(named.cities[0]?.nickname).toBe('Ana');
    expect(renameCity(named, 'lisbon', ' ')).toEqual(board('sao-paulo', 'lisbon'));
  });

  it('replaces a lost city in the same place, with its nickname', () => {
    const lost = { ...saveZone('Mars/Olympus', 'Olympus'), nickname: 'Rover' };
    const start = { home: city('sao-paulo'), cities: [lost, city('lisbon')] };
    const fixed = replaceCity(start, lost.key, city('tokyo'));
    expect(fixed.cities[0]).toEqual({ ...city('tokyo'), nickname: 'Rover' });
    expect(keys(fixed)).toEqual(['sao-paulo', 'tokyo', 'lisbon']);
  });
});

describe('names on the line', () => {
  it('come from the catalog, whatever was saved', () => {
    expect(savedName({ ...city('kyiv'), label: 'Kiev' })).toBe('Kyiv');
    expect(savedCountry(city('london'))).toBe('United Kingdom');
  });

  it('fall back to what was saved', () => {
    expect(savedName(saveZone('Mars/Olympus', 'Olympus'))).toBe('Olympus');
    expect(savedCountry(saveZone('Mars/Olympus', 'Olympus'))).toBeNull();
  });
});

describe('reading a stored board', () => {
  it('gives back what was saved', () => {
    const saved = renameCity(board('sao-paulo', 'lisbon'), 'lisbon', 'Ana');
    expect(readBoard(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
  });

  it('loses only the lines that make no sense', () => {
    const stored = {
      home: { key: 'sao-paulo', zoneId: 'America/Sao_Paulo' },
      cities: [
        null,
        7,
        {},
        { zoneId: 'Mars/Olympus', label: 'Olympus' },
        city('lisbon'),
        city('lisbon'),
      ],
    };
    expect(keys(readBoard(stored))).toEqual(['sao-paulo', 'Mars/Olympus|Olympus', 'lisbon']);
  });

  it('promotes the first city when home is unreadable', () => {
    expect(keys(readBoard({ home: 3, cities: [city('lisbon'), city('tokyo')] }))).toEqual([
      'lisbon',
      'tokyo',
    ]);
    expect(readBoard({ home: null, cities: [] })).toBeNull();
    expect(readBoard('nonsense')).toBeNull();
  });
});

describe('two boards that grew apart', () => {
  const base = board('sao-paulo', 'lisbon', 'tokyo');
  const both = (mine: Board, theirs: Board) => [
    keys(mergeBoards(base, mine, theirs)),
    keys(mergeBoards(base, theirs, mine)),
  ];

  it('keep a city added on each side', () => {
    const [here, there] = both(addCity(base, city('london')), addCity(base, city('sydney')));
    expect(here?.toSorted()).toEqual(there?.toSorted());
    expect(here).toEqual(expect.arrayContaining(['london', 'sydney', 'lisbon', 'tokyo']));
  });

  it('keep what each side removed out', () => {
    expect(both(removeCity(base, 'lisbon'), removeCity(base, 'tokyo'))).toEqual([
      ['sao-paulo'],
      ['sao-paulo'],
    ]);
  });

  it('keep a move made here and a city added there', () => {
    const merged = mergeBoards(base, arrange(base, 'tokyo', 1), addCity(base, city('london')));
    expect(keys(merged)).toEqual(['sao-paulo', 'tokyo', 'lisbon', 'london']);
  });

  it('keep the home chosen here, and the old one on the board', () => {
    const merged = mergeBoards(base, arrange(base, 'tokyo', 0), addCity(base, city('london')));
    expect(keys(merged)).toEqual(['tokyo', 'sao-paulo', 'lisbon', 'london']);
  });

  it('keep a nickname given here and another given there', () => {
    const merged = mergeBoards(
      base,
      renameCity(base, 'lisbon', 'Ana'),
      renameCity(base, 'tokyo', 'Ken'),
    );
    expect(merged.cities.map(({ nickname }) => nickname)).toEqual(['Ana', 'Ken']);
  });

  it('keep the nickname when only one side gave one to a city that both added', () => {
    const plain = addCity(base, city('london'));
    const named = renameCity(plain, 'london', 'Bia');
    for (const merged of [mergeBoards(base, plain, named), mergeBoards(base, named, plain)]) {
      expect(findCity(merged, 'london')?.nickname).toBe('Bia');
    }
  });

  it('do not lose a home removed on the other side', () => {
    const theirs = arrange(base, 'lisbon', 0);
    expect(keys(mergeBoards(base, removeCity(base, 'lisbon'), theirs))?.[0]).toBe('lisbon');
  });

  it('change nothing when only one side moved', () => {
    const changed = addCity(base, city('london'));
    expect(mergeBoards(base, base, changed)).toBe(changed);
    expect(mergeBoards(base, changed, base)).toBe(changed);
  });

  it('say which cities signing in would drop', () => {
    const account = board('lisbon', 'sao-paulo');
    expect(citiesOnlyIn(base, account).map(({ key }) => key)).toEqual(['tokyo']);
  });
});
