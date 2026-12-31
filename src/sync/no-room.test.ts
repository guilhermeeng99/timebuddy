import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addCity, CITY_LIMIT, removeCity } from '../board/board';
import { cities } from '../cities/catalog';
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
    expect(tab.cities()).toEqual(['lisbon', 'tokyo']);
    expect(tab.state().sync).toBe('no-room');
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
    expect(tab.state().sync).toBe('no-room');
    expect(tab.account.hasUnsentChanges()).toBe(true);
    expect(inAccount(cloud, 'board-web')).not.toContain('london');
    browser.refused.clear();
    await comeBack(tab);
    expect(tab.state().sync).toBe('idle');
    expect(tab.board.getState().unsaved).toBe(false);
    expect(inAccount(cloud, 'board-web')).toContain('london');
  });

  it('still lets a waiting city be added', async () => {
    const cloud = createCloud();
    cloud.put('ana', 'board-web', { version: 1, value: board('lisbon') });
    const browser = createBrowser();
    const tab = browser.openTab(cloud);
    tab.board.change((b) => addCity(addCity(b, city('london')), city('paris')));
    await tab.account.start();
    await tab.account.signIn();
    const waiting = () => tab.state().leftovers.map(({ key }) => key);
    expect(waiting()).toEqual(['sao-paulo', 'london', 'paris']);
    browser.refused.add(KEYS.leftovers);
    tab.board.change((b) => addCity(b, city('london')));
    expect(tab.cities()).toEqual(['lisbon', 'london']);
    expect(waiting()).toEqual(['sao-paulo', 'paris']);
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
    expect(tab.state().sync).toBe('no-room');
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
    expect(tab.state().sync).toBe('no-room');
    expect(tab.wire.log).toEqual([]);
    tab.board.change((b) => removeCity(b, 'london'));
    await comeBack(tab);
    expect(tab.cities()).toEqual(['lisbon', 'tokyo']);
    expect(inAccount(cloud, 'board-web')).not.toContain('london');
    browser.refused.clear();
    await comeBack(tab);
    expect(tab.state().sync).toBe('idle');
  });

  it('does not take news that it cannot write down as agreed', async () => {
    const { cloud, browser, tab, comeBack } = await noRoomFor(KEYS.synced);
    const desk = createBrowser().openTab(cloud);
    await desk.account.signIn();
    desk.board.change((b) => addCity(b, city('london')));
    await settle();
    await comeBack(tab);
    expect(tab.cities()).toEqual(['lisbon', 'tokyo']);
    expect(tab.state().sync).toBe('no-room');
    // Otherwise London, removed there, would look like a city that was added here.
    desk.board.change((b) => removeCity(b, 'london'));
    await settle();
    browser.refused.clear();
    await comeBack(tab);
    await comeBack(desk);
    expect(tab.cities()).toEqual(['lisbon', 'tokyo']);
    expect(desk.cities()).toEqual(['lisbon', 'tokyo']);
    expect(inAccount(cloud, 'board-web')).not.toContain('london');
  });

  it('does not go on trying every other second', async () => {
    const { cloud, browser, tab } = await noRoomFor(KEYS.leftovers);
    browser.refused.clear();
    const desk = createBrowser().openTab(cloud);
    await desk.account.signIn();
    desk.board.change((b) => addCity(b, city('london')));
    await settle();
    tab.board.change((b) => addCity(b, city('paris')));
    browser.refused.add(KEYS.board);
    tab.wire.log.length = 0;
    await vi.advanceTimersByTimeAsync(300_000);
    expect(tab.state().sync).toBe('no-room');
    expect(tab.wire.log.filter((line) => line.startsWith('write'))).toHaveLength(1);
  });

  it('saves and sends a board that was never saved, once there is room', async () => {
    const cloud = createCloud();
    const browser = createBrowser();
    const tab = browser.openTab(cloud);
    await tab.account.signIn();
    browser.refused.add(KEYS.board);
    tab.board.change((b) => addCity(b, city('london')));
    await settle();
    expect(tab.state().sync).toBe('no-room');
    browser.refused.clear();
    await vi.advanceTimersByTimeAsync(600_000);
    await tab.is('visible');
    await settle();
    expect(tab.state().sync).toBe('idle');
    expect(tab.board.getState().unsaved).toBe(false);
    expect(inAccount(cloud, 'board-web')).toContain('london');
  });

  it('does not count on a home that it could not keep', async () => {
    const cloud = createCloud();
    // The board of somebody who has just arrived, the same that this browser would show.
    cloud.put('ana', 'board-web', { version: 1, value: board('sao-paulo') });
    const browser = createBrowser();
    browser.refused.add(KEYS.board);
    const tab = browser.openTab(cloud);
    await tab.account.signIn();
    expect(tab.state().sync).toBe('no-room');
  });

  it('keeps a full board when what would leave it cannot be written down', async () => {
    const codes = cities.map(({ code }) => code).filter((code) => code !== 'sao-paulo');
    const [mine = '', theirs = '', ...others] = codes.slice(0, CITY_LIMIT + 1);
    const cloud = createCloud();
    cloud.put('ana', 'board-web', { version: 1, value: board('sao-paulo', ...others) });
    const browser = createBrowser();
    const tab = browser.openTab(cloud);
    await tab.account.signIn();
    tab.wire.offline = true;
    tab.board.change((b) => addCity(b, city(mine)));
    await settle();
    cloud.put('ana', 'board-web', { version: 2, value: board('sao-paulo', ...others, theirs) });
    browser.refused.add(KEYS.leftovers);
    await tab.is('online');
    expect(tab.cities()).toContain(mine);
    expect(tab.state()).toMatchObject({ sync: 'no-room', leftovers: [] });
    browser.refused.clear();
    await vi.advanceTimersByTimeAsync(600_000);
    await tab.is('visible');
    await settle();
    const all = [...(tab.cities() ?? []), ...tab.state().leftovers.map(({ key }) => key)];
    expect(all.toSorted()).toEqual(['sao-paulo', mine, theirs, ...others].toSorted());
  });

  it('lets nobody in without writing down whose board it is', async () => {
    const cloud = createCloud();
    cloud.put('ana', 'board-web', { version: 1, value: board('lisbon', 'tokyo') });
    const browser = createBrowser();
    browser.refused.add(KEYS.synced);
    const tab = browser.openTab(cloud);
    await tab.account.signIn();
    expect(tab.state()).toMatchObject({ status: 'signed-out', problem: 'no-room' });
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
    expect(tab.state()).toMatchObject({ sync: 'no-room', leftovers: [] });
  });

  it('does not pretend that somebody signed in', async () => {
    const browser = createBrowser();
    const tab = browser.openTab(createCloud());
    browser.refused.add(KEYS.account);
    await tab.account.signIn();
    expect(tab.state()).toMatchObject({ status: 'signed-out', problem: 'no-room' });
    expect(tab.wire.log.at(-1)).toBe('sign-out');
  });
});
