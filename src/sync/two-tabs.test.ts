import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addCity, CITY_LIMIT, saveZone } from '../board/board';
import realStorage from '../board/fixtures/flutter-storage.json';
import { KEYS } from '../storage/storage';
import { board, city, createBrowser, createGate, settle } from './fixtures/browser';
import { ana, bruno, createCloud } from './fixtures/memory-cloud';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const { 'flutter.timebuddy.guest.v1': _guest, ...flutterSession } = realStorage;

/** A browser where Ana is signed in, with a board in the account. */
async function signedIn() {
  const cloud = createCloud();
  cloud.put('ana', 'board-web', { version: 1, value: board('lisbon', 'tokyo') });
  const browser = createBrowser();
  const tab = browser.openTab(cloud);
  await tab.account.start();
  await tab.account.signIn();
  return { cloud, browser, tab };
}

describe('two tabs', () => {
  it('leave together', async () => {
    const { tab, browser, cloud } = await signedIn();
    const other = browser.openTab(cloud, { user: ana });
    await other.account.start();
    await tab.account.signOut();
    await settle();
    expect(other.state()).toMatchObject({ status: 'signed-out', user: null });
    expect(other.cities()).toEqual(['sao-paulo']);
    expect(browser.values()[KEYS.board]).toBeUndefined();
  });

  it('arrive together', async () => {
    const { tab, browser, cloud } = await signedIn();
    await tab.account.signOut();
    const other = browser.openTab(cloud);
    await other.account.start();
    other.wire.user = ana;
    await tab.account.signIn();
    await settle();
    expect(other.state()).toMatchObject({ status: 'signed-in', user: { name: 'Ana' } });
    expect(other.cities()).toEqual(['lisbon', 'tokyo']);
  });

  it('do not deny a login that another tab has just made', async () => {
    const { tab, browser, cloud } = await signedIn();
    await tab.account.signOut();
    const late = browser.openTab(cloud);
    await late.account.start();
    await tab.account.signIn();
    await settle();
    expect(late.state().status).toBe('signed-out');
    expect(tab.state().status).toBe('signed-in');
    expect(browser.json(KEYS.account)).toMatchObject({ uid: 'ana' });
  });

  it('do not deny a login made in another tab while this one was looking', async () => {
    const browser = createBrowser(flutterSession);
    const cloud = createCloud();
    const looking = browser.openTab(cloud);
    const gate = createGate();
    looking.wire.onAnswer = () => gate.closed;
    const opening = looking.account.start();
    const tab = browser.openTab(cloud);
    await tab.account.signIn();
    looking.wire.user = ana;
    gate.open();
    await opening;
    await settle();
    expect(browser.json(KEYS.account)).toMatchObject({ uid: 'ana' });
    expect(tab.state().status).toBe('signed-in');
    expect(looking.state()).toMatchObject({ status: 'signed-in', user: { name: 'Ana' } });
  });

  it('do not take the agreement back with an answer that is old news', async () => {
    const { tab, browser, cloud } = await signedIn();
    const other = browser.openTab(cloud, { user: ana });
    await other.account.start();
    const gate = createGate();
    other.wire.onAnswer = () => gate.closed;
    cloud.put('ana', 'board-web', { version: 2, value: board('lisbon', 'tokyo', 'sydney') });
    await other.is('online');
    await tab.is('online');
    tab.board.change((b) => addCity(b, city('london')));
    await settle();
    expect(browser.json(KEYS.synced)).toMatchObject({ board: { version: 3 } });
    gate.open();
    await vi.advanceTimersByTimeAsync(0);
    expect(browser.json(KEYS.synced)).toMatchObject({ board: { version: 3 } });
    expect(other.cities()).toEqual(['lisbon', 'tokyo', 'sydney', 'london']);
    expect(other.wire.log).not.toContain('write board-web');
  });

  it('meet the account once, even when both open for the first time', async () => {
    const browser = createBrowser(flutterSession);
    const cloud = createCloud();
    cloud.put('ana', 'board-web', { version: 1, value: board('lisbon') });
    const slow = browser.openTab(cloud, { user: ana });
    const gate = createGate();
    slow.wire.onAnswer = (request) => (request === 'read board-web' ? gate.closed : undefined);
    void slow.account.start();
    const fast = browser.openTab(cloud, { user: ana });
    await fast.account.start();
    fast.account.dismissLeftovers();
    fast.board.change((b) => addCity(b, city('tokyo')));
    gate.open();
    await settle();
    expect(fast.cities()).toEqual(['lisbon', 'tokyo']);
    expect(slow.cities()).toEqual(['lisbon', 'tokyo']);
    expect(slow.state().leftovers).toEqual([]);
  });

  it('do not undo each other when one of them was asleep', async () => {
    const { tab, browser, cloud } = await signedIn();
    const sleeper = browser.openTab(cloud, { user: ana });
    await sleeper.account.start();
    sleeper.sleep();
    tab.board.change((b) => addCity(b, city('london')));
    await vi.advanceTimersByTimeAsync(61_000);
    expect(sleeper.cities()).toEqual(['lisbon', 'tokyo']);
    await sleeper.is('visible');
    expect(sleeper.cities()).toEqual(['lisbon', 'tokyo', 'london']);
    expect(cloud.get('ana', 'board-web')).toMatchObject({
      version: 2,
      value: board('lisbon', 'tokyo', 'london'),
    });
  });

  it('do not lose a city offered while one of them was asleep', async () => {
    const zones = Array.from({ length: CITY_LIMIT - 1 }, (_, i) => saveZone(`Etc/GMT+${i}`));
    const cloud = createCloud();
    cloud.put('ana', 'board-web', { version: 1, value: { home: city('lisbon'), cities: zones } });
    const browser = createBrowser();
    const tab = browser.openTab(cloud);
    await tab.account.signIn();
    const sleeper = browser.openTab(cloud, { user: ana });
    await sleeper.account.start();
    sleeper.sleep();
    tab.board.change((b) => addCity(b, city('london')));
    const full = { home: city('lisbon'), cities: [...zones, city('tokyo')] };
    cloud.put('ana', 'board-web', { version: 2, value: full });
    await settle();
    const offered = tab.state().leftovers;
    expect(offered).toHaveLength(1);
    await sleeper.is('visible');
    expect(sleeper.state().leftovers).toEqual(offered);
  });

  it('do not show the last person when one slept through the change', async () => {
    const { tab, browser, cloud } = await signedIn();
    const sleeper = browser.openTab(cloud, { user: ana });
    await sleeper.account.start();
    sleeper.sleep();
    await tab.account.signOut();
    tab.wire.window = bruno;
    await tab.account.signIn();
    sleeper.wire.user = bruno;
    await sleeper.is('visible');
    expect(sleeper.state()).toMatchObject({ user: { name: 'Bruno' }, leftovers: [] });
    expect(sleeper.cities()).toEqual(['sao-paulo']);
    await settle();
    expect(cloud.get('bruno', 'board-web')).toBeNull();
  });
});
