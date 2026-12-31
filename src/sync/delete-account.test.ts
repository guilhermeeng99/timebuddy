import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addCity, removeCity } from '../board/board';
import { KEYS } from '../storage/storage';
import { board, city, createBrowser, createGate, settle } from './fixtures/browser';
import { ana, bruno, createCloud } from './fixtures/memory-cloud';
import { RemoteError } from './remote';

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
    const deleting = ['delete-documents', 'delete-login'];
    // The documents go once more: another device may have sent its copy meanwhile.
    expect(tab.wire.log).toEqual([...deleting, 'window', ...deleting]);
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
    // The answer may be the only thing that got lost, so it cannot say that all is well.
    expect(tab.state()).toMatchObject({ problem: 'offline', sync: 'only-here', leaving: null });
    expect(cloud.logins.has('ana')).toBe(true);
    expect(documentsOfAna(cloud)).toHaveLength(5);
    tab.wire.offline = false;
    await tab.is('online');
    expect(tab.state()).toMatchObject({ status: 'signed-in', sync: 'idle' });
    expect(tab.account.hasUnsentChanges()).toBe(false);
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

describe('a deletion that stops halfway', () => {
  /** The documents are gone, the login is not, and the board is only here. */
  async function halfway() {
    const all = await signedIn();
    all.tab.wire.onRequest = (request) => {
      if (request === 'delete-login') throw new RemoteError('offline');
    };
    await all.tab.account.deleteAccount();
    all.tab.wire.onRequest = null;
    return all;
  }

  it('says that the board is only here, and asks before signing out', async () => {
    const { tab } = await halfway();
    expect(tab.state()).toMatchObject({ sync: 'only-here', problem: 'offline' });
    expect(await tab.account.signOut()).toBe(false);
    expect(tab.cities()).toEqual(['lisbon', 'london']);
  });

  it('loses no city to another device that sends what it has', async () => {
    const { cloud, tab } = await signedIn();
    const phone = createBrowser().openTab(cloud);
    await phone.account.signIn();
    tab.board.change((b) => removeCity(addCity(b, city('tokyo')), 'london'));
    await settle();
    tab.wire.onRequest = (request) => {
      if (request === 'delete-login') throw new RemoteError('offline');
    };
    await tab.account.deleteAccount();
    tab.wire.onRequest = null;
    // The phone was behind, and finds an account that it has to fill again.
    await phone.is('online');
    expect(cloud.get('ana', 'board-web')).toMatchObject({ value: board('lisbon', 'london') });
    await tab.is('online');
    expect(tab.cities()).toContain('tokyo');
    expect(tab.state().sync).toBe('idle');
    await phone.is('online');
    expect(phone.cities()?.toSorted()).toEqual(['lisbon', 'london', 'tokyo']);
  });

  it('is noticed here when another device finishes it', async () => {
    const { cloud, tab } = await halfway();
    cloud.logins.delete('ana');
    await tab.is('online');
    expect(tab.state().status).toBe('signed-out');
    expect(tab.cities()).toEqual(['lisbon', 'london']);
  });

  it('sends nothing by itself when only the answer got lost', async () => {
    const { cloud, tab } = await signedIn();
    tab.wire.onAnswer = (request) => {
      if (request === 'delete-documents') throw new RemoteError('offline');
    };
    await tab.account.deleteAccount();
    tab.wire.onAnswer = null;
    expect(tab.state().problem).toBe('offline');
    await tab.is('online');
    await settle();
    expect(documentsOfAna(cloud)).toEqual([]);
    expect(tab.state().sync).toBe('only-here');
  });

  it('is not mistaken for the account of before when it is filled again', async () => {
    const { cloud, tab } = await signedIn();
    const phone = createBrowser().openTab(cloud);
    await phone.account.signIn();
    tab.wire.onRequest = (request) => {
      if (request === 'delete-login') throw new RemoteError('offline');
    };
    await tab.account.deleteAccount();
    tab.wire.onRequest = null;
    tab.board.change((b) => addCity(b, city('tokyo')));
    await settle();
    await phone.is('online');
    expect(phone.cities()).toContain('tokyo');
    phone.board.change((b) => addCity(b, city('paris')));
    await settle();
    await tab.is('online');
    expect(tab.cities()?.toSorted()).toEqual(['lisbon', 'london', 'paris', 'tokyo']);
  });
});

describe('somebody who leaves while the account is being deleted', () => {
  it.each(['delete-documents', 'delete-login'])('is not followed after %s', async (step) => {
    const { cloud, browser, tab } = await signedIn();
    const other = browser.openTab(cloud, { user: ana });
    await other.account.start();
    const gate = createGate();
    tab.wire.onRequest = (request) => (request === step ? gate.closed : undefined);
    const deleting = tab.account.deleteAccount();
    await vi.advanceTimersByTimeAsync(100);
    // The same tab does not let go halfway.
    expect(tab.state().leaving).toBe('deleting');
    expect(await tab.account.signOut({ losingChanges: true })).toBe(false);
    await other.account.signOut({ losingChanges: true });
    other.wire.window = bruno;
    await other.account.signIn();
    await vi.advanceTimersByTimeAsync(100);
    // Firebase has one person for all the tabs.
    tab.wire.user = bruno;
    gate.open();
    await deleting;
    await settle();
    expect(cloud.logins.has('bruno')).toBe(true);
    expect(cloud.get('bruno', 'board-web')).not.toBeNull();
    expect(other.state()).toMatchObject({ status: 'signed-in', user: { name: 'Bruno' } });
    expect(other.cities()).toEqual(['tokyo']);
    // And the button of this tab still works.
    tab.wire.onRequest = null;
    tab.wire.window = bruno;
    await tab.account.signIn();
    expect(tab.state()).toMatchObject({ status: 'signed-in', user: { name: 'Bruno' } });
  });

  it('may have somebody else here by the time the last answer comes', async () => {
    const { browser, cloud, tab } = await signedIn();
    const other = browser.openTab(cloud, { user: ana });
    await other.account.start();
    const gate = createGate();
    tab.wire.onAnswer = (request) => (request === 'delete-login' ? gate.closed : undefined);
    const deleting = tab.account.deleteAccount();
    await vi.advanceTimersByTimeAsync(100);
    await other.account.signOut({ losingChanges: true });
    other.wire.window = bruno;
    await other.account.signIn();
    gate.open();
    await deleting;
    await settle();
    expect(cloud.logins.has('ana')).toBe(false);
    expect(other.state()).toMatchObject({ status: 'signed-in', user: { name: 'Bruno' } });
    expect(other.cities()).toEqual(['tokyo']);
  });

  it('keeps the login when they come back before it was removed', async () => {
    const { browser, cloud, tab } = await signedIn();
    const other = browser.openTab(cloud, { user: ana });
    await other.account.start();
    const gate = createGate();
    tab.wire.onRequest = (request) => (request === 'delete-documents' ? gate.closed : undefined);
    const deleting = tab.account.deleteAccount();
    await vi.advanceTimersByTimeAsync(100);
    await other.account.signOut({ losingChanges: true });
    await other.account.signIn();
    gate.open();
    await deleting;
    expect(cloud.logins.has('ana')).toBe(true);
    expect(other.state()).toMatchObject({ status: 'signed-in', user: { name: 'Ana' } });
  });

  it('is told that nothing was deleted, and can sign in again', async () => {
    const { cloud, browser, tab } = await signedIn();
    const other = browser.openTab(cloud, { user: ana });
    await other.account.start();
    const gate = createGate();
    tab.wire.onWindow = () => gate.closed;
    const deleting = tab.account.deleteAccount();
    await other.account.signOut();
    await vi.advanceTimersByTimeAsync(100);
    gate.open();
    await deleting;
    expect(tab.state()).toMatchObject({ status: 'signed-out', problem: 'needs-recent-login' });
    expect(documentsOfAna(cloud)).toHaveLength(5);
    await tab.account.signIn();
    expect(tab.state()).toMatchObject({ status: 'signed-in', user: { name: 'Ana' } });
    expect(tab.cities()).toEqual(['lisbon', 'london']);
  });
});

it('removes what another device sent while Google was asking again', async () => {
  const { cloud, tab } = await signedIn();
  const phone = createBrowser().openTab(cloud);
  await phone.account.signIn();
  tab.wire.window = ana;
  await tab.account.deleteAccount();
  // Once more from the start, now with Google asking in the middle.
  cloud.logins.add('ana');
  await tab.account.signIn();
  tab.board.change((b) => addCity(b, city('paris')));
  await settle();
  tab.wire.recentLogin = false;
  const gate = createGate();
  tab.wire.onWindow = () => gate.closed;
  const deleting = tab.account.deleteAccount();
  await vi.advanceTimersByTimeAsync(100);
  phone.wire.user = ana;
  phone.board.change((b) => addCity(b, city('sydney')));
  await settle();
  expect(documentsOfAna(cloud)).not.toEqual([]);
  gate.open();
  await deleting;
  expect(documentsOfAna(cloud)).toEqual([]);
  expect(cloud.logins.has('ana')).toBe(false);
});
