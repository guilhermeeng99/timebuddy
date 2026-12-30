import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addCity, removeCity } from '../board/board';
import { KEYS } from '../storage/storage';
import { board, city, createBrowser, settle } from './fixtures/browser';
import { ana, bruno, createCloud } from './fixtures/memory-cloud';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** Ana is signed in, and from now on the browser has no room for `key`. */
async function noRoomFor(key: string) {
  const cloud = createCloud();
  cloud.put('ana', 'board-web', { version: 1, value: board('lisbon', 'tokyo') });
  const browser = createBrowser();
  const tab = browser.openTab(cloud);
  await tab.account.signIn();
  browser.refused.add(key);
  const comeBack = async (to: typeof tab) => {
    await vi.advanceTimersByTimeAsync(600_000);
    await to.is('visible');
    await settle();
  };
  return { cloud, browser, tab, comeBack };
}

const inAccount = (cloud: ReturnType<typeof createCloud>, name: 'board-web' | 'preferences-web') =>
  JSON.stringify(cloud.get('ana', name));

describe('a browser without room to save', () => {
  it('does not make the account lose what it could not keep', async () => {
    const { cloud, browser, tab, comeBack } = await noRoomFor(KEYS.board);
    cloud.put('ana', 'board-web', { version: 2, value: board('lisbon', 'tokyo', 'london') });
    await comeBack(tab);
    expect(tab.cities()).toEqual(['lisbon', 'tokyo', 'london']);
    expect(tab.state().sync).toBe('failed');
    // The next visit opens the old board, which must not look like a removal.
    tab.sleep();
    browser.refused.clear();
    const next = browser.openTab(cloud, { user: ana });
    await next.account.start();
    await settle();
    expect(next.cities()).toEqual(['lisbon', 'tokyo', 'london']);
    expect(inAccount(cloud, 'board-web')).toContain('london');
  });

  it('says so, and sends the new city when there is room again', async () => {
    const { cloud, browser, tab, comeBack } = await noRoomFor(KEYS.board);
    tab.board.change((b) => addCity(b, city('london')));
    await settle();
    expect(tab.state().sync).toBe('failed');
    expect(tab.account.hasUnsentChanges()).toBe(true);
    expect(inAccount(cloud, 'board-web')).not.toContain('london');
    browser.refused.clear();
    await comeBack(tab);
    expect(tab.state().sync).toBe('idle');
    expect(tab.board.getState().unsaved).toBe(false);
    expect(inAccount(cloud, 'board-web')).toContain('london');
  });

  it('keeps showing the theme that was just chosen, without sending it', async () => {
    const { cloud, tab } = await noRoomFor(KEYS.preferences);
    tab.preferences.change({ theme: 'dark' });
    await settle();
    expect(tab.preferences.getState().theme).toBe('dark');
    expect(inAccount(cloud, 'preferences-web')).not.toContain('dark');
  });

  it('saves and sends the settings when there is room again', async () => {
    const { cloud, browser, tab, comeBack } = await noRoomFor(KEYS.preferences);
    tab.preferences.change({ theme: 'dark' });
    await settle();
    expect(tab.state().sync).toBe('failed');
    browser.refused.clear();
    await comeBack(tab);
    expect(tab.state().sync).toBe('idle');
    expect(browser.json(KEYS.preferences)).toMatchObject({ theme: 'dark' });
    expect(inAccount(cloud, 'preferences-web')).toContain('dark');
  });

  it('does not send what it could not write down that it sent', async () => {
    const { cloud, browser, tab, comeBack } = await noRoomFor(KEYS.synced);
    tab.wire.log.length = 0;
    tab.board.change((b) => addCity(b, city('london')));
    await settle();
    expect(tab.state().sync).toBe('failed');
    expect(tab.wire.log).toEqual([]);
    tab.board.change((b) => removeCity(b, 'london'));
    await comeBack(tab);
    expect(tab.cities()).toEqual(['lisbon', 'tokyo']);
    expect(inAccount(cloud, 'board-web')).not.toContain('london');
    browser.refused.clear();
    await comeBack(tab);
    expect(tab.state().sync).toBe('idle');
  });

  it('lets nobody in without writing down whose board it is', async () => {
    const cloud = createCloud();
    cloud.put('ana', 'board-web', { version: 1, value: board('lisbon', 'tokyo') });
    const browser = createBrowser();
    browser.refused.add(KEYS.synced);
    const tab = browser.openTab(cloud);
    await tab.account.signIn();
    expect(tab.state()).toMatchObject({ status: 'signed-out', problem: 'unknown' });
    expect(tab.cities()).toEqual(['sao-paulo']);
    // Otherwise the next person would find the board of Ana, and take it along.
    tab.wire.window = bruno;
    await tab.account.signIn();
    expect(cloud.get('bruno', 'board-web')).toBeNull();
  });

  it('leaves the board alone when it cannot write down what would leave it', async () => {
    const cloud = createCloud();
    cloud.put('ana', 'board-web', { version: 1, value: board('lisbon') });
    const browser = createBrowser();
    const tab = browser.openTab(cloud);
    tab.board.change((b) => addCity(b, city('tokyo')));
    browser.refused.add(KEYS.leftovers);
    await tab.account.signIn();
    expect(tab.cities()).toEqual(['sao-paulo', 'tokyo']);
    expect(tab.state()).toMatchObject({ sync: 'failed', leftovers: [] });
  });

  it('does not pretend that somebody signed in', async () => {
    const browser = createBrowser();
    const tab = browser.openTab(createCloud());
    browser.refused.add(KEYS.account);
    await tab.account.signIn();
    expect(tab.state()).toMatchObject({ status: 'signed-out', problem: 'unknown' });
    expect(tab.wire.log.at(-1)).toBe('sign-out');
  });
});
