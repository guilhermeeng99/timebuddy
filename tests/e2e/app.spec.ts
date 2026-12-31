import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import {
  ask,
  box,
  cityButton,
  clockOf,
  focused,
  handle,
  LISBON,
  LONDON,
  MUMBAI,
  NOWHERE,
  openApp,
  order,
  row,
  SAO_PAULO,
  TOKYO,
} from './board';
import { expect, expectAccessible, expectNoSidewaysScroll, test } from './open-page';

/** What the Flutter app wrote in a real browser: São Paulo, Vladivostok and London. */
const flutterStorage: Record<string, string> = JSON.parse(
  readFileSync(new URL('../../src/board/fixtures/flutter-storage.json', import.meta.url), 'utf8'),
);

test.use({ locale: 'en-GB', timezoneId: 'America/Sao_Paulo' });

/** The "AM" or "PM" beside the clock of a line. */
const halfOf = (page: Page, name: string) =>
  row(page, name)
    .locator('.board-label')
    .getByText(/^[AP]M$/);

/** Where the yellow begins and ends on the ruler, in hours of the home city. */
async function sharedHours(page: Page): Promise<number[]> {
  const ruler = await page.locator('.board-ruler-track').boundingBox();
  const yellow = await page.locator('.board-shared').boundingBox();
  if (!ruler || !yellow) throw new Error('no yellow on the ruler');
  const hourAt = (x: number) => Math.round(((x - ruler.x) / ruler.width) * 240) / 10;
  return [hourAt(yellow.x), hourAt(yellow.x + yellow.width)];
}

test.describe('the first visit', () => {
  test('opens on the city of the device, ready to compare', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(clockOf(page, 'São Paulo')).toHaveText('10:20');
    await page.getByRole('button', { name: 'Lisbon', exact: true }).click();
    await expect(clockOf(page, 'Lisbon')).toHaveText('13:20');
    await page.reload();
    await expect(clockOf(page, 'Lisbon')).toHaveText('13:20');
  });

  test.describe('in the United States', () => {
    test.use({ locale: 'en-US' });
    test('shows AM and PM', async ({ page }) => {
      await openApp(page);
      await expect(clockOf(page, 'São Paulo')).toHaveText('10:20');
      await expect(halfOf(page, 'São Paulo')).toHaveText('AM');
    });

    test('counts the hours like the clocks, on the ruler and in the dots', async ({ page }) => {
      await openApp(page, { cities: [SAO_PAULO, TOKYO] });
      const ruler = page
        .locator('.board-ruler-track > div')
        .first()
        .locator('> .board-ruler-number');
      const half = (name: string) =>
        ['12', ...Array.from({ length: 11 }, (_, i) => `${i + 1}`)].map((hour) => hour + name);
      await expect(ruler).toHaveText([...half('AM'), ...half('PM')]);
      const work = row(page, 'São Paulo').locator('.board-dot-work');
      await expect(work).toHaveText(['9', '10', '11', '12', '1', '2', '3', '4']);
      await expect(row(page, 'Tokyo').locator('.board-dot-open')).toHaveText('10');
      // The red dot stands on the edge of the ruler, below the letters.
      const letters = await ruler.nth(10).locator('small').boundingBox();
      const dot = await handle(page).locator('span').boundingBox();
      if (!letters || !dot) throw new Error('nothing on the ruler');
      expect(dot.y).toBeGreaterThan(letters.y + letters.height);
    });
  });
});

test.describe('the hours', () => {
  test('are right in a city half an hour off', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, MUMBAI] });
    await expect(clockOf(page, 'Mumbai')).toHaveText('18:50');
    const [home, away] = await Promise.all(
      ['São Paulo', 'Mumbai'].map((name) =>
        row(page, name).locator('.board-hour', { hasText: '12:00, working hours' }).boundingBox(),
      ),
    );
    if (!home || !away) throw new Error('an hour is missing');
    // Noon in Mumbai is 03:30 in São Paulo: eight and a half hours to the left.
    expect((home.x - away.x) / home.width).toBeCloseTo(8.5, 1);
  });

  test('skip the one the clock jumped over', async ({ page }) => {
    await openApp(page, { cities: [LONDON, LISBON], now: '2027-03-28T12:00:00Z' });
    await expect(row(page, 'London').locator('.board-hour:not([aria-hidden])')).toHaveCount(23);
    await expect(row(page, 'London')).toContainText('clock changed today');
  });

  test('are yellow where everybody can talk, and the handle says so', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await expect(page.locator('.board-shared')).toHaveCount(1);
    expect(await sharedHours(page)).toEqual([8, 15]);
    await expect(handle(page)).toHaveAttribute('aria-valuetext', 'now, 10:20, works for everyone');
  });

  test('turn to the next day at midnight', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON], now: '2026-12-31T02:59:30Z' });
    await expect(page.getByText('Wed 30 Dec')).toBeVisible();
    await page.clock.runFor(60_000);
    await expect(page.getByText('Thu 31 Dec')).toBeVisible();
    await expect(clockOf(page, 'São Paulo')).toHaveText('00:00');
  });
});

test.describe('choosing a moment', () => {
  test('works by keyboard, across midnight and back to now', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, TOKYO] });
    await handle(page).focus();
    await page.keyboard.press('ArrowRight');
    await expect(handle(page)).toHaveAttribute('aria-valuetext', '10:30');
    await expect(clockOf(page, 'Tokyo')).toHaveText('22:30');
    await page.keyboard.press('End');
    await page.keyboard.press('ArrowRight');
    await expect(handle(page)).toHaveAttribute('aria-valuetext', '00:00');
    await expect(page.getByText('Thu 31 Dec')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(handle(page)).toHaveAttribute('aria-valuetext', 'now, 10:20');
  });

  test('stops the seconds, and "now" has them back', async ({ page }) => {
    const preferences = JSON.stringify({ version: 1, clock: 'h24', showSeconds: true });
    await openApp(page, {
      cities: [SAO_PAULO, LISBON],
      storage: { 'timebuddy.preferences': preferences },
    });
    await expect(clockOf(page, 'Lisbon')).toHaveText(/^13:20:\d\d$/);
    await handle(page).press('ArrowRight');
    await expect(clockOf(page, 'Lisbon')).toHaveText('13:30');
    await handle(page).press('Escape');
    await expect(clockOf(page, 'Lisbon')).toHaveText(/^13:20:\d\d$/);
  });

  test('works with a touch or a click on a small dot, which shows its hour', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, TOKYO] });
    const hour = row(page, 'São Paulo').locator('.board-hour', { hasText: '07:00, off hours' });
    const isPhone = test.info().project.name === 'phone';
    await (isPhone ? hour.tap() : hour.click());
    await expect(clockOf(page, 'São Paulo')).toHaveText('07:30');
    await expect(row(page, 'São Paulo').locator('.board-dot-open')).toHaveText('07');
    await expect(handle(page)).toHaveAttribute('aria-valuetext', '07:30');
    await page.getByRole('button', { name: 'Back to now' }).click();
    await expect(clockOf(page, 'São Paulo')).toHaveText('10:20');
  });

  test('works by dragging the ruler', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, TOKYO] });
    const ruler = await page.locator('.board-ruler-track').boundingBox();
    const start = await handle(page).boundingBox();
    if (!ruler || !start) throw new Error('no ruler');
    const y = ruler.y + ruler.height / 2;
    await page.mouse.move(start.x + start.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(start.x + start.width / 2 + (ruler.width / 24) * 2, y, { steps: 5 });
    await page.mouse.up();
    await expect(handle(page)).toHaveAttribute('aria-valuetext', /^12:(15|30)$/);
  });

  test('goes to another day and keeps the hour', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await page.getByRole('button', { name: 'Next day' }).click();
    await expect(page.getByText('Thu 31 Dec')).toBeVisible();
    await expect(clockOf(page, 'Lisbon')).toHaveText('13:20');
    // Lisbon is four hours ahead in the summer, and three in the winter.
    await page.getByLabel('Pick a date').fill('2027-07-01');
    await expect(clockOf(page, 'Lisbon')).toHaveText('14:20');
  });
});

test.describe('the box', () => {
  test('converts what was typed, and offers to keep the city', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await page.keyboard.press('/');
    await expect(box(page)).toBeFocused();
    await ask(page, 'tomorrow 9h in Tokyo');
    await expect(clockOf(page, 'Tokyo')).toHaveText('09:00');
    await expect(clockOf(page, 'São Paulo')).toHaveText('21:00');
    await expect(handle(page)).toBeFocused();
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByText('Tokyo joined the board.')).toBeVisible();
    await page.reload();
    await expect(clockOf(page, 'Tokyo')).toHaveText('22:20');
  });

  test('adds a city with the arrows and Enter', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO] });
    await box(page).fill('san');
    await expect(page.getByRole('option').first()).toHaveAttribute('aria-selected', 'true');
    await box(page).press('ArrowDown');
    const second = page.getByRole('option').nth(1);
    await expect(second).toHaveAttribute('aria-selected', 'true');
    const name = (await second.locator('span').first().innerText()).replace('Add ', '');
    await box(page).press('Enter');
    await expect(row(page, name)).toBeVisible();
  });

  test('explains what it cannot answer', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO] });
    await box(page).fill('25h in Lisbon');
    await expect(page.getByText('“25h” does not exist.')).toBeVisible();
    await box(page).fill('xyzzy');
    await expect(page.getByText('Nothing found for “xyzzy”.')).toBeVisible();
    // Beyond the zone table, which is no fault of the words.
    await box(page).fill('15h in Lisbon 5/1/2050');
    await expect(page.getByText('The board goes ten years to each side.')).toBeVisible();
  });

  test('says when the clock jumped over the time', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await ask(page, '28/03/2027 1h30 in Lisbon');
    await expect(clockOf(page, 'Lisbon')).toHaveText('02:30');
    await expect(page.getByText('The clock in Lisbon jumps over 01:30')).toBeVisible();
  });
});

test.describe('the line of a city', () => {
  test('can be renamed, moved, made home and removed with a way back', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON, TOKYO] });
    const act = async (city: string, action: string) => {
      await cityButton(page, city).click();
      await page.getByRole('dialog').getByRole('button', { name: action }).click();
    };
    await cityButton(page, 'Tokyo').click();
    await page.getByLabel('Name for this line').fill('Ken');
    await page.getByRole('button', { name: 'Move up' }).click();
    await page.getByRole('button', { name: 'Close' }).click();
    await expect.poll(() => order(page)).toEqual(['São Paulo', 'Ken', 'Lisbon']);
    await act('Lisbon', 'Make it my city');
    await expect.poll(() => order(page)).toEqual(['Lisbon', 'São Paulo', 'Ken']);
    await act('São Paulo', 'Remove from the board');
    await expect.poll(() => order(page)).toEqual(['Lisbon', 'Ken']);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(() => order(page)).toEqual(['Lisbon', 'São Paulo', 'Ken']);
  });

  test('is kept and explained when nobody knows its zone', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, NOWHERE] });
    await expect(row(page, 'Olympus')).toContainText('This time zone is not in our table');
    await cityButton(page, 'Olympus').click();
    await page.getByLabel('Choose the city again').fill('athens');
    await page.getByRole('dialog').getByRole('button', { name: 'Athens' }).click();
    await expect(clockOf(page, 'Athens')).toHaveText('15:20');
  });
});

test.describe('settings', () => {
  test('change the screen at once and stay after a reload', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByText('Dark', { exact: true }).click();
    await page.getByText('3:00 PM').click();
    await page.getByRole('dialog').getByLabel('From').selectOption('6');
    await page.keyboard.press('Escape');
    const expectChanged = async () => {
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
      await expect(clockOf(page, 'Lisbon')).toHaveText('1:20');
      await expect(halfOf(page, 'Lisbon')).toHaveText('PM');
      await expect.poll(() => sharedHours(page)).toEqual([5, 12]);
    };
    await expectChanged();
    await page.reload();
    await expectChanged();
  });

  test('paint dark from the first frame', async ({ page }) => {
    const preferences = JSON.stringify({ version: 1, theme: 'dark' });
    // Without the app's code, only the page itself can have done it.
    await page.route(/\.js$/, (route) =>
      route.fulfill({ body: '', contentType: 'text/javascript' }),
    );
    await page.addInitScript((value) => {
      localStorage.setItem('timebuddy.preferences', value);
    }, preferences);
    await page.goto('app/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('start light even when the system is dark', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await openApp(page);
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(241, 235, 252)');
  });
});

test.describe('somebody who comes from the old app', () => {
  test('finds the same cities, and the old data untouched', async ({ page }) => {
    await openApp(page, { storage: flutterStorage });
    await expect.poll(() => order(page)).toEqual(['São Paulo', 'Vladivostok', 'London']);
    const stored = await page.evaluate(() => ({ ...localStorage }));
    expect(stored).toMatchObject(flutterStorage);
  });

  test('who installed it still has the same app', async ({ page, request }) => {
    // With no `id`, the address of the app is what tells it from others, as it always was.
    const manifest = await (await request.get('app/manifest.json')).json();
    expect(manifest).toMatchObject({ start_url: './', name: 'TimeBuddy' });
    expect(manifest).not.toHaveProperty('id');
    await openApp(page);
    await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href', /manifest.*\.json$/);
  });

  test('has the old settings address opened', async ({ page }) => {
    await openApp(page, { hash: '#/settings' });
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  });
});

test.describe('sharing', () => {
  test('a link opens as a preview and never replaces the board', async ({ page }) => {
    await openApp(page, {
      cities: [SAO_PAULO, LISBON],
      hash: '#c=london.lisbon.tokyo&t=2027-07-01T09:00Z',
    });
    await expect(page.getByText('Somebody shared these cities with you')).toBeVisible();
    await expect(clockOf(page, 'London')).toHaveText('10:00');
    await page.getByRole('button', { name: 'Add to my board' }).click();
    await expect.poll(() => order(page)).toEqual(['São Paulo', 'Lisbon', 'London', 'Tokyo']);
    expect(new URL(page.url()).hash).toBe('');
  });

  test('takes the person to a city they compare with a shared board', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await openApp(page, { hash: '#c=london.new-york.lisbon.sydney&t=2027-01-05T14:00Z' });
    await expect(page.getByRole('region', { name: 'Shared cities' })).toBeVisible();
    await ask(page, 'Dubai');
    await expect.poll(() => focused(page)).toBe('city-dubai');
    // The hours too, which are under the name.
    const end = () =>
      row(page, 'Dubai').evaluate((node) => Math.round(node.getBoundingClientRect().bottom));
    await expect.poll(end).toBeLessThanOrEqual(700);
  });

  test('gives a link, the times as text and a calendar', async ({ page, context }) => {
    test.skip(test.info().project.name === 'phone', 'the clipboard is the same');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await ask(page, '4/3/2027 12h30');
    await page.getByRole('button', { name: 'Share' }).click();
    const copied = () => page.evaluate(() => navigator.clipboard.readText());
    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect.poll(copied).toMatch(/\/app\/#c=sao-paulo\.lisbon&t=2027-03-04T15:30Z$/);
    await page.getByRole('button', { name: 'Copy times' }).click();
    await expect
      .poll(copied)
      .toBe('São Paulo: 12:30 (Thu, 4 Mar 2027)\nLisbon: 15:30 (Thu, 4 Mar 2027)');
    await expect(page.getByRole('link', { name: 'Google Calendar' })).toHaveAttribute(
      'href',
      /dates=20270304T153000Z%2F20270304T160000Z/,
    );
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: '.ics file' }).click();
    expect((await download).suggestedFilename()).toBe('timebuddy.ics');
  });
});

for (const theme of ['light', 'dark']) {
  test(`has no accessibility problem in the ${theme} theme`, async ({ page }) => {
    const preferences = JSON.stringify({ version: 1, theme, clock: 'h24' });
    await openApp(page, {
      cities: [SAO_PAULO, LISBON, MUMBAI, NOWHERE],
      storage: { 'timebuddy.preferences': preferences },
      now: '2027-03-20T13:20:00Z',
    });
    await handle(page).press('PageUp');
    await expectAccessible(page);
    await box(page).fill('15h in par');
    await expect(page.getByRole('option').first()).toBeVisible();
    await expectAccessible(page);
    await box(page).fill('');
    for (const panel of ['Lisbon: details', 'Your city: São Paulo', 'Share', 'Settings']) {
      await page.getByRole('button', { name: panel }).click();
      await page.getByRole('dialog').waitFor();
      await expectAccessible(page);
      await page.keyboard.press('Escape');
    }
  });
}

test('asks nothing from other sites, and fits the budget', async ({ page, baseURL }) => {
  const sizes: number[] = [];
  const outside: string[] = [];
  page.on('response', async (response) => {
    if (new URL(response.url()).origin !== new URL(baseURL ?? '').origin) {
      return outside.push(response.url());
    }
    const { responseBodySize } = await response.request().sizes();
    sizes.push(responseBodySize);
  });
  await openApp(page, { cities: [SAO_PAULO, LISBON] });
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family),
      ),
    )
    .toContain('Hanken Grotesk Variable');
  const total = sizes.reduce((sum, size) => sum + size, 0);
  test
    .info()
    .annotations.push({ type: 'first load', description: `${Math.round(total / 1024)} KB` });
  expect(total).toBeGreaterThan(100 * 1024);
  expect(total).toBeLessThanOrEqual(160 * 1024);
  expect(outside).toEqual([]);
});

test('keeps the page still at 320 px, where only the hours scroll', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openApp(page, { cities: [SAO_PAULO, LISBON, MUMBAI] });
  await expectNoSidewaysScroll(page);
  await expect(handle(page)).toBeInViewport();
});

test('moving the hour does not draw the dots again', async ({ page }) => {
  // The dots jump as the hour comes to them, and that has to leave them as they are too.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openApp(page, { cities: [SAO_PAULO, LISBON, MUMBAI, TOKYO] });
  await handle(page).press('ArrowRight');
  const changed = await page.evaluate(async () => {
    const dots = [...document.querySelectorAll('.board-hour:not([aria-hidden])')];
    const kept = new WeakSet(dots);
    let touched = 0;
    const observer = new MutationObserver((records) => {
      for (const { target } of records) {
        const cell = target instanceof Element ? target.closest('.board-hour') : null;
        if (cell && kept.has(cell)) touched += 1;
      }
    });
    observer.observe(document.querySelector('.board') ?? document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });
    const slider = document.querySelector<HTMLElement>('[role=slider]');
    for (let i = 0; i < 12; i += 1) {
      slider?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      await new Promise(requestAnimationFrame);
    }
    observer.disconnect();
    return touched;
  });
  expect(changed).toBe(0);
});
