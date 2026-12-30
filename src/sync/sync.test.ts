import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addCity, CITY_LIMIT, moveCity, removeCity, saveZone } from '../board/board';
import realStorage from '../board/fixtures/flutter-storage.json';
import { KEYS } from '../storage/storage';
import { board, city, createBrowser, createGate, keys, settle } from './fixtures/browser';
import { ana, createCloud } from './fixtures/memory-cloud';
import { leftOut } from './sides';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const { 'flutter.timebuddy.guest.v1': _guest, ...flutterSession } = realStorage;
const flutterBoard = (home: string, revision: number, ...codes: string[]) => ({
  homeZoneId: city(home).zoneId,
  locations: codes.map((code, sortIndex) => {
    const { zoneId, label, country } = city(code);
    return { id: code, sortIndex, zoneId, label, countryCode: country };
  }),
  revision,
});

/** Two browsers of the same person, already in agreement on a board. */
async function twoDevices(...codes: string[]) {
  const cloud = createCloud();
  cloud.put('ana', 'board-web', { version: 1, value: board('sao-paulo', ...codes) });
  const here = createBrowser().openTab(cloud);
  const there = createBrowser().openTab(cloud, { zoneId: 'Asia/Tokyo' });
  for (const { account } of [here, there]) {
    await account.start();
    await account.signIn();
  }
  return { cloud, here, there };
}

const boardOf = (cloud: ReturnType<typeof createCloud>) =>
  cloud.get('ana', 'board-web') as { version: number; value: ReturnType<typeof board> } | null;

describe('two devices', () => {
  it('end with both cities when each adds one, one of them offline', async () => {
    const { here, there } = await twoDevices('lisbon');
    here.wire.offline = true;
    here.board.change((b) => addCity(b, city('london')));
    there.board.change((b) => addCity(b, city('tokyo')));
    await settle();
    expect(here.state().sync).toBe('offline');
    expect(there.cities()).toEqual(['sao-paulo', 'lisbon', 'tokyo']);

    await here.is('online');
    await settle();
    await vi.advanceTimersByTimeAsync(61_000);
    await there.is('visible');
    expect(here.cities()?.toSorted()).toEqual(['lisbon', 'london', 'sao-paulo', 'tokyo']);
    expect(there.cities()).toEqual(here.cities());
    expect(here.state()).toMatchObject({ sync: 'idle', problem: null });
  });

  it('do not undo a removal', async () => {
    const { here, there, cloud } = await twoDevices('lisbon', 'tokyo');
    here.board.change((b) => removeCity(b, 'lisbon'));
    there.board.change((b) => addCity(b, city('london')));
    await settle();
    await here.is('online');
    expect(here.cities()).toEqual(['sao-paulo', 'tokyo', 'london']);
    expect(keys(boardOf(cloud)?.value ?? null)).toEqual(['sao-paulo', 'tokyo', 'london']);
  });

  it('do not undo a removal when the answer to the last write was lost', async () => {
    const { here, cloud } = await twoDevices('lisbon');
    here.wire.loseAnswer = true;
    here.board.change((b) => addCity(b, city('london')));
    await settle();
    expect(here.state().sync).toBe('offline');
    expect(boardOf(cloud)?.version).toBe(2);
    here.board.change((b) => removeCity(b, 'london'));
    here.wire.loseAnswer = false;
    await settle();
    expect(here.cities()).toEqual(['sao-paulo', 'lisbon']);
    expect(keys(boardOf(cloud)?.value ?? null)).toEqual(['sao-paulo', 'lisbon']);
  });

  it('join the settings each one changed', async () => {
    const { here, there } = await twoDevices();
    here.preferences.change({ theme: 'dark' });
    await settle();
    there.preferences.change({ clock: 'h12' });
    await settle();
    await here.is('online');
    expect(here.preferences.getState()).toMatchObject({ theme: 'dark', clock: 'h12' });
    expect(there.preferences.getState()).toEqual(here.preferences.getState());
  });

  it('offer the cities that do not fit when two full boards are joined', async () => {
    const zones = Array.from({ length: CITY_LIMIT - 1 }, (_, i) => saveZone(`Etc/GMT+${i}`));
    const cloud = createCloud();
    cloud.put('ana', 'board-web', {
      version: 1,
      value: { home: city('sao-paulo'), cities: zones },
    });
    const here = createBrowser().openTab(cloud);
    const there = createBrowser().openTab(cloud);
    await here.account.signIn();
    await there.account.signIn();
    there.board.change((b) => addCity(b, city('tokyo')));
    await settle();
    here.board.change((b) => addCity(b, city('london')));
    await settle();
    const onBoard = here.cities() ?? [];
    const offered = here.state().leftovers.map(({ key }) => key);
    expect(onBoard).toHaveLength(CITY_LIMIT + 1);
    expect([...onBoard, ...offered].toSorted()).toEqual(
      ['sao-paulo', 'tokyo', 'london', ...zones.map(({ key }) => key)].toSorted(),
    );
  });

  it('do not offer what one of them removed', () => {
    const base = board('sao-paulo', 'lisbon');
    const mine = addCity(removeCity(base, 'lisbon'), city('tokyo'));
    const boards = { base, mine, theirs: base, joined: mine };
    expect(leftOut(boards)).toEqual([]);
    expect(leftOut({ ...boards, joined: base })).toEqual([city('tokyo')]);
  });

  it('keep what each did after signing in to an empty account', async () => {
    const cloud = createCloud();
    const here = createBrowser().openTab(cloud);
    const there = createBrowser().openTab(cloud, { zoneId: 'Asia/Tokyo' });
    await here.account.signIn();
    await there.account.signIn();
    expect(cloud.documents.size).toBe(0);
    here.board.change((b) => addCity(b, city('lisbon')));
    await settle();
    there.board.change((b) => addCity(b, city('london')));
    await settle();
    expect(there.cities()?.toSorted()).toEqual(['lisbon', 'london', 'sao-paulo']);
    // The home of the second one was never in the account, so nobody removed it.
    expect(there.state().leftovers).toEqual([city('tokyo')]);
  });
});

describe('a change made during a write', () => {
  it('survives and goes up next', async () => {
    const { here, cloud } = await twoDevices('lisbon');
    let once = true;
    here.wire.onRequest = (request) => {
      if (request !== 'write board-web' || !once) return;
      once = false;
      here.board.change((b) => addCity(b, city('tokyo')));
    };
    here.board.change((b) => addCity(b, city('london')));
    await settle();
    expect(here.cities()).toEqual(['sao-paulo', 'lisbon', 'london', 'tokyo']);
    expect(keys(boardOf(cloud)?.value ?? null)).toEqual(here.cities());
    expect(boardOf(cloud)?.version).toBe(3);
  });

  it('survives when another device wrote at the same time', async () => {
    const { here, there, cloud } = await twoDevices('lisbon');
    there.board.change((b) => addCity(b, city('sydney')));
    await settle();
    here.wire.onRequest = () => {
      here.wire.onRequest = null;
      here.board.change((b) => moveCity(addCity(b, city('tokyo')), 'tokyo', 0));
    };
    here.board.change((b) => addCity(b, city('london')));
    await settle();
    expect(here.cities()?.toSorted()).toEqual(['lisbon', 'london', 'sao-paulo', 'sydney', 'tokyo']);
    expect(keys(boardOf(cloud)?.value ?? null)).toEqual(here.cities());
  });

  it('gives up on a server that never agrees, without freezing', async () => {
    const { here, cloud } = await twoDevices('lisbon');
    here.wire.onRequest = (request) => {
      const now = boardOf(cloud);
      if (request === 'write board-web' && now) {
        cloud.put('ana', 'board-web', { ...now, version: now.version + 1 });
      }
    };
    here.board.change((b) => addCity(b, city('london')));
    await settle();
    expect(here.state().sync).toBe('failed');
    expect(here.cities()).toContain('london');
    expect(here.account.hasUnsentChanges()).toBe(true);
  });
});

describe('the first sign-in on a browser', () => {
  it('takes the board of the account and offers what only this browser had', async () => {
    const cloud = createCloud();
    cloud.put('ana', 'board-web', { version: 7, value: board('lisbon', 'sao-paulo') });
    const browser = createBrowser();
    const tab = browser.openTab(cloud);
    tab.board.change((b) => addCity(addCity(b, city('tokyo')), city('london')));
    await tab.account.start();
    await tab.account.signIn();
    expect(tab.cities()).toEqual(['lisbon', 'sao-paulo']);
    expect(tab.state().leftovers).toEqual([city('tokyo'), city('london')]);
    // A reload does not lose them, and adding brings only the ones that fit.
    const again = browser.openTab(cloud, { user: ana });
    await again.account.start();
    expect(again.state().leftovers).toHaveLength(2);
    again.account.addLeftovers();
    expect(again.cities()).toEqual(['lisbon', 'sao-paulo', 'tokyo', 'london']);
    expect(again.state().leftovers).toEqual([]);
    expect(browser.values()[KEYS.leftovers]).toBeUndefined();
    await settle();
    expect(keys(boardOf(cloud)?.value ?? null)).toEqual(again.cities());
  });

  it('keeps offering what does not fit, until it is dismissed', async () => {
    const cloud = createCloud();
    const cities = Array.from({ length: CITY_LIMIT - 1 }, (_, i) => saveZone(`Etc/GMT+${i}`));
    cloud.put('ana', 'board-web', { version: 1, value: { home: city('sao-paulo'), cities } });
    const browser = createBrowser();
    const tab = browser.openTab(cloud);
    tab.board.change((b) => addCity(addCity(b, city('tokyo')), city('london')));
    await tab.account.start();
    await tab.account.signIn();
    tab.account.addLeftovers();
    expect(tab.cities()).toHaveLength(CITY_LIMIT + 1);
    expect(tab.state().leftovers).toEqual([city('london')]);
    tab.account.dismissLeftovers();
    expect(tab.state().leftovers).toEqual([]);
    expect(browser.values()[KEYS.leftovers]).toBeUndefined();
  });

  it('stops offering a city that was added by hand', async () => {
    const cloud = createCloud();
    cloud.put('ana', 'board-web', { version: 1, value: board('lisbon') });
    const tab = createBrowser().openTab(cloud);
    tab.board.change((b) => addCity(b, city('tokyo')));
    await tab.account.start();
    await tab.account.signIn();
    tab.board.change((b) => addCity(b, city('tokyo')));
    expect(tab.state().leftovers).toEqual([city('sao-paulo')]);
  });

  it('sends the board of the browser to an empty account', async () => {
    const cloud = createCloud();
    const tab = createBrowser().openTab(cloud);
    tab.board.change((b) => addCity(b, city('tokyo')));
    tab.preferences.change({ theme: 'dark' });
    await tab.account.signIn();
    expect(boardOf(cloud)).toMatchObject({ version: 1, value: board('sao-paulo', 'tokyo') });
    expect(cloud.get('ana', 'preferences-web')).toMatchObject({ value: { theme: 'dark' } });
    expect(tab.state().leftovers).toEqual([]);
  });

  it('joins both boards when another device reaches the empty account first', async () => {
    const cloud = createCloud();
    const tab = createBrowser().openTab(cloud);
    tab.board.change((b) => addCity(b, city('tokyo')));
    tab.wire.onRequest = (request) => {
      if (request !== 'write board-web') return;
      cloud.put('ana', 'board-web', { version: 1, value: board('lisbon') });
    };
    await tab.account.signIn();
    expect(tab.cities()).toEqual(['lisbon', 'tokyo']);
    // Home is where the other device says. The one from here is offered, not lost.
    expect(tab.state().leftovers).toEqual([city('sao-paulo')]);
  });
});

describe('a board nobody touched', () => {
  it('never overwrites the account, and offers nothing', async () => {
    const cloud = createCloud();
    cloud.put('ana', 'board-web', { version: 3, value: board('lisbon', 'tokyo') });
    const tab = createBrowser().openTab(cloud);
    await tab.account.signIn();
    await settle();
    expect(tab.cities()).toEqual(['lisbon', 'tokyo']);
    expect(tab.state().leftovers).toEqual([]);
    expect(boardOf(cloud)?.version).toBe(3);
  });

  it('leaves an empty account empty, for the device that has something to say', async () => {
    const cloud = createCloud();
    const phone = createBrowser().openTab(cloud, { zoneId: 'Asia/Tokyo' });
    await phone.account.signIn();
    expect(cloud.documents.size).toBe(0);
    const desk = createBrowser().openTab(cloud);
    desk.board.change((b) => addCity(b, city('lisbon')));
    await desk.account.signIn();
    expect(desk.cities()).toEqual(['sao-paulo', 'lisbon']);
    await phone.is('online');
    expect(phone.cities()).toEqual(['sao-paulo', 'lisbon']);
    expect(phone.state().leftovers).toEqual([]);
  });

  it('does not tell the account that home moved when the device travels', async () => {
    const cloud = createCloud();
    cloud.put('ana', 'board-web', { version: 1, value: board('sao-paulo') });
    const browser = createBrowser();
    await browser.openTab(cloud).account.signIn();
    const abroad = browser.openTab(cloud, { user: ana, zoneId: 'Asia/Tokyo' });
    await abroad.account.start();
    await settle();
    expect(abroad.cities()).toEqual(['sao-paulo']);
    expect(boardOf(cloud)?.version).toBe(1);
  });
});

describe('a phone that signed in with nothing to say, and then travels', () => {
  it('does not take the home of the account away', async () => {
    const cloud = createCloud();
    const browser = createBrowser();
    const phone = browser.openTab(cloud);
    await phone.account.signIn();
    phone.sleep();
    const desk = createBrowser().openTab(cloud);
    await desk.account.signIn();
    desk.board.change((b) => addCity(b, city('lisbon')));
    await settle();
    const abroad = browser.openTab(cloud, { user: ana, zoneId: 'Asia/Tokyo', offline: true });
    await abroad.account.start();
    abroad.board.change((b) => addCity(b, city('london')));
    await abroad.is('online');
    await desk.is('online');
    expect(abroad.cities()).toEqual(['sao-paulo', 'london', 'lisbon']);
    expect(abroad.state().leftovers).toEqual([city('tokyo')]);
    expect(desk.cities()).toEqual(abroad.cities());
    expect(desk.state().leftovers).toEqual([]);
  });
});

describe('the documents of the Flutter app', () => {
  it('come along the first time, and nothing written there later matters', async () => {
    const cloud = createCloud();
    cloud.put('ana', 'board', flutterBoard('sao-paulo', 4, 'sao-paulo', 'lisbon'));
    cloud.put('ana', 'preferences', { themeMode: 'dark', hourFormat: 'h12', revision: 2 });
    const tab = createBrowser().openTab(cloud);
    await tab.account.signIn();
    expect(tab.cities()).toEqual(['sao-paulo', 'lisbon']);
    expect(tab.preferences.getState()).toMatchObject({ theme: 'dark', clock: 'h12' });
    expect(boardOf(cloud)).toMatchObject({ version: 1, value: board('sao-paulo', 'lisbon') });

    // A Flutter tab left open rewrites its documents whole.
    cloud.put('ana', 'board', flutterBoard('tokyo', 9, 'tokyo', 'sydney'));
    cloud.put('ana', 'preferences', { themeMode: 'light', revision: 9 });
    tab.wire.log.length = 0;
    await tab.is('online');
    await settle();
    expect(tab.cities()).toEqual(['sao-paulo', 'lisbon']);
    expect(tab.preferences.getState().theme).toBe('dark');
    expect(tab.wire.log.toSorted()).toEqual(['read board-web', 'read preferences-web']);
    // And another browser, signing in now, does not look at them either.
    const other = createBrowser().openTab(cloud);
    await other.account.signIn();
    expect(other.cities()).toEqual(['sao-paulo', 'lisbon']);
  });

  it('do not replace a choice with what the old app wrote by itself', async () => {
    const cloud = createCloud();
    const byItself = { themeMode: 'system', hourFormat: 'h24', revision: 0 };
    cloud.put('ana', 'preferences', { ...byItself, workingHours: { start: 9, end: 17 } });
    const tab = createBrowser().openTab(cloud);
    const chosen = { theme: 'dark', clock: 'h12', workingHours: { start: 7, end: 15 } } as const;
    tab.preferences.change(chosen);
    await tab.account.signIn();
    expect(tab.preferences.getState()).toMatchObject(chosen);
    expect(cloud.get('ana', 'preferences-web')).toMatchObject({ value: chosen });
  });

  it('do not bring back what another device removed after importing them', async () => {
    const cloud = createCloud();
    cloud.put('ana', 'board', flutterBoard('sao-paulo', 4, 'sao-paulo', 'lisbon', 'london'));
    const tab = createBrowser().openTab(cloud);
    tab.wire.onRequest = (request) => {
      if (request !== 'write board-web' || boardOf(cloud)) return;
      cloud.put('ana', 'board-web', { version: 2, value: board('sao-paulo', 'lisbon') });
    };
    await tab.account.signIn();
    expect(tab.cities()).toEqual(['sao-paulo', 'lisbon']);
    expect(tab.state().leftovers).toEqual([]);
  });

  it('offer nothing when this browser has the same board', async () => {
    const cloud = createCloud();
    cloud.put('ana', 'board', flutterBoard('sao-paulo', 4, 'vladivostok', 'london'));
    const tab = createBrowser(flutterSession).openTab(cloud, { user: ana });
    await tab.account.start();
    expect(tab.state()).toMatchObject({ status: 'signed-in', leftovers: [] });
    expect(tab.cities()).toEqual(['sao-paulo', 'vladivostok', 'london']);
  });

  it('are never written, whatever happens', async () => {
    const cloud = createCloud();
    const old = flutterBoard('sao-paulo', 4, 'lisbon');
    cloud.put('ana', 'board', old);
    const tab = createBrowser().openTab(cloud);
    tab.board.change((b) => addCity(b, city('tokyo')));
    await tab.account.signIn();
    tab.account.addLeftovers();
    await settle();
    expect(cloud.get('ana', 'board')).toEqual(old);
    expect(tab.wire.log).not.toContain('write board');
  });
});

describe('strange documents', () => {
  it('lose to what is here, and are written over', async () => {
    const { here, cloud } = await twoDevices('lisbon');
    cloud.put('ana', 'board-web', { version: 5, value: 'nonsense' });
    await here.is('online');
    expect(here.cities()).toEqual(['sao-paulo', 'lisbon']);
    expect(boardOf(cloud)).toMatchObject({ version: 6, value: board('sao-paulo', 'lisbon') });
  });

  it('are written again when they vanish but the login is alive', async () => {
    const { here, cloud } = await twoDevices('lisbon');
    cloud.documents.clear();
    await here.is('online');
    expect(boardOf(cloud)).toMatchObject({ version: 1, value: board('sao-paulo', 'lisbon') });
    expect(here.state().sync).toBe('idle');
  });
});

describe('when it syncs', () => {
  it('joins quick changes in one write, a moment after the last', async () => {
    const { here, cloud } = await twoDevices('lisbon');
    here.board.change((b) => addCity(b, city('london')));
    await vi.advanceTimersByTimeAsync(1_000);
    here.board.change((b) => addCity(b, city('tokyo')));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(boardOf(cloud)?.version).toBe(1);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(boardOf(cloud)?.version).toBe(2);
  });

  it('sends at once when the tab is hidden', async () => {
    const { here, cloud } = await twoDevices('lisbon');
    here.board.change((b) => addCity(b, city('london')));
    await here.is('hidden');
    expect(boardOf(cloud)?.version).toBe(2);
  });

  it('looks again when the tab comes back, but not right after a look', async () => {
    const { here } = await twoDevices('lisbon');
    here.wire.log.length = 0;
    await here.is('visible');
    expect(here.wire.log).toEqual([]);
    await vi.advanceTimersByTimeAsync(61_000);
    // No request by itself: there is no timer asking for news.
    expect(here.wire.log).toEqual([]);
    await here.is('visible');
    expect(here.wire.log).toContain('read board-web');
  });

  it('does not forget to look when it was busy sending', async () => {
    const { here, cloud } = await twoDevices('lisbon');
    const gate = createGate();
    here.wire.onAnswer = () => gate.closed;
    here.board.change((b) => addCity(b, city('london')));
    await here.is('hidden');
    await here.is('online');
    await here.is('hidden');
    here.wire.log.length = 0;
    const value = board('sao-paulo', 'lisbon', 'london', 'tokyo');
    cloud.put('ana', 'board-web', { version: 3, value });
    gate.open();
    await vi.advanceTimersByTimeAsync(0);
    expect(here.wire.log).toContain('read board-web');
    expect(here.cities()).toContain('tokyo');
  });

  it('does not write what it has just received', async () => {
    const { here, there, cloud } = await twoDevices('lisbon');
    there.board.change((b) => addCity(b, city('london')));
    await settle();
    here.wire.log.length = 0;
    await here.is('online');
    await settle();
    expect(here.wire.log.filter((line) => line.startsWith('write'))).toEqual([]);
    expect(boardOf(cloud)?.version).toBe(2);
  });
});
