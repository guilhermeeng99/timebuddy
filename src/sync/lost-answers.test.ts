import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addCity, removeCity, renameCity } from '../board/board';
import { KEYS } from '../storage/storage';
import { board, city, createBrowser, keys, settle, type Tab } from './fixtures/browser';
import { createCloud } from './fixtures/memory-cloud';
import { RemoteError } from './remote';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

async function twoDevices(...codes: string[]) {
  const cloud = createCloud();
  cloud.put('ana', 'board-web', { version: 1, value: board('sao-paulo', ...codes) });
  const browser = createBrowser();
  const here = browser.openTab(cloud);
  const there = createBrowser().openTab(cloud);
  await here.account.signIn();
  await there.account.signIn();
  return { cloud, browser, here, there };
}

const inAccount = (cloud: ReturnType<typeof createCloud>) => {
  const document = cloud.get('ana', 'board-web') as { value: ReturnType<typeof board> } | null;
  return keys(document?.value ?? null);
};

/** The change reaches the account, but this device never hears about it. */
async function changeUnheard(tab: Tab, change: Parameters<Tab['board']['change']>[0]) {
  tab.wire.loseAnswer = true;
  tab.board.change(change);
  await settle();
  tab.wire.loseAnswer = false;
  tab.wire.offline = true;
}

describe('an answer that never came, with a write of another device on top', () => {
  it('does not bring back a city removed since', async () => {
    const { cloud, here, there } = await twoDevices('lisbon');
    await changeUnheard(here, (b) => addCity(b, city('london')));
    here.board.change((b) => removeCity(b, 'london'));
    await there.is('online');
    there.board.change((b) => addCity(b, city('tokyo')));
    await settle();
    expect(inAccount(cloud)).toContain('london');
    await here.is('online');
    expect(here.cities()).toEqual(['sao-paulo', 'lisbon', 'tokyo']);
    expect(inAccount(cloud)).toEqual(here.cities());
  });

  it('does not lose a city that was put back with Undo', async () => {
    const { cloud, here, there } = await twoDevices('lisbon', 'london');
    await changeUnheard(here, (b) => removeCity(b, 'london'));
    here.board.change((b) => addCity(b, city('london')));
    await there.is('online');
    there.board.change((b) => addCity(b, city('tokyo')));
    await settle();
    expect(inAccount(cloud)).not.toContain('london');
    await here.is('online');
    expect(here.cities()?.toSorted()).toEqual(['lisbon', 'london', 'sao-paulo', 'tokyo']);
    expect(inAccount(cloud)).toEqual(here.cities());
  });

  it('is not taken for a write that landed when it did not', async () => {
    const { cloud, here, there } = await twoDevices('lisbon');
    here.wire.offline = true;
    here.board.change((b) => addCity(b, city('london')));
    await settle();
    // The same city, added by hand on the other device, belongs to both of them.
    there.board.change((b) => addCity(addCity(b, city('london')), city('tokyo')));
    await settle();
    await here.is('online');
    expect(here.cities()).toEqual(['sao-paulo', 'lisbon', 'london', 'tokyo']);
    expect(inAccount(cloud)).toEqual(here.cities());
  });
});

describe('the answer to the first upload', () => {
  it('can be lost without undoing what the person did next', async () => {
    const cloud = createCloud();
    const tab = createBrowser().openTab(cloud);
    tab.board.change((b) => addCity(addCity(b, city('lisbon')), city('london')));
    tab.wire.onAnswer = (request) => {
      if (request === 'write board-web') throw new RemoteError('offline');
    };
    await tab.account.signIn();
    expect(tab.state().sync).toBe('offline');
    expect(inAccount(cloud)).toEqual(['sao-paulo', 'lisbon', 'london']);
    tab.wire.onAnswer = null;
    tab.board.change((b) => renameCity(removeCity(b, 'london'), 'lisbon', 'Bia'));
    await settle();
    expect(tab.cities()).toEqual(['sao-paulo', 'lisbon']);
    expect(tab.board.getState().board.cities[0]).toMatchObject({ nickname: 'Bia' });
    expect(inAccount(cloud)).toEqual(['sao-paulo', 'lisbon']);
    expect(tab.state().leftovers).toEqual([]);
  });
});

describe('a write that lands long after the app gave up on it', () => {
  it('does not bring back a city removed since', async () => {
    const { cloud, here } = await twoDevices('lisbon');
    const stuck = here.wire.holdNextWrite();
    here.board.change((b) => addCity(b, city('london')));
    await settle();
    expect(here.state().sync).toBe('offline');
    here.board.change((b) => removeCity(b, 'london'));
    // The account is read, and has not seen the write yet.
    here.wire.onRequest = (request) => {
      if (request.startsWith('write')) throw new RemoteError('offline');
    };
    await here.is('online');
    here.wire.onRequest = null;
    stuck.land();
    expect(inAccount(cloud)).toContain('london');
    await here.is('online');
    expect(here.cities()).toEqual(['sao-paulo', 'lisbon']);
    expect(inAccount(cloud)).toEqual(['sao-paulo', 'lisbon']);
  });

  it('cannot land any more once a newer write did', async () => {
    const { cloud, browser, here } = await twoDevices('lisbon');
    const stuck = here.wire.holdNextWrite();
    here.board.change((b) => addCity(b, city('london')));
    await settle();
    here.board.change((b) => removeCity(b, 'london'));
    await settle();
    expect(here.state().sync).toBe('idle');
    stuck.land();
    await here.is('online');
    expect(inAccount(cloud)).toEqual(['sao-paulo', 'lisbon']);
    expect(browser.json(KEYS.synced)).toMatchObject({ board: { sent: [] } });
  });
});
