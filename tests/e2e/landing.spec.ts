import type { Locator, Page } from '@playwright/test';
import {
  bandsOf,
  beadAt,
  clocksOf,
  hourPicker,
  IN_SAO_PAULO,
  NOW,
  NOW_CLOCKS,
  nowAt,
  openAtNow,
} from './landing';
import { expect, expectAccessible, expectNoSidewaysScroll, isLost, test } from './open-page';

const HOME = 'https://guilhermeeng99.github.io/timebuddy/';

/** How much the ring around what has the focus stands out from the tile it is on. */
const ringContrast = (tile: Locator) =>
  tile.evaluate((box) => {
    const lightOf = (colour: string) => {
      const [r = 0, g = 0, b = 0] = (colour.match(/[\d.]+/g) ?? []).map((part) => {
        const share = Number(part) / 255;
        return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const { outlineColor, outlineStyle } = getComputedStyle(document.activeElement ?? box);
    if (outlineStyle === 'none') return 0;
    const lights = [lightOf(outlineColor), lightOf(getComputedStyle(box).backgroundColor)];
    return (Math.max(...lights) + 0.05) / (Math.min(...lights) + 0.05);
  });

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
    await expect(rows.locator('.bead')).toHaveText(['12', '15', '18', '21']);
    await expect(page.locator('.answer')).toHaveText(
      'Everyone can talk between 08:00 and 09:30 your time.',
    );
    expect(await beadAt(page, 0)).toBeCloseTo(12.5, 1);
    expect(await nowAt(page)).toBeCloseTo(12 + 37 / 60, 1);
    expect(await beadAt(page, 3)).toBeCloseTo(13, 1);
  });

  test('gives every city the level of its hour', async ({ page }) => {
    await openAtNow(page);
    expect(await bandsOf(page, '#board li .level')).toEqual(['work', 'work', 'off', 'off']);
    await hourPicker(page).fill(String(8 * 60));
    expect(await bandsOf(page, '#board li .level')).toEqual(['edge', 'work', 'work', 'work']);
    await hourPicker(page).fill(String(23 * 60));
    expect(await bandsOf(page, '#board li .level')).toEqual(['night', 'night', 'night', 'off']);
  });

  test('opens in the same blue at every hour', async ({ page }) => {
    await openAtNow(page);
    const colours = () =>
      page.locator('.hero').evaluate((tile) => {
        const { backgroundColor, color } = getComputedStyle(tile);
        return `${color} on ${backgroundColor}`;
      });
    for (const hour of [3, 7, 12, 19, 23]) {
      await hourPicker(page).fill(String(hour * 60));
      // The ink of the brand on its sky blue.
      expect(await colours(), `at ${hour}`).toBe('rgb(0, 37, 53) on rgb(162, 216, 255)');
    }
  });

  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ] as const) {
    test(`has the question, the way in and the board on a ${width} px screen`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openAtNow(page);
      for (const part of ['h1', '.pitch .button', '#board .answer b']) {
        const box = await page.locator(part).boundingBox();
        expect(box?.y, part).toBeGreaterThanOrEqual(0);
        expect((box?.y ?? height) + (box?.height ?? 0), part).toBeLessThan(height);
      }
    });
  }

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

  test('draws the ring of the focus so it can be seen on blue and on peach', async ({ page }) => {
    await openAtNow(page);
    for (const tile of ['.hero', '.closing']) {
      // Pressed on the keyboard, so the browser draws a ring for what has the focus next.
      await page.keyboard.press('Shift');
      await page.locator(`${tile} .button`).last().focus();
      expect(await ringContrast(page.locator(tile)), tile).toBeGreaterThan(3);
    }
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

  test('does not scroll sideways when the page itself is asked for larger letters', async ({
    page,
  }) => {
    await openAtNow(page);
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' });
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 640 });
      await expectNoSidewaysScroll(page);
    }
  });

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
    expect(loaded).toEqual(expect.arrayContaining(['Figtree Variable', 'Dela Gothic One']));
    expect(outside).toEqual([]);
  });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('is complete, and does not pretend to know the hour', async ({ page }) => {
      await page.goto('./');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('When can everyone talk?');
      await expect(page.getByRole('heading', { level: 2 })).toHaveCount(6);
      await expect(page.locator('#board .bar.work').first()).toBeVisible();
      const names = ['São Paulo', 'Lisbon', 'Nairobi', 'Mumbai'];
      await expect(page.locator('#board strong')).toHaveText(names);
      // No hour to pick either, since nothing would answer.
      await expect(page.locator('#board').locator('time, .line, .bead, .knob, input')).toHaveCount(
        0,
      );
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
    const filled = ['.bar.work', '.bar.night', '.bead', '.line.now', '.line.string', '.shared'];
    const marks = filled.map((mark) => `#board ${mark}`);
    marks.push('#board .knob b', '.picking .bead', '.strip .bar.work', '.meter .is-ready');
    for (const mark of marks) {
      expect(await isLost(page.locator(mark), 'backgroundColor'), mark).toBe(false);
    }
    for (const mark of ['.bar.edge', '.bar.off', '.button', '.board', '.bubble', '.dial-kind']) {
      expect(await isLost(page.locator(mark).first(), 'borderTopColor'), mark).toBe(false);
    }
    // The dial is a drawing of its own, which the browser leaves in the colours of the page.
    const ink = await page.evaluate(() => getComputedStyle(document.body).color);
    await expect(page.locator('.dial .dial-bar.work path').first()).toHaveCSS('fill', ink);
    // A level is full, or only its edge.
    const levels = await page.locator('.legend .level').evaluateAll((all) =>
      all.map((level) => {
        const { backgroundColor, borderTopColor } = getComputedStyle(level, '::before');
        return [backgroundColor, borderTopColor];
      }),
    );
    const canvas = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(levels).toEqual([ink, canvas, canvas, ink].map((fill) => [fill, ink]));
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
    await expect(rows.locator('.bead')).toHaveText(['10', '3', '12', '12']);
    await expect(page.locator('#board .tick').nth(18)).toHaveText('6PM');
    await expect(page.locator('.answer mark')).toHaveText('between 8:00 AM and 1:00 PM');
  });
});

// What "Just look" shows beside the visitor. From Lisbon, all three have four digits.
for (const [timezoneId, now] of [
  ['America/New_York', '2026-12-30T15:44:20Z'],
  ['America/New_York', '2026-12-30T22:44:20Z'],
  ['Europe/Lisbon', '2026-12-30T07:14:20Z'],
  ['Europe/Lisbon', '2026-12-30T19:14:20Z'],
] as const) {
  test.describe(`with the longest times there are, in ${timezoneId} at ${now.slice(11, 16)}`, () => {
    test.use({ timezoneId, locale: 'en-US' });

    test('keeps the clocks of "Just look" apart, and inside their tile', async ({ page }) => {
      await page.clock.setFixedTime(new Date(now));
      await page.goto('./');
      await expect(clocksOf(page)).toHaveCount(4);
      await page.evaluate(() => document.fonts.ready.then(() => null));
      for (const width of [320, 390, 600, 700, 768, 1024, 1100, 1440, 1900]) {
        await page.setViewportSize({ width, height: 800 });
        const gaps = await page.locator('.look').evaluate((tile) => {
          const cities = [...tile.querySelectorAll('li')].map((city) => {
            const words = document.createRange();
            words.selectNodeContents(city.querySelector('time') ?? city);
            const { right } = words.getBoundingClientRect();
            return { left: city.getBoundingClientRect(), right };
          });
          const end = tile.getBoundingClientRect().right;
          return cities.map(({ left: { bottom }, right }, i) => {
            const next = cities[i + 1]?.left;
            if (!next) return end - right;
            return Math.max(next.left - right, next.top - bottom);
          });
        });
        expect(Math.min(...gaps), `at ${width} px`).toBeGreaterThan(8);
      }
    });
  });
}

/** What is written over something else: the numbers of the ruler, and a clock over a name. */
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
    const pairs: [Element, Element | undefined][] = seen('#board .tick').map((tick, i, all) => [
      tick,
      all[i + 1],
    ]);
    const knob = document.querySelector('.picking .knob b');
    for (const words of document.querySelectorAll('.words')) {
      const [name, time] = [words.querySelector('strong'), words.querySelector('time')];
      if (name && time) pairs.push([name, time]);
      if (name && knob && words.closest('.picking')) pairs.push([name, knob]);
    }
    return pairs.flatMap(([one, other]) => {
      if (!other) return [];
      const [a, b] = [boxOf(one), boxOf(other)];
      const isApart =
        a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
      return isApart ? [] : [`${one.textContent} and ${other.textContent}`];
    });
  });

// The green begins at 8, at 9, at 15 and at 14:30.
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
