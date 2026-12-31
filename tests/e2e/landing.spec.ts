import type { Page } from '@playwright/test';
import { expect, expectAccessible, expectNoSidewaysScroll, isLost, test } from './open-page';

// 12:37 in São Paulo, 15:37 in Lisbon, 18:37 in Nairobi and 21:07 in Mumbai.
const NOW = new Date('2026-12-30T15:37:20Z');

const EDITIONS = [
  {
    path: './',
    language: 'en',
    locale: 'en-GB',
    app: './app/',
    title: 'When can everyone talk?',
    names: ['You', 'Lisbon', 'Nairobi', 'Mumbai'],
    answer: 'Everyone can talk between 08:00 and 09:30, your time.',
    other: { language: 'pt-BR', link: 'Português', address: /\/timebuddy\/pt\/$/ },
  },
  {
    path: 'pt/',
    language: 'pt-BR',
    locale: 'pt-BR',
    app: '../app/',
    title: 'Que hora é boa para todo mundo?',
    names: ['Você', 'Lisboa', 'Nairóbi', 'Mumbai'],
    answer: 'Dá para falar com todo mundo entre 08:00 e 09:30, no seu horário.',
    other: { language: 'en', link: 'English', address: /\/timebuddy\/$/ },
  },
] as const;

/** Where a piece of a row is drawn, in hours since the row's midnight. */
const hourOf = (page: Page, row: number, dot: string) =>
  page
    .locator('#board li')
    .nth(row)
    .locator(dot)
    .evaluate((element) => {
      const track = element.parentElement?.getBoundingClientRect();
      const { left, width } = element.getBoundingClientRect();
      return track ? ((left + width / 2 - track.left) / track.width) * 24 : Number.NaN;
    });

for (const edition of EDITIONS) {
  test.describe(`the ${edition.language} page`, () => {
    test.use({ timezoneId: 'America/Sao_Paulo', locale: edition.locale });

    test.beforeEach(async ({ page }) => {
      await page.clock.setFixedTime(NOW);
    });

    test('shows the hours of now, with the half-hour zone half a step aside', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(edition.path);
      const rows = page.locator('#board li');
      await expect(rows.locator('strong')).toHaveText([...edition.names]);
      await expect(rows.locator('time')).toHaveText(['12:37', '15:37', '18:37', '21:07']);
      await expect(rows.locator('.marked')).toHaveText(['12', '15', '18', '21']);
      await expect(page.locator('.answer')).toHaveText(edition.answer);
      expect(await hourOf(page, 0, '.marked')).toBeCloseTo(12.5, 1);
      expect(await hourOf(page, 0, '.now')).toBeCloseTo(12 + 37 / 60, 1);
      expect(await hourOf(page, 3, '.marked')).toBeCloseTo(13, 1);
    });

    test('leads to the app', async ({ page }) => {
      await page.goto(edition.path);
      const links = page.locator('a[href*="app/"]');
      await expect(links).toHaveCount(3);
      for (const link of await links.all()) await expect(link).toHaveAttribute('href', edition.app);
      await links.nth(1).click();
      await expect(page).toHaveURL(/\/timebuddy\/app\/$/);
    });

    test('leads to the other language', async ({ page }) => {
      await page.goto(edition.path);
      const link = page.getByRole('banner').getByRole('link', { name: edition.other.link });
      await expect(link).toHaveAttribute('hreflang', edition.other.language);
      await link.click();
      await expect(page).toHaveURL(edition.other.address);
      await expect(page.locator('html')).toHaveAttribute('lang', edition.other.language);
    });

    test('tells search engines about both languages', async ({ page, request }) => {
      await page.goto(edition.path);
      const home = 'https://guilhermeeng99.github.io/timebuddy/';
      const alternate = (language: string) =>
        page.locator(`link[rel="alternate"][hreflang="${language}"]`);
      await expect(alternate('en')).toHaveAttribute('href', home);
      await expect(alternate('x-default')).toHaveAttribute('href', home);
      await expect(alternate('pt-BR')).toHaveAttribute('href', `${home}pt/`);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        edition.language === 'en' ? home : `${home}pt/`,
      );
      const image = page.locator('meta[property="og:image"]');
      const address = (await image.getAttribute('content')) ?? '';
      const name = address.replace(home, '');
      expect((await request.get(name)).headers()['content-type']).toBe('image/png');
    });

    test('has no accessibility problem', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(edition.path);
      await expect(page.locator('#board time')).toHaveCount(4);
      await expectAccessible(page);
    });

    test('fits a 320 px screen', async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(edition.path);
      await expect(page.locator('#board time')).toHaveCount(4);
      await expectNoSidewaysScroll(page);
    });

    test('asks nothing from other sites, not even its font', async ({ page, baseURL }) => {
      const outside: string[] = [];
      page.on('request', (request) => {
        const { origin, protocol } = new URL(request.url());
        if (protocol !== 'data:' && origin !== new URL(baseURL ?? '').origin)
          outside.push(request.url());
      });
      await page.goto(edition.path);
      const loaded = await page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family);
      });
      expect(loaded.join()).toContain('Hanken Grotesk Variable');
      expect(outside).toEqual([]);
    });

    test.describe('without JavaScript', () => {
      test.use({ javaScriptEnabled: false });

      test('is complete, and does not pretend to know the hour', async ({ page }) => {
        await page.goto(edition.path);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(edition.title);
        await expect(page.getByRole('heading', { level: 2 })).toHaveCount(6);
        await expect(page.locator('#board .dot.work').first()).toBeVisible();
        await expect(page.locator('#board strong')).toHaveText([
          'São Paulo',
          ...edition.names.slice(1),
        ]);
        await expect(page.locator('#board').locator('time, .now')).toHaveCount(0);
        await expect(page.locator('.button').nth(1)).toHaveAttribute('href', edition.app);
      });
    });
  });
}

test('grows the dots once, unless the person asked for less motion', async ({ page }) => {
  const animation = () =>
    page
      .locator('#board .dot')
      .first()
      .evaluate((dot) => getComputedStyle(dot).animationName);
  // Early in a minute: when it turns, the board is drawn again and the dots stay still.
  await page.clock.setFixedTime(NOW);
  await page.goto('./');
  await expect(page.locator('#board time')).toHaveCount(4);
  expect(await animation()).toBe('swell');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await animation()).toBe('none');
});

for (const width of [320, 1280]) {
  test(`keeps its drawings in forced colours, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
    await page.goto('./');
    await expect(page.locator('#board time')).toHaveCount(4);
    const filled = ['.dot.work', '.dot.off', '.now', '.shared'].map((mark) => `#board ${mark}`);
    filled.push('.picked', '.flag', '.legend .yellow', '.closing .dot.work');
    for (const mark of filled) {
      expect(await isLost(page.locator(mark), 'backgroundColor'), mark).toBe(false);
    }
    for (const mark of ['.dot.edge', '.hero .button', '.board', '.bubble']) {
      expect(await isLost(page.locator(mark), 'borderTopColor'), mark).toBe(false);
    }
    // The dial is a drawing of its own, which the browser leaves in the colours of the page.
    const ink = await page.evaluate(() => getComputedStyle(document.body).color);
    await expect(page.locator('.dial .work').first()).toHaveCSS('fill', ink);
  });
}

/** The addresses the page goes through. The app reads its hash and then clears it. */
function visited(page: Page): string[] {
  const addresses: string[] = [];
  page.on('framenavigated', (frame) => addresses.push(frame.url()));
  return addresses;
}

test('sends an old bookmark to the app, which opens it', async ({ page, baseURL }) => {
  const addresses = visited(page);
  await page.goto('./#/settings');
  await expect(page).toHaveURL(/\/timebuddy\/app\/$/);
  expect(addresses).toContain(`${baseURL}app/#/settings`);
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
});

test('sends on an old address typed over the open page', async ({ page, baseURL }) => {
  const addresses = visited(page);
  await page.goto('./');
  await page.evaluate(() => {
    location.hash = '#/clocks';
  });
  await expect(page).toHaveURL(/\/timebuddy\/app\/$/);
  expect(addresses).toContain(`${baseURL}app/#/clocks`);
});

test.describe('for somebody who prefers Portuguese', () => {
  test.use({ locale: 'pt-BR' });

  test('offers that page and stays in English', async ({ page }) => {
    await page.goto('./');
    const link = page.getByRole('banner').getByRole('link', { name: 'Ver em português' });
    await expect(link).toHaveAttribute('href', './pt/');
    await expect(page).toHaveURL(/\/timebuddy\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('When can everyone talk?');
  });
});

test.describe('for somebody in New York', () => {
  test.use({ timezoneId: 'America/New_York', locale: 'en-US' });

  test('picks cities that share an hour with them, on a 12-hour clock', async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await page.goto('./');
    const rows = page.locator('#board li');
    await expect(rows.locator('strong')).toHaveText(['You', 'London', 'São Paulo', "St. John's"]);
    await expect(rows.last().locator('time')).toHaveText('12:07 PM');
    await expect(rows.locator('.marked')).toHaveText(['10', '3', '12', '12']);
    await expect(page.locator('#board .tick').nth(18)).toHaveText('6PM');
    await expect(page.locator('.answer mark')).toHaveText('between 8:00 AM and 1:00 PM');
  });
});
