import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addCity } from '../board/board';
import realStorage from '../board/fixtures/flutter-storage.json';
import { KEYS } from '../storage/storage';
import { board, city, createBrowser, createGate, settle } from './fixtures/browser';
import { ana, bruno, createCloud } from './fixtures/memory-cloud';
import { RemoteError } from './remote';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const { 'flutter.timebuddy.guest.v1': _guest, ...flutterSession } = realStorage;

/** A browser where Ana is signed in, with a board in the account. */
async function signedIn(values: Record<string, string> = {}) {
  const cloud = createCloud();
  cloud.put('ana', 'board-web', { version: 1, value: board('lisbon', 'tokyo') });
  const browser = createBrowser(values);
  const tab = browser.openTab(cloud);
  await tab.account.start();
  await tab.account.signIn();
  return { cloud, browser, tab };
}

describe('somebody without an account', () => {
  it('never downloads Firebase', async () => {
    const tab = createBrowser().openTab(createCloud());
    await tab.account.start();
    tab.board.change((b) => addCity(b, city('tokyo')));
    await settle();
    await tab.is('hidden');
    await tab.is('visible');
    await tab.is('online');
    expect(tab.loadRemote).not.toHaveBeenCalled();
    expect(tab.state()).toMatchObject({ status: 'signed-out', user: null, sync: 'idle' });
  });

  it('does not either when they used the Flutter app as a guest', async () => {
    const tab = createBrowser(realStorage).openTab(createCloud());
    await tab.account.start();
    expect(tab.loadRemote).not.toHaveBeenCalled();
  });

  it('is looked for once after the Flutter app, and never again', async () => {
    const browser = createBrowser(flutterSession);
    const first = browser.openTab(createCloud());
    await first.account.start();
    expect(first.loadRemote).toHaveBeenCalledOnce();
    expect(first.state().status).toBe('signed-out');
    const second = browser.openTab(createCloud());
    await second.account.start();
    expect(second.loadRemote).not.toHaveBeenCalled();
  });

  it('is looked for again when the first time was offline', async () => {
    const browser = createBrowser(flutterSession);
    const tab = browser.openTab(createCloud(), { offline: true, user: ana });
    await tab.account.start();
    expect(tab.state().status).toBe('signed-out');
    expect(browser.values()[KEYS.account]).toBeUndefined();
    await tab.is('online');
    expect(tab.state()).toMatchObject({ status: 'signed-in', user: { name: 'Ana' } });
  });

  it('keeps the board when something calls signOut by mistake', async () => {
    const tab = createBrowser().openTab(createCloud());
    tab.board.change((b) => addCity(b, city('tokyo')));
    await tab.account.signOut();
    expect(tab.cities()).toEqual(['sao-paulo', 'tokyo']);
  });
});

describe('opening the app signed in', () => {
  it('finds the session again', async () => {
    const { browser, cloud } = await signedIn();
    const tab = browser.openTab(cloud, { user: ana });
    const opening = tab.account.start();
    expect(tab.state()).toMatchObject({ status: 'checking', user: { name: 'Ana' } });
    await opening;
    expect(tab.state()).toEqual({
      status: 'signed-in',
      user: { name: 'Ana', email: 'ana@example.com', photoUrl: null },
      sync: 'idle',
      problem: null,
      leftovers: [],
    });
  });

  it('works offline, and catches up when the connection is back', async () => {
    const { browser, cloud } = await signedIn();
    const tab = browser.openTab(cloud, { user: ana, offline: true });
    await tab.account.start();
    expect(tab.state()).toMatchObject({
      status: 'signed-in',
      user: { name: 'Ana' },
      sync: 'offline',
      problem: null,
    });
    tab.board.change((b) => addCity(b, city('london')));
    expect(tab.account.hasUnsentChanges()).toBe(true);
    cloud.put('ana', 'board-web', { version: 2, value: board('lisbon', 'tokyo', 'sydney') });
    await tab.is('online');
    expect(tab.cities()?.toSorted()).toEqual(['lisbon', 'london', 'sydney', 'tokyo']);
    expect(tab.account.hasUnsentChanges()).toBe(false);
  });

  it('tries again when the tab comes back, and accepts that the login ended', async () => {
    const { browser, cloud } = await signedIn();
    const tab = browser.openTab(cloud, { user: ana, offline: true });
    await tab.account.start();
    cloud.logins.delete('ana');
    tab.wire.offline = false;
    await tab.is('visible');
    expect(tab.state()).toMatchObject({ status: 'signed-out', user: null });
    expect(browser.json(KEYS.account)).toMatchObject({ uid: null });
    expect(tab.cities()).toEqual(['lisbon', 'tokyo']);
  });

  it('keeps the board when the login was ended somewhere else', async () => {
    const { browser, cloud } = await signedIn();
    cloud.logins.delete('ana');
    const tab = browser.openTab(cloud, { user: ana });
    await tab.account.start();
    expect(tab.state().status).toBe('signed-out');
    expect(tab.cities()).toEqual(['lisbon', 'tokyo']);
  });
});

describe('signing in', () => {
  it('opens the window right in the click once the panel prepared it', async () => {
    const tab = createBrowser().openTab(createCloud());
    await tab.account.prepare();
    expect(tab.wire.log).toEqual([]);
    void tab.account.signIn();
    // No await in between: a browser would have blocked it.
    expect(tab.wire.log).toEqual(['window']);
  });

  it.each([
    'popup-blocked',
    'popup-closed',
    'offline',
    'unauthorized',
    'needs-recent-login',
    'unknown',
  ] as const)('reports %s, and the app goes on', async (problem) => {
    const tab = createBrowser().openTab(createCloud());
    tab.wire.window = problem;
    await tab.account.signIn();
    expect(tab.state()).toMatchObject({ status: 'signed-out', problem });
    tab.account.clearProblem();
    expect(tab.state().problem).toBeNull();
    tab.wire.window = ana;
    await tab.account.signIn();
    expect(tab.state()).toMatchObject({ status: 'signed-in', problem: null });
  });

  it('says it is offline when Firebase cannot even be downloaded', async () => {
    const tab = createBrowser().openTab(createCloud(), { offline: true });
    await tab.account.prepare();
    expect(tab.state().problem).toBeNull();
    await tab.account.signIn();
    expect(tab.state().problem).toBe('offline');
  });

  it('listens only to the last of two windows', async () => {
    const tab = createBrowser().openTab(createCloud());
    await tab.account.prepare();
    tab.wire.window = 'popup-closed';
    const first = tab.account.signIn();
    tab.wire.window = ana;
    await Promise.all([first, tab.account.signIn()]);
    expect(tab.state()).toMatchObject({ status: 'signed-in', problem: null });
  });

  it('shows a refused sync without calling it a problem', async () => {
    const { tab } = await signedIn();
    tab.wire.onRequest = () => {
      throw new RemoteError('unauthorized');
    };
    tab.board.change((b) => addCity(b, city('london')));
    await settle();
    expect(tab.state()).toMatchObject({ sync: 'failed', problem: null });
  });
});

describe('signing out', () => {
  it('sends what was missing and erases every key by name', async () => {
    const { tab, browser, cloud } = await signedIn({ ...realStorage, theme: 'dark' });
    tab.board.change((b) => addCity(b, city('london')));
    tab.preferences.change({ theme: 'dark' });
    expect(tab.account.hasUnsentChanges()).toBe(true);
    await tab.account.signOut();
    expect(cloud.get('ana', 'board-web')).toMatchObject({
      value: board('lisbon', 'tokyo', 'london'),
    });
    expect(tab.state()).toMatchObject({ status: 'signed-out', user: null, leftovers: [] });
    expect(tab.cities()).toEqual(['sao-paulo']);
    expect(tab.preferences.getState().theme).toBe('light');
    // The portfolio shares the address, and its key is not ours to remove.
    expect(browser.values()).toEqual({ theme: 'dark', [KEYS.account]: expect.any(String) });
    expect(browser.values()[KEYS.account]).not.toContain('ana');
    const next = browser.openTab(cloud);
    await next.account.start();
    expect(next.loadRemote).not.toHaveBeenCalled();
  });

  it('does not save the leftovers again on its way out', async () => {
    const cloud = createCloud();
    cloud.put('ana', 'board-web', { version: 1, value: board('lisbon') });
    const browser = createBrowser();
    const tab = browser.openTab(cloud);
    tab.board.change((b) => addCity(b, city('tokyo')));
    await tab.account.start();
    await tab.account.signIn();
    expect(tab.state().leftovers).toHaveLength(2);
    await tab.account.signOut();
    expect(tab.state().leftovers).toEqual([]);
    expect(browser.values()[KEYS.leftovers]).toBeUndefined();
  });

  it('erases nothing while the account lacks something, unless told to', async () => {
    const { tab, browser } = await signedIn();
    tab.board.change((b) => addCity(b, city('london')));
    // A connection that accepts the request and never answers.
    tab.wire.onRequest = () => new Promise(() => {});
    const trying = tab.account.signOut();
    await vi.advanceTimersByTimeAsync(3_100);
    expect(await trying).toBe(false);
    expect(tab.state()).toMatchObject({ status: 'signed-in', sync: 'syncing' });
    expect(tab.cities()).toContain('london');

    const leaving = tab.account.signOut({ losingChanges: true });
    await vi.advanceTimersByTimeAsync(2_900);
    expect(tab.state().status).toBe('signed-in');
    await vi.advanceTimersByTimeAsync(200);
    expect(await leaving).toBe(true);
    expect(tab.state().status).toBe('signed-out');
    expect(browser.values()[KEYS.board]).toBeUndefined();
    expect(tab.wire.user).toBeNull();
  });

  it('says so when the connection fell right after a change', async () => {
    const { tab } = await signedIn();
    tab.wire.offline = true;
    tab.board.change((b) => addCity(b, city('london')));
    expect(tab.state().sync).toBe('idle');
    expect(await tab.account.signOut()).toBe(false);
    expect(tab.cities()).toContain('london');
  });

  it('keeps the board of a guest whose first upload has not arrived', async () => {
    const tab = createBrowser().openTab(createCloud());
    tab.board.change((b) => addCity(b, city('london')));
    tab.wire.onRequest = () => new Promise(() => {});
    void tab.account.signIn();
    await vi.advanceTimersByTimeAsync(0);
    const trying = tab.account.signOut();
    await vi.advanceTimersByTimeAsync(3_100);
    expect(await trying).toBe(false);
    expect(tab.cities()).toEqual(['sao-paulo', 'london']);
  });

  it('ends the login later when Firebase could not be loaded', async () => {
    const { browser, cloud } = await signedIn();
    const tab = browser.openTab(cloud, { user: ana, offline: true });
    await tab.account.start();
    // It could not even check that nothing is missing.
    expect(await tab.account.signOut()).toBe(false);
    await tab.account.signOut({ losingChanges: true });
    expect(tab.state().status).toBe('signed-out');
    expect(browser.values()[KEYS.board]).toBeUndefined();
    const next = browser.openTab(cloud, { user: ana });
    await next.account.start();
    expect(next.wire.user).toBeNull();
    expect(next.state().status).toBe('signed-out');
    const last = browser.openTab(cloud);
    await last.account.start();
    expect(last.loadRemote).not.toHaveBeenCalled();
  });

  it('is not undone by an answer that arrives late', async () => {
    const { tab, browser, cloud } = await signedIn();
    cloud.put('ana', 'board-web', { version: 2, value: board('lisbon', 'sydney') });
    const gate = createGate();
    tab.wire.onRequest = () => gate.closed;
    await tab.is('online');
    const leaving = tab.account.signOut();
    await vi.advanceTimersByTimeAsync(3_100);
    await leaving;
    gate.open();
    await settle();
    expect(tab.cities()).toEqual(['sao-paulo']);
    expect(browser.values()[KEYS.board]).toBeUndefined();
    expect(browser.values()[KEYS.synced]).toBeUndefined();
  });
});

describe('signing out during the first sync', () => {
  it('does not let the board of the account in', async () => {
    const cloud = createCloud();
    cloud.put('ana', 'board-web', { version: 1, value: board('lisbon', 'tokyo') });
    const browser = createBrowser();
    const tab = browser.openTab(cloud);
    const gate = createGate();
    tab.wire.onAnswer = () => gate.closed;
    void tab.account.signIn();
    await vi.advanceTimersByTimeAsync(0);
    expect(tab.state()).toMatchObject({ status: 'signed-in', sync: 'syncing' });
    await tab.account.signOut();
    gate.open();
    await settle();
    expect(tab.cities()).toEqual(['sao-paulo']);
    expect(tab.state()).toMatchObject({ status: 'signed-out', sync: 'idle' });
    expect(Object.keys(browser.values())).toEqual([KEYS.account]);
  });
});

describe('another person in the same browser', () => {
  it('never sees the board of whose login ended by itself', async () => {
    const { browser, cloud } = await signedIn();
    cloud.logins.delete('ana');
    const tab = browser.openTab(cloud, { user: ana });
    await tab.account.start();
    tab.wire.window = bruno;
    await tab.account.signIn();
    expect(tab.state()).toMatchObject({ user: { name: 'Bruno' }, leftovers: [] });
    expect(tab.cities()).toEqual(['sao-paulo']);
    expect(cloud.get('bruno', 'board-web')).toBeNull();
  });
});
