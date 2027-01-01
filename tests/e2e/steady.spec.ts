import type { Locator, Page } from '@playwright/test';
import {
  cityButton,
  handle,
  LISBON,
  LONDON,
  line,
  MUMBAI,
  NOWHERE,
  openApp,
  SAO_PAULO,
  SYDNEY,
  TOKYO,
} from './board';
import { expect, test } from './open-page';

/* Choosing an hour never moves the board, or it would slip from under the finger that is
 * choosing. With AM and PM, the clocks and the handle are at their widest. */
test.use({ locale: 'en-GB', timezoneId: 'America/Sao_Paulo' });

const saved = (preferences: object) => ({
  'timebuddy.preferences': JSON.stringify({ version: 1, clock: 'h12', ...preferences }),
});

/** Where the board begins and where it ends, which tells when a line of it changed height. */
async function topOf(page: Page) {
  const { y, height } = (await page.locator('.board').boundingBox()) ?? { y: 0, height: 0 };
  return `${y.toFixed(1)} to ${(y + height).toFixed(1)}`;
}

/** Where the board is through a whole day of choosing. One place, if nothing moves it. */
async function placesOfBoard(page: Page) {
  const places = new Set([await topOf(page)]);
  await handle(page).press('Home');
  for (let hour = 0; hour < 24; hour += 1) {
    places.add(await topOf(page));
    await page.keyboard.press('PageUp');
  }
  return [...places];
}

const LONG_NAMES = [
  line('mexico-city', 'America/Mexico_City', 'Mexico City'),
  line('ho-chi-minh', 'Asia/Ho_Chi_Minh', 'Ho Chi Minh City'),
  line('johannesburg', 'Africa/Johannesburg', 'Johannesburg'),
  line('santo-domingo', 'America/Santo_Domingo', 'Santo Domingo'),
  line('los-angeles', 'America/Los_Angeles', 'Los Angeles'),
  line('buenos-aires', 'America/Argentina/Buenos_Aires', 'Buenos Aires'),
  SYDNEY,
  TOKYO,
  LONDON,
];

for (const width of [320, 360, 375, 390, 412, 640, 768, 1100, 1280]) {
  test(`does not move the board under a choice, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openApp(page, { cities: LONG_NAMES, storage: saved({}) });
    expect(await placesOfBoard(page)).toHaveLength(1);
    // Its button came on the way, beside the date.
    await expect(page.locator('#back-to-now')).toBeVisible();
  });
}

for (const width of [320, 390, 768]) {
  test(`does not move the board with a zone nobody knows, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const cities = [
      line('mexico-city', 'America/Mexico_City', 'Mexico City'),
      line('san-francisco', 'America/Los_Angeles', 'San Francisco'),
      line('kuala-lumpur', 'Asia/Kuala_Lumpur', 'Kuala Lumpur'),
      line('johannesburg', 'Africa/Johannesburg', 'Johannesburg'),
      NOWHERE,
      line('Mars/Hellas|Hellas', 'Mars/Hellas', 'Hellas'),
    ];
    await openApp(page, { cities });
    await expect(page.getByText('Pick the city again.')).toHaveCount(2);
    expect(await placesOfBoard(page)).toHaveLength(1);
  });
}

// The longest words that the button has, and then the shortest.
for (const width of [320, 360, 390, 768, 1280]) {
  test(`does not move the board with the best hour, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openApp(page, { cities: [SAO_PAULO, MUMBAI], storage: saved({}) });
    const before = await topOf(page);
    await page.getByRole('button', { name: 'Best hour for everyone tomorrow, 8:00' }).click();
    await expect(page.getByRole('button', { name: 'Send this hour' })).toBeVisible();
    expect(await topOf(page)).toBe(before);
  });
}

// An hour that was chosen has no seconds, and its clock is another size.
for (const width of [320, 360, 390, 768, 1280]) {
  test(`does not move the board when the seconds go away, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const storage = saved({ showSeconds: true });
    await openApp(page, { cities: [SAO_PAULO, ...LONG_NAMES], storage });
    const before = await topOf(page);
    await expect(page.locator('.sky-clock .digits')).toHaveText('10:20:00');
    await handle(page).press('PageUp');
    await expect(page.locator('.sky-clock .digits')).toHaveText('11:15');
    expect(await topOf(page)).toBe(before);
  });
}

test('with the seconds, no clock is covered on the smallest phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const storage = saved({ showSeconds: true });
  await openApp(page, { cities: [SAO_PAULO, LISBON], storage });
  const mark = await page.locator('.home-mark').boundingBox();
  const clock = await page.locator('.board-row-home .board-clock').boundingBox();
  expect((mark?.x ?? 0) + (mark?.width ?? 0)).toBeLessThanOrEqual(clock?.x ?? 0);
});

// 10:44 PM and 23:44:00 are about as wide as a time gets, and it is as large as its room allows.
for (const width of [320, 390, 640, 768, 900, 1160, 1440]) {
  for (const showSeconds of [false, true]) {
    const how = `at ${width} px${showSeconds ? ', with seconds' : ''}`;
    test(`has room for the largest clock, ${how}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      const storage = saved({ showSeconds });
      // 22:44 in São Paulo.
      await openApp(page, { cities: [SAO_PAULO, LISBON], storage, now: '2026-12-31T01:44:00Z' });
      const clock = page.locator('.sky-clock');
      await expect(clock).toContainText('10:44');
      const spare = await clock.evaluate((node) => node.clientWidth - node.scrollWidth);
      expect(spare).toBe(0);
      const card = await page.locator('.talk').boundingBox();
      const half = await clock.locator('small').boundingBox();
      const isBeside = (card?.y ?? 0) < (half?.y ?? 0);
      if (isBeside) expect((half?.x ?? 0) + (half?.width ?? 0)).toBeLessThan(card?.x ?? 0);
    });
  }
}

for (const width of [320, 346, 360, 390, 768, 960, 1100, 1280, 1440]) {
  for (const showSeconds of [false, true]) {
    const how = `at ${width} px${showSeconds ? ', with seconds' : ''}`;
    test(`breaks no name of a city inside a word, ${how}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      const names = ['San Francisco', 'Srednekolymsk', 'Copenhagen', 'Johannesburg'];
      // 10:44 PM there, which is as wide as a clock gets.
      const cities = names.map((name) => line(name, 'Asia/Tokyo', name));
      const now = '2026-12-30T13:44:00Z';
      const storage = saved({ showSeconds });
      await openApp(page, { cities: [SAO_PAULO, ...cities], storage, now });
      for (const name of names) {
        const { rows, hidden } = await cityButton(page, name).evaluate((node) => ({
          rows: Math.round(
            node.clientHeight / Number.parseFloat(getComputedStyle(node).lineHeight),
          ),
          // Also the tail of a "p", which goes below its line.
          hidden: Math.max(
            node.scrollWidth - node.clientWidth,
            node.scrollHeight - node.clientHeight,
          ),
        }));
        expect(hidden, name).toBeLessThanOrEqual(1);
        expect(rows, name).toBeLessThanOrEqual(name.split(' ').length);
      }
    });
  }
}

for (const width of [1030, 1280]) {
  test(`writes the whole country beside a difference, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await openApp(page, { cities: [SAO_PAULO, LONDON], storage: saved({}) });
    const country = page.getByText('United Kingdom', { exact: true });
    await expect(country).toBeVisible();
    expect(await country.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
  });
}

for (const width of [320, 390, 640, 768, 900, 944, 1160]) {
  test(`greets the longest name without cutting it, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    const home = line('bandar', 'Asia/Brunei', 'Bandar Seri Begawan');
    // 2 PM there.
    await openApp(page, { cities: [home, LISBON], now: '2026-12-30T06:00:00Z' });
    const greeting = page.locator('.sky-greeting');
    await expect(greeting).toContainText('Good afternoon,');
    const isCut = await greeting.evaluate((node) =>
      [node, ...node.children].some(
        (part) => part.clientWidth > 0 && part.scrollWidth > part.clientWidth,
      ),
    );
    expect(isCut).toBe(false);
  });
}

// Linux gives every letter a whole number of pixels, so words come out wider there than on a Mac.
// This asks for the same room everywhere, and does not wait for a Linux to find out.
for (const width of [640, 900, 960]) {
  test(`has room for wider letters, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    const home = line('bandar', 'Asia/Brunei', 'Bandar Seri Begawan');
    const other = line('srednekolymsk', 'Asia/Srednekolymsk', 'Srednekolymsk');
    await openApp(page, { cities: [home, other], now: '2026-12-30T06:00:00Z' });
    await page.addStyleTag({
      content: `#back-to-now, .sky-greeting { letter-spacing: 0.2px }
        .board-name { letter-spacing: -0.1px }`,
    });
    const spare = (target: Locator) =>
      target.evaluate((node) => node.clientWidth - node.scrollWidth);
    expect(await spare(page.locator('.sky-greeting'))).toBe(0);
    const { height } = (await cityButton(page, 'Srednekolymsk').boundingBox()) ?? { height: 0 };
    expect(height).toBeLessThan(30);
    const before = await topOf(page);
    await handle(page).press('PageUp');
    await expect(page.locator('#back-to-now')).toBeVisible();
    expect(await topOf(page)).toBe(before);
  });
}

test('keeps the tiles of the first cities as tall all day, on the smallest phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 1100 });
  await openApp(page, { cities: [SAO_PAULO], storage: saved({}) });
  const tiles = page.locator('.first-city');
  await expect(tiles.first()).toBeVisible();
  const heights = () => tiles.evaluateAll((all) => all.map((tile) => tile.clientHeight).join(' '));
  const seen = new Set([await heights()]);
  await handle(page).press('Home');
  for (let hour = 0; hour < 24; hour += 1) {
    seen.add(await heights());
    await page.keyboard.press('PageUp');
  }
  expect([...seen]).toHaveLength(1);
  // And no name runs into the edge of its tile.
  const spare = await tiles.evaluateAll((all) =>
    all.map((tile) => {
      const text = document.createRange();
      text.selectNodeContents(tile);
      return tile.getBoundingClientRect().right - text.getBoundingClientRect().right;
    }),
  );
  expect(Math.min(...spare)).toBeGreaterThanOrEqual(9.5);
});
