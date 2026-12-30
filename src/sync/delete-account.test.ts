import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addCity } from '../board/board';
import { KEYS } from '../storage/storage';
import { board, city, createBrowser, createGate, settle } from './fixtures/browser';
import { ana, createCloud } from './fixtures/memory-cloud';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

async function signedIn() {
  const cloud = createCloud();
  cloud.put('ana', 'board', { homeZoneId: 'Europe/Lisbon', locations: [], revision: 2 });
  cloud.put('ana', 'preferences', { themeMode: 'dark', revision: 2 });
  cloud.documents.set('users/ana', { name: 'Ana' });
  cloud.put('bruno', 'board-web', { version: 1, value: board('tokyo') });
  const browser = createBrowser({ theme: 'dark' });
  const tab = browser.openTab(cloud);
  await tab.account.start();
  await tab.account.signIn();
  tab.board.change((b) => addCity(b, city('london')));
  await settle();
  // Long enough for Google to ask again who is there.
  await vi.advanceTimersByTimeAsync(10 * 60_000);
  tab.wire.log.length = 0;
  return { cloud, browser, tab };
}

const documentsOfAna = (cloud: ReturnType<typeof createCloud>) =>
  [...cloud.documents.keys()].filter((path) => path.includes('ana'));

describe('deleting the account', () => {
  it('removes every document, then the login, then what is here', async () => {
    const { cloud, browser, tab } = await signedIn();
    expect(documentsOfAna(cloud)).toHaveLength(5);
    await tab.account.deleteAccount();
    expect(tab.wire.log).toEqual(['window', 'delete-documents', 'delete-login']);
    expect(documentsOfAna(cloud)).toEqual([]);
    expect(cloud.logins.has('ana')).toBe(false);
    expect(cloud.get('bruno', 'board-web')).not.toBeNull();
    expect(tab.state()).toMatchObject({ status: 'signed-out', user: null, problem: null });
    expect(tab.cities()).toEqual(['sao-paulo']);
    expect(Object.keys(browser.values()).toSorted()).toEqual(['theme', KEYS.account]);
    await settle();
    expect(documentsOfAna(cloud)).toEqual([]);
  });

  it('opens the window right in the click, before anything is deleted', async () => {
    const { tab } = await signedIn();
    void tab.account.deleteAccount();
    expect(tab.wire.log).toEqual(['window']);
  });

  it('does not ask again right after signing in', async () => {
    const cloud = createCloud();
    const tab = createBrowser().openTab(cloud);
    await tab.account.signIn();
    await tab.account.deleteAccount();
    expect(tab.wire.log.filter((line) => line === 'window')).toHaveLength(1);
    expect(cloud.logins.has('ana')).toBe(false);
  });

  it('asks again when Firebase still wants a recent login', async () => {
    const cloud = createCloud();
    const tab = createBrowser().openTab(cloud);
    await tab.account.signIn();
    tab.wire.recentLogin = false;
    tab.wire.log.length = 0;
    await tab.account.deleteAccount();
    expect(tab.wire.log).toEqual(['delete-documents', 'delete-login', 'window', 'delete-login']);
    expect(cloud.logins.has('ana')).toBe(false);
    expect(tab.state().status).toBe('signed-out');
  });

  it('asks first at the next click when that late window was blocked', async () => {
    const cloud = createCloud();
    const tab = createBrowser().openTab(cloud);
    tab.board.change((b) => addCity(b, city('london')));
    await tab.account.signIn();
    tab.wire.recentLogin = false;
    tab.wire.window = 'popup-blocked';
    await tab.account.deleteAccount();
    expect(tab.state()).toMatchObject({ status: 'signed-in', problem: 'popup-blocked' });
    expect(tab.cities()).toEqual(['sao-paulo', 'london']);
    tab.wire.window = ana;
    tab.wire.log.length = 0;
    await tab.account.deleteAccount();
    expect(tab.wire.log).toEqual(['window', 'delete-documents', 'delete-login']);
    expect(tab.state()).toMatchObject({ status: 'signed-out', problem: null });
    expect(documentsOfAna(cloud)).toEqual([]);
  });

  it.each(['popup-closed', 'popup-blocked', 'needs-recent-login'] as const)(
    'deletes nothing when the window ends in %s',
    async (problem) => {
      const { cloud, tab } = await signedIn();
      tab.wire.window = problem;
      await tab.account.deleteAccount();
      expect(tab.state()).toMatchObject({ status: 'signed-in', problem });
      expect(documentsOfAna(cloud)).toHaveLength(5);
      expect(tab.cities()).toContain('london');
    },
  );

  it('deletes nothing offline', async () => {
    const { cloud, tab } = await signedIn();
    tab.wire.offline = true;
    await tab.account.deleteAccount();
    expect(tab.state()).toMatchObject({ status: 'signed-in', problem: 'offline', sync: 'idle' });
    expect(cloud.logins.has('ana')).toBe(true);
    expect(documentsOfAna(cloud)).toHaveLength(5);
  });

  it('never leaves the data behind a login that is gone', async () => {
    const { cloud, tab } = await signedIn();
    // The documents go, and then the connection falls: the login stays.
    tab.wire.onRequest = (request) => {
      if (request === 'delete-login') throw new Error('connection lost');
    };
    await tab.account.deleteAccount();
    expect(tab.state()).toMatchObject({ status: 'signed-in', problem: 'unknown' });
    expect(cloud.logins.has('ana')).toBe(true);
    // Trying again finishes it.
    tab.wire.onRequest = null;
    await tab.account.deleteAccount();
    expect(cloud.logins.has('ana')).toBe(false);
    expect(documentsOfAna(cloud)).toEqual([]);
  });

  it('does not send the data again by itself when it stopped halfway', async () => {
    const { cloud, browser, tab } = await signedIn();
    tab.wire.onRequest = (request) => {
      if (request === 'delete-login') throw new Error('connection lost');
    };
    await tab.account.deleteAccount();
    await vi.advanceTimersByTimeAsync(61_000);
    await tab.is('visible');
    await tab.is('hidden');
    // Not even after a reload.
    const again = browser.openTab(cloud, { user: ana });
    await again.account.start();
    await settle();
    expect(documentsOfAna(cloud)).toEqual([]);
    expect(again.cities()).toContain('london');
    // Going on with the app is a change of mind.
    again.board.change((b) => addCity(b, city('tokyo')));
    await settle();
    expect(documentsOfAna(cloud)).toEqual(['users/ana/settings/board-web']);
  });

  it('waits for a write on its way, which would bring data back', async () => {
    const { cloud, tab } = await signedIn();
    const gate = createGate();
    tab.wire.onRequest = (request) => (request === 'write board-web' ? gate.closed : undefined);
    tab.board.change((b) => addCity(b, city('tokyo')));
    await settle();
    const deleting = tab.account.deleteAccount();
    await vi.advanceTimersByTimeAsync(100);
    expect(tab.wire.log).not.toContain('delete-documents');
    gate.open();
    await deleting;
    expect(documentsOfAna(cloud)).toEqual([]);
  });

  it('is noticed by another device, which does not write the data again', async () => {
    const { cloud, tab } = await signedIn();
    const phone = createBrowser().openTab(cloud);
    await phone.account.signIn();
    await tab.account.deleteAccount();
    phone.wire.user = ana;
    phone.board.change((b) => addCity(b, city('sydney')));
    await settle();
    expect(phone.state().status).toBe('signed-out');
    expect(phone.cities()).toContain('sydney');
    expect(documentsOfAna(cloud)).toEqual([]);
  });

  it('is noticed by a device that never had that document to miss', async () => {
    const { cloud, tab } = await signedIn();
    for (const path of documentsOfAna(cloud)) cloud.documents.delete(path);
    const phone = createBrowser().openTab(cloud);
    const tablet = createBrowser().openTab(cloud);
    await phone.account.signIn();
    await tablet.account.signIn();
    await tab.account.deleteAccount();
    phone.wire.user = ana;
    tablet.wire.user = ana;
    phone.preferences.change({ theme: 'dark' });
    tablet.board.change((b) => addCity(b, city('sydney')));
    await settle();
    expect(documentsOfAna(cloud)).toEqual([]);
    expect(phone.state().status).toBe('signed-out');
    expect(tablet.state().status).toBe('signed-out');
    expect(tablet.cities()).toContain('sydney');
  });

  it('lets the same person go on when they sign in again on another device', async () => {
    const { cloud, tab } = await signedIn();
    const phone = createBrowser().openTab(cloud);
    await phone.account.signIn();
    await tab.account.deleteAccount();
    phone.wire.user = ana;
    await phone.is('online');
    expect(phone.state().status).toBe('signed-out');
    phone.board.change((b) => addCity(b, city('sydney')));
    const before = phone.cities();
    // Firebase gives a new id to a login that is created again.
    phone.wire.window = { ...ana, uid: 'ana-again' };
    await phone.account.signIn();
    expect(phone.cities()).toEqual(before);
    expect(phone.state().leftovers).toEqual([]);
    expect(cloud.get('ana-again', 'board-web')).toMatchObject({
      value: board('lisbon', 'london', 'sydney'),
    });
  });

  it('only cleans this browser when the login was already gone', async () => {
    const { cloud, tab } = await signedIn();
    cloud.logins.delete('ana');
    for (const path of documentsOfAna(cloud)) cloud.documents.delete(path);
    await tab.account.deleteAccount();
    expect(tab.state()).toMatchObject({ status: 'signed-out', problem: null });
    expect(tab.cities()).toEqual(['sao-paulo']);
  });
});
