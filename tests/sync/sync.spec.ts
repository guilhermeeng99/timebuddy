import { randomUUID } from 'node:crypto';
import { type Browser, test as base, expect, type Page } from '@playwright/test';
import flutterStorage from '../../src/board/fixtures/flutter-storage.json' with { type: 'json' };
import { get, logins, put } from './emulators';

/** What the real SDK would only reach by leaving the emulators. */
const PRODUCTION =
  /^https:..[^/]*((identitytoolkit|securetoken|firestore|www)\.googleapis\.com|firebaseapp\.com|web\.app)\//;
/** Decoration of the emulator's window. Without it the tests are faster. */
const DECORATION = /unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com/;

/** New people in every test, so the tests can run at the same time. */
const test = base.extend<{ ana: string; bruno: string }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright reads the names from here.
  ana: ({}, use) => use(`ana-${randomUUID()}@example.com`),
  // biome-ignore lint/correctness/noEmptyPattern: the same.
  bruno: ({}, use) => use(`bruno-${randomUUID()}@example.com`),
});

const escaped: string[] = [];
test.afterEach(() => expect(escaped, 'requests to the real project').toEqual([]));

/** A browser of its own, as another device would be. */
async function openDevice(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  await context.route(DECORATION, (route) => route.abort());
  await context.route(PRODUCTION, (route) => {
    escaped.push(route.request().url());
    return route.abort();
  });
  const page = await context.newPage();
  await page.goto('/');
  return page;
}

/** Clicks, and chooses somebody in the window that opens. */
async function choose(page: Page, button: 'Sign in' | 'Delete account', email: string) {
  const opening = page.waitForEvent('popup');
  await page.getByRole('button', { name: button }).click();
  const popup = await opening;
  // Both the list and the form are written by the script of the window.
  await popup.locator('.js-new-account').waitFor();
  const known = popup.locator('.js-reuse-account', { hasText: email });
  if (await known.count()) return known.click();
  await popup.locator('.js-new-account').click();
  await popup.locator('#email-input').fill(email);
  await popup.locator('#display-name-input').fill(email.split('@')[0] ?? '');
  await popup.locator('#sign-in').click();
}

const state = (page: Page) => page.evaluate(() => window.app.state());
const cities = (page: Page) => page.evaluate(() => window.app.cities());
const add = (page: Page, code: string) => page.evaluate((c) => window.app.add(c), code);

async function signIn(page: Page, email: string): Promise<string> {
  await choose(page, 'Sign in', email);
  await expect.poll(() => state(page)).toMatchObject({ status: 'signed-in', sync: 'idle' });
  return page.evaluate(() => JSON.parse(localStorage.getItem('timebuddy.account') ?? '{}').uid);
}

/** Waits until this device and the account agree. */
const settled = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(() => [window.app.account.hasUnsentChanges(), window.app.state().sync]),
    )
    .toEqual([false, 'idle']);

const comeBack = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('online')));

const flutterBoard = {
  homeZoneId: 'America/Sao_Paulo',
  revision: 3,
  locations: [
    { id: 'a', sortIndex: 0, zoneId: 'Asia/Tokyo', label: 'Tokyo', countryCode: 'JP' },
    { id: 'b', sortIndex: 1, zoneId: 'Europe/London', label: 'London', countryCode: 'GB' },
  ],
};

test('a guest never downloads Firebase', async ({ browser }) => {
  const page = await openDevice(browser);
  await add(page, 'tokyo');
  const asked = await page.evaluate(() =>
    performance.getEntriesByType('resource').map(({ name }) => name),
  );
  expect(asked.filter((name) => /firebase/.test(name))).toEqual([]);
  expect(asked.filter((name) => /src\/sync\/account\.ts/.test(name))).toHaveLength(1);
});

test('signing in sends the board, and a reload finds the session', async ({ browser, ana }) => {
  const page = await openDevice(browser);
  await add(page, 'tokyo');
  const uid = await signIn(page, ana);
  await settled(page);
  const saved = await get(`users/${uid}/settings/board-web`);
  expect(saved).toMatchObject({
    version: { integerValue: expect.stringMatching(/^[1-9]\d*$/) },
    updatedAt: { timestampValue: expect.any(String) },
  });
  expect(JSON.stringify(saved)).toContain('Asia/Tokyo');

  await page.reload();
  await expect
    .poll(() => state(page))
    .toMatchObject({
      status: 'signed-in',
      user: { name: ana.split('@')[0], email: ana },
      sync: 'idle',
    });
  expect(await cities(page)).toEqual(['sao-paulo', 'tokyo']);
});

test('two devices end with both cities, one of them offline', async ({ browser, ana }) => {
  const here = await openDevice(browser);
  await add(here, 'tokyo');
  const uid = await signIn(here, ana);
  await settled(here);
  const versionNow = async () => {
    const saved = await get(`users/${uid}/settings/board-web`);
    return Number((saved as { version: { integerValue: string } }).version.integerValue);
  };
  const first = await versionNow();
  const there = await openDevice(browser);
  await signIn(there, ana);
  expect(await cities(there)).toEqual(['sao-paulo', 'tokyo']);

  await here.context().setOffline(true);
  await add(here, 'london');
  await expect.poll(async () => (await state(here)).sync, { timeout: 10_000 }).toBe('offline');
  await add(there, 'sydney');
  await settled(there);
  await here.context().setOffline(false);
  await settled(here);
  await comeBack(there);
  await expect.poll(() => cities(there)).toHaveLength(4);
  expect((await cities(here)).toSorted()).toEqual(['london', 'sao-paulo', 'sydney', 'tokyo']);
  expect(await cities(there)).toEqual(await cities(here));
  // One write for each city, and none that says nothing new.
  expect(await versionNow()).toBe(first + 2);
});

test('a write from an old version is refused, and says what is there', async ({ browser, ana }) => {
  const page = await openDevice(browser);
  const uid = await signIn(page, ana);
  const answers = await page.evaluate(
    (who) =>
      window.app.ask(async (remote) => {
        const write = (version: number, value: string, id: string) =>
          remote.write(who, 'board-web', { version, value, id });
        const nothing = await remote.read(who, 'board-web');
        const first = await write(0, 'here', 'desk/a');
        const { version } = first as { version: number };
        return [
          version,
          nothing,
          first,
          await write(0, 'there', 'phone/b'),
          await write(version, 'there', 'phone/c'),
          await write(version, 'here', 'desk/d'),
          await write(version + 1, 'here', 'desk/e'),
          await remote.read(who, 'board-web'),
        ];
      }),
    uid,
  );
  const [version, ...others] = answers as [number, ...unknown[]];
  const writes = ['desk/a', 'phone/c'];
  expect(others).toEqual([
    null,
    { saved: true, version },
    { saved: false, found: { version, value: 'here', writes: ['desk/a'] } },
    { saved: true, version: version + 1 },
    { saved: false, found: { version: version + 1, value: 'there', writes } },
    { saved: true, version: version + 2 },
    // The last write of each browser, however many there were.
    { version: version + 2, value: 'here', writes: ['phone/c', 'desk/e'] },
  ]);
});

test('two writes at the same instant: exactly one wins', async ({ browser, ana }) => {
  const page = await openDevice(browser);
  const uid = await signIn(page, ana);
  const answers = await page.evaluate(
    (who) =>
      window.app.ask((remote) =>
        Promise.all(
          [1, 2, 3, 4].map((i) =>
            remote.write(who, 'board-web', { version: 0, value: i, id: `${i}/a` }),
          ),
        ),
      ),
    uid,
  );
  const saved = (answers as { saved: boolean }[]).filter((answer) => answer.saved);
  expect(saved).toHaveLength(1);
  expect(await get(`users/${uid}/settings/board-web`)).toMatchObject({
    version: { integerValue: `${(saved[0] as unknown as { version: number }).version}` },
  });
});

test('the Flutter documents are imported once and never touched', async ({ browser, ana }) => {
  const first = await openDevice(browser);
  const uid = await signIn(first, ana);
  await put(`users/${uid}/settings/board`, flutterBoard);
  await put(`users/${uid}/settings/preferences`, { themeMode: 'dark', revision: 2 });
  const before = await get(`users/${uid}/settings/board`);

  const page = await openDevice(browser);
  await signIn(page, ana);
  expect(await cities(page)).toEqual(['sao-paulo', 'tokyo', 'london']);
  expect(await page.evaluate(() => window.app.preferences.getState().theme)).toBe('dark');
  await add(page, 'sydney');
  await settled(page);
  expect(await get(`users/${uid}/settings/board`)).toEqual(before);

  // A Flutter tab left open rewrites its own document.
  await put(`users/${uid}/settings/board`, { ...flutterBoard, locations: [], revision: 9 });
  await comeBack(page);
  await settled(page);
  expect(await cities(page)).toEqual(['sao-paulo', 'tokyo', 'london', 'sydney']);
});

test('the session the Flutter app left in this browser is found', async ({ browser, ana }) => {
  const page = await openDevice(browser);
  const uid = await signIn(page, ana);
  await put(`users/${uid}/settings/board`, flutterBoard);
  // Firebase's own session stays. Around it, only what the Flutter app wrote.
  const { 'flutter.timebuddy.guest.v1': _guest, ...left } = flutterStorage;
  await page.evaluate((values) => {
    localStorage.clear();
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
  }, left);
  await page.reload();
  await expect
    .poll(() => state(page))
    .toMatchObject({ status: 'signed-in', user: { email: ana }, sync: 'idle' });
  expect(await cities(page)).toEqual(['sao-paulo', 'tokyo', 'london']);
  // Vladivostok was only in this browser.
  expect((await state(page)).leftovers.map(({ key }) => key)).toEqual(['vladivostok']);
});

test('nobody reaches the documents of somebody else', async ({ browser, ana, bruno }) => {
  const first = await openDevice(browser);
  await add(first, 'tokyo');
  const uid = await signIn(first, ana);
  await settled(first);
  const second = await openDevice(browser);
  await signIn(second, bruno);
  for (const question of ['read', 'readOld', 'write', 'delete'] as const) {
    const answer = await second.evaluate(
      ([who, what]) =>
        window.app.ask(async (remote) => {
          if (what === 'read') return remote.read(who, 'board-web');
          if (what === 'readOld') return remote.readOld(who, 'board');
          if (what === 'write')
            return remote.write(who, 'board-web', { version: 1, value: {}, id: 'x' });
          return remote.deleteDocuments(who);
        }),
      [uid, question] as const,
    );
    expect(answer, question).toBe('unauthorized');
  }
  expect(await get(`users/${uid}/settings/board-web`)).not.toBeNull();
});

test('signing out offline erases this browser and the session', async ({ browser, ana }) => {
  const page = await openDevice(browser);
  await page.evaluate(() => localStorage.setItem('theme', 'dark'));
  await add(page, 'tokyo');
  await signIn(page, ana);
  await settled(page);
  await page.context().setOffline(true);
  await page.evaluate(() => window.app.account.signOut());
  expect(await state(page)).toMatchObject({ status: 'signed-out', user: null, problem: null });
  expect(await cities(page)).toEqual(['sao-paulo']);
  expect(await page.evaluate(() => Object.keys(localStorage).toSorted())).toEqual([
    'theme',
    'timebuddy.account',
  ]);
  await page.context().setOffline(false);
  await page.reload();
  expect(await state(page)).toMatchObject({ status: 'signed-out' });
  // Firebase itself remembers nobody.
  await page.evaluate(() => window.app.account.prepare());
  expect(await page.evaluate(() => window.app.ask((remote) => remote.session()))).toBeNull();
});

test('deleting the account removes every document and the login', async ({ browser, ana }) => {
  const page = await openDevice(browser);
  await add(page, 'tokyo');
  const uid = await signIn(page, ana);
  await settled(page);
  await page.evaluate(() => window.app.preferences.change({ theme: 'dark' }));
  await settled(page);
  const settings = ['board', 'preferences', 'board-web', 'preferences-web'];
  const paths = [`users/${uid}`, ...settings.map((name) => `users/${uid}/settings/${name}`)];
  await put(`users/${uid}`, { name: 'ana' });
  await put(`users/${uid}/settings/board`, flutterBoard);
  await put(`users/${uid}/settings/preferences`, { themeMode: 'dark' });
  for (const path of paths) expect(await get(path), path).not.toBeNull();

  // Opened again, so it no longer knows when the login was made, and asks.
  await page.reload();
  await expect.poll(() => state(page)).toMatchObject({ status: 'signed-in', sync: 'idle' });
  await choose(page, 'Delete account', ana);
  await expect.poll(async () => (await state(page)).status).toBe('signed-out');
  expect(await state(page)).toMatchObject({ user: null, problem: null });
  for (const path of paths) expect(await get(path), path).toBeNull();
  expect(await logins()).not.toContain(uid);
  expect(await cities(page)).toEqual(['sao-paulo']);
});

test('choosing somebody else in the window deletes nothing', async ({ browser, ana, bruno }) => {
  const page = await openDevice(browser);
  await add(page, 'tokyo');
  const uid = await signIn(page, ana);
  await settled(page);
  await page.reload();
  await expect.poll(() => state(page)).toMatchObject({ status: 'signed-in', sync: 'idle' });
  await choose(page, 'Delete account', bruno);
  await expect.poll(async () => (await state(page)).problem).toBe('needs-recent-login');
  expect(await state(page)).toMatchObject({ status: 'signed-in', user: { email: ana } });
  expect(await get(`users/${uid}/settings/board-web`)).not.toBeNull();
  expect(await logins()).toContain(uid);
});

test('another device notices that the account was deleted', async ({ browser, ana }) => {
  const page = await openDevice(browser);
  await add(page, 'tokyo');
  const uid = await signIn(page, ana);
  await settled(page);
  const phone = await openDevice(browser);
  await signIn(phone, ana);
  await page.getByRole('button', { name: 'Delete account' }).click();
  await expect.poll(async () => (await state(page)).status).toBe('signed-out');
  await add(phone, 'london');
  await expect.poll(async () => (await state(phone)).status).toBe('signed-out');
  expect(await cities(phone)).toEqual(['sao-paulo', 'tokyo', 'london']);
  expect(await get(`users/${uid}/settings/board-web`)).toBeNull();
});

test('a window that is closed or blocked is only a problem to show', async ({ browser }) => {
  const page = await openDevice(browser);
  const opening = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await (await opening).close();
  await expect
    .poll(async () => (await state(page)).problem, { timeout: 15_000 })
    .toBe('popup-closed');
  await page.evaluate(() => {
    window.open = () => null;
  });
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect.poll(async () => (await state(page)).problem).toBe('popup-blocked');
  expect(await state(page)).toMatchObject({ status: 'signed-out', user: null });
});

test('two tabs of the same browser leave together', async ({ browser, ana }) => {
  const page = await openDevice(browser);
  await add(page, 'tokyo');
  await signIn(page, ana);
  await settled(page);
  const other = await page.context().newPage();
  await other.goto('/');
  await expect.poll(() => state(other)).toMatchObject({ status: 'signed-in', sync: 'idle' });
  await page.evaluate(() => window.app.account.signOut());
  await expect.poll(async () => (await state(other)).status).toBe('signed-out');
  expect(await cities(other)).toEqual(['sao-paulo']);
  expect(await other.evaluate(() => localStorage.getItem('timebuddy.board'))).toBeNull();
});
