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

/** Somebody with a board of their own, about to sign in to an account that has another. */
async function guestSigningIn() {
  const cloud = createCloud();
  cloud.put('ana', 'board-web', { version: 1, value: board('lisbon') });
  const browser = createBrowser();
  const tab = browser.openTab(cloud);
  tab.board.change((b) => addCity(b, city('tokyo')));
  await tab.account.start();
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
      leaving: null,
      newcomer: null,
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
    // What the Flutter app left here was only offered, and nobody wants it.
    tab.account.dismissLeftovers();
    expect(await tab.account.signOut()).toBe(true);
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

  it('asks before losing the cities that were never added to the board', async () => {
    const { browser, tab } = await guestSigningIn();
    await tab.account.signIn();
    expect(tab.state().leftovers).toHaveLength(2);
    expect(await tab.account.signOut()).toBe(false);
    expect(tab.state()).toMatchObject({ status: 'signed-in', leaving: 'asking' });
    expect(tab.state().leftovers).toHaveLength(2);
    // With a clear yes they go, and are not saved again on the way out.
    expect(await tab.account.signOut({ losingChanges: true })).toBe(true);
    expect(tab.state().leftovers).toEqual([]);
    expect(browser.values()[KEYS.leftovers]).toBeUndefined();
  });

  it('asks also when they only turned up while it was waiting', async () => {
    const { tab } = await guestSigningIn();
    const gate = createGate();
    tab.wire.onAnswer = () => gate.closed;
    void tab.account.signIn();
    await vi.advanceTimersByTimeAsync(0);
    const leaving = tab.account.signOut();
    await vi.advanceTimersByTimeAsync(500);
    tab.wire.onAnswer = null;
    gate.open();
    await vi.advanceTimersByTimeAsync(3_000);
    expect(await leaving).toBe(false);
    expect(tab.state().leftovers.map(({ key }) => key)).toEqual(['sao-paulo', 'tokyo']);
  });

  it('stops asking when nothing would be lost any more, or when the person stays', async () => {
    const { tab } = await signedIn();
    tab.wire.offline = true;
    tab.board.change((b) => addCity(b, city('london')));
    await tab.account.signOut();
    expect(tab.state().leaving).toBe('asking');
    tab.account.stay();
    expect(tab.state().leaving).toBeNull();
    await tab.account.signOut();
    tab.wire.offline = false;
    await tab.is('online');
    expect(tab.state()).toMatchObject({ status: 'signed-in', sync: 'idle', leaving: null });
  });

  it('does not touch what is here after they already left in another tab', async () => {
    const { tab, browser } = await signedIn();
    tab.board.change((b) => addCity(b, city('london')));
    tab.wire.onRequest = () => new Promise(() => {});
    const slow = tab.account.signOut();
    // A second click waits for the first one.
    expect(await tab.account.signOut({ losingChanges: true })).toBe(false);
    const other = browser.openTab(createCloud(), { user: ana, offline: true });
    await other.account.start();
    await other.account.signOut({ losingChanges: true });
    await settle();
    expect(tab.state().status).toBe('signed-out');
    tab.board.change((b) => addCity(b, city('paris')));
    await vi.advanceTimersByTimeAsync(3_100);
    expect(await slow).toBe(true);
    expect(tab.cities()).toEqual(['sao-paulo', 'paris']);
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
  /** The login of Ana ended by itself, and Bruno signs in where her board is. */
  async function brunoArrives() {
    const { browser, cloud } = await signedIn();
    cloud.logins.delete('ana');
    const tab = browser.openTab(cloud, { user: ana });
    await tab.account.start();
    tab.board.change((b) => addCity(b, city('paris')));
    tab.wire.window = bruno;
    await tab.account.signIn();
    return { browser, cloud, tab };
  }

  it('is asked before the board that is here goes away', async () => {
    const { browser, cloud, tab } = await brunoArrives();
    expect(tab.state()).toMatchObject({ status: 'signed-out', newcomer: { name: 'Bruno' } });
    expect(tab.cities()).toEqual(['lisbon', 'tokyo', 'paris']);
    await settle();
    expect(cloud.get('bruno', 'board-web')).toBeNull();
    // Closing the tab without an answer is a no.
    const next = browser.openTab(cloud, { user: bruno });
    await next.account.start();
    expect(next.state()).toMatchObject({ status: 'signed-out', user: null });
    expect(next.wire.user).toBeNull();
    expect(next.cities()).toEqual(['lisbon', 'tokyo', 'paris']);
  });

  it('comes in after saying yes, and takes nothing of it along', async () => {
    const { cloud, tab } = await brunoArrives();
    await tab.account.replaceBoard();
    expect(tab.state()).toMatchObject({
      status: 'signed-in',
      user: { name: 'Bruno' },
      leftovers: [],
      newcomer: null,
    });
    expect(tab.cities()).toEqual(['sao-paulo']);
    expect(cloud.get('bruno', 'board-web')).toBeNull();
  });

  it('erases nothing when another tab has ended that login meanwhile', async () => {
    const { browser, cloud, tab } = await brunoArrives();
    // The same browser, so the login that the new tab ends is the one of both.
    const other = browser.openTab(cloud, { user: bruno });
    await other.account.start();
    tab.wire.user = other.wire.user;
    await tab.account.replaceBoard();
    expect(tab.state()).toMatchObject({ status: 'signed-out', newcomer: null, problem: 'unknown' });
    expect(tab.cities()).toEqual(['lisbon', 'tokyo', 'paris']);
    expect(browser.json(KEYS.board)).toMatchObject(board('lisbon', 'tokyo', 'paris'));
  });

  it('is still being asked after the connection comes and goes', async () => {
    const { tab } = await brunoArrives();
    await tab.is('online');
    expect(tab.state()).toMatchObject({ newcomer: { name: 'Bruno' } });
    await tab.account.replaceBoard();
    expect(tab.state()).toMatchObject({ status: 'signed-in', user: { name: 'Bruno' } });
  });

  it('leaves after saying no, and the first one goes on', async () => {
    const { cloud, tab } = await brunoArrives();
    await tab.account.keepBoard();
    expect(tab.state()).toMatchObject({ status: 'signed-out', newcomer: null });
    expect(tab.wire.user).toBeNull();
    tab.wire.window = ana;
    await tab.account.signIn();
    expect(tab.cities()).toEqual(['lisbon', 'tokyo', 'paris']);
    expect(cloud.get('ana', 'board-web')).toMatchObject({
      value: board('lisbon', 'tokyo', 'paris'),
    });
  });

  it('is not asked about a board that nobody touched', async () => {
    const cloud = createCloud();
    const browser = createBrowser();
    const tab = browser.openTab(cloud);
    await tab.account.signIn();
    cloud.logins.delete('ana');
    const later = browser.openTab(cloud, { user: ana });
    await later.account.start();
    later.wire.window = bruno;
    await later.account.signIn();
    expect(later.state()).toMatchObject({ status: 'signed-in', user: { name: 'Bruno' } });
  });

  it('makes everybody sign in again when two windows let in two people', async () => {
    const cloud = createCloud();
    const browser = createBrowser();
    const forgotten = browser.openTab(cloud);
    const tab = browser.openTab(cloud);
    await forgotten.account.start();
    await tab.account.start();
    await forgotten.account.prepare();
    const gate = createGate();
    forgotten.wire.window = bruno;
    forgotten.wire.onWindow = () => gate.closed;
    const late = forgotten.account.signIn();
    await tab.account.signIn();
    tab.board.change((b) => addCity(b, city('paris')));
    await vi.advanceTimersByTimeAsync(0);
    gate.open();
    await late;
    await settle();
    for (const one of [forgotten, tab]) {
      expect(one.state()).toMatchObject({ status: 'signed-out', user: null });
      expect(one.cities()).toEqual(['sao-paulo', 'paris']);
    }
    expect(forgotten.wire.user).toBeNull();
    await tab.account.signIn();
    expect(cloud.get('ana', 'board-web')).toMatchObject({ value: board('sao-paulo', 'paris') });
  });
});
