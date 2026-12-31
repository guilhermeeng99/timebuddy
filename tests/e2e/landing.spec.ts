import type { Page } from '@playwright/test';
import { clocksOf, hourOf, IN_SAO_PAULO, NOW, NOW_CLOCKS, openAtNow } from './landing';
import { expect, expectAccessible, expectNoSidewaysScroll, isLost, test } from './open-page';

const HOME = 'https://guilhermeeng99.github.io/timebuddy/';

test.describe('for somebody in São Paulo', () => {
  test.use(IN_SAO_PAULO);

  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(NOW);
  });

  test('shows the hours of now, with the half-hour zone half a step aside', async ({ page }) => {
    await page.goto('./');
    const rows = page.locator('#board li');
    await expect(rows.locator('strong')).toHaveText(['You', 'Lisbon', 'Nairobi', 'Mumbai']);
    await expect(rows.locator('time')).toHaveText(NOW_CLOCKS);
    await expect(rows.locator('.marked')).toHaveText(['12', '15', '18', '21']);
    await expect(page.locator('.answer')).toHaveText(
      'Everyone can talk between 08:00 and 09:30, your time.',
    );
    expect(await hourOf(page, 0, '.marked')).toBeCloseTo(12.5, 1);
    expect(await hourOf(page, 0, '.now')).toBeCloseTo(12 + 37 / 60, 1);
    expect(await hourOf(page, 3, '.marked')).toBeCloseTo(13, 1);
  });

  test('leads to the app', async ({ page }) => {
    await page.goto('./');
    const links = page.locator('a[href*="app/"]');
    await expect(links).toHaveCount(3);
    for (const link of await links.all()) await expect(link).toHaveAttribute('href', './app/');
    await links.nth(1).click();
    await expect(page).toHaveURL(/\/timebuddy\/app\/$/);
  });

  test('is one page in one language, and says so to search engines', async ({ page, request }) => {
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', HOME);
    await expect(page.locator('[hreflang]')).toHaveCount(0);
    const image = page.locator('meta[property="og:image"]');
    const address = (await image.getAttribute('content')) ?? '';
    const name = address.replace(HOME, '');
    expect((await request.get(name)).headers()['content-type']).toBe('image/png');
  });

  test('has no accessibility problem', async ({ page }) => {
    await openAtNow(page);
    await expectAccessible(page);
  });

  for (const fontSize of [16, 32]) {
    test(`fits a 320 px screen with letters of ${fontSize} px`, async ({ page }) => {
      const session = await page.context().newCDPSession(page);
      await session.send('Page.setFontSizes', { fontSizes: { standard: fontSize } });
      await page.setViewportSize({ width: 320, height: 640 });
      await openAtNow(page);
      await expectNoSidewaysScroll(page);
    });
  }

  test('asks nothing from other sites, not even its font', async ({ page, baseURL }) => {
    const outside: string[] = [];
    page.on('request', (request) => {
      const { origin, protocol } = new URL(request.url());
      if (protocol !== 'data:' && origin !== new URL(baseURL ?? '').origin)
        outside.push(request.url());
    });
    await page.goto('./');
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
      await page.goto('./');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('When can everyone talk?');
      await expect(page.getByRole('heading', { level: 2 })).toHaveCount(6);
      await expect(page.locator('#board .dot.work').first()).toBeVisible();
      const names = ['São Paulo', 'Lisbon', 'Nairobi', 'Mumbai'];
      await expect(page.locator('#board strong')).toHaveText(names);
      // No hour to pick either, since nothing would answer.
      await expect(page.locator('#board').locator('time, .now, .flag, input')).toHaveCount(0);
      await expect(page.locator('.button').nth(1)).toHaveAttribute('href', './app/');
    });
  });
});

test.describe('when its script does not arrive', () => {
  test.use({ brokenFile: /\.js$/ });

  test('shows the example and hides nothing', async ({ page }) => {
    await page.route(/\/assets\/.*\.js$/, (route) => route.abort());
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('./');
    await expect(page.locator('#board .answer')).toBeVisible();
    await expect(page.locator('#board strong').first()).toHaveText('São Paulo');
    await expect(page.locator('.waiting')).toHaveCount(0);
  });
});

for (const width of [320, 1280]) {
  test(`keeps its drawings in forced colours, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
    await page.goto('./');
    await expect(clocksOf(page)).toHaveCount(4);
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

for (const javaScriptEnabled of [true, false]) {
  test.describe(`the old page in Portuguese, JavaScript ${javaScriptEnabled ? 'on' : 'off'}`, () => {
    test.use({ javaScriptEnabled });

    test('goes on to this one by itself', async ({ page }) => {
      await page.goto('./pt/', { waitUntil: 'commit' });
      await expect(page).toHaveURL(/\/timebuddy\/$/);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('When can everyone talk?');
    });
  });
}

test('has a plain link in the old page, which search engines leave out', async ({ request }) => {
  const response = await request.get('./pt/');
  expect(response.ok()).toBe(true);
  const html = await response.text();
  expect(html).toContain('<html lang="en">');
  expect(html).toContain('<a href="../">Go to TimeBuddy</a>');
  expect(html).toMatch(/<meta name="robots" content="noindex"/);
  expect(html).toContain(`<link rel="canonical" href="${HOME}"`);
});

test.describe('for a browser in Portuguese', () => {
  test.use({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });

  test('stays in English, with the clock that browser reads', async ({ page }) => {
    await page.clock.setFixedTime(NOW);
    await page.goto('./');
    await expect(page).toHaveURL(/\/timebuddy\/$/);
    await expect(page.locator('#board .date')).toHaveText('Wednesday, December 30');
    await expect(page.locator('#board time').first()).toHaveText('12:37');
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

/** What is written over something else: the numbers of the ruler, and a flag over a name. */
const writtenOver = (page: Page) =>
  page.evaluate(() => {
    const boxOf = (node: Element) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return range.getBoundingClientRect();
    };
    const seen = (query: string) =>
      [...document.querySelectorAll(query)].filter(
        (node) => getComputedStyle(node).visibility === 'visible' && boxOf(node).width > 0,
      );
    const pairs = seen('#board .tick').map((tick, i, all) => [tick, all[i + 1]]);
    pairs.push([...seen('.picking p:first-child'), ...seen('.picking .flag')]);
    return pairs.flatMap(([one, other]) => {
      if (!one || !other) return [];
      const [a, b] = [boxOf(one), boxOf(other)];
      const isApart =
        a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
      return isApart ? [] : [`${one.textContent} and ${other.textContent}`];
    });
  });

// The yellow begins at 8, at 9, at 15 and at 14:30.
for (const timezoneId of [
  'America/Sao_Paulo',
  'Europe/Berlin',
  'Pacific/Auckland',
  'Asia/Yangon',
]) {
  for (const locale of ['en-GB', 'en-US']) {
    test.describe(`in very large letters, in ${timezoneId} for ${locale}`, () => {
      test.use({ timezoneId, locale });

      test('nothing is written over something else', async ({ page }) => {
        const session = await page.context().newCDPSession(page);
        await session.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
        await openAtNow(page);
        for (const width of [320, 360, 390]) {
          await page.setViewportSize({ width, height: 640 });
          expect(await writtenOver(page), `at ${width} px`).toEqual([]);
        }
      });
    });
  }
}
