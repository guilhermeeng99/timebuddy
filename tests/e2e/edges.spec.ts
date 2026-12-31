import type { Page } from '@playwright/test';
import {
  ask,
  box,
  cityButton,
  clockOf,
  FULL_BOARD,
  handle,
  LISBON,
  LONDON,
  line,
  NEW_YORK,
  NOWHERE,
  notice,
  openApp,
  row,
  SAO_PAULO,
  SYDNEY,
  TOKYO,
} from './board';
import { expect, expectNoSidewaysScroll, isLost, test } from './open-page';

test.use({ locale: 'en-GB', timezoneId: 'America/Sao_Paulo' });

const names = (page: Page) => page.locator('.board-row [id^="city-"]');
const yellow = (page: Page) => page.locator('.board-shared');

test.describe('a browser that does not save', () => {
  test('keeps the cities on the screen and says so while it lasts', async ({ page }) => {
    await page.addInitScript(() => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key.startsWith('timebuddy.') && sessionStorage.getItem('full')) {
          throw new DOMException('full', 'QuotaExceededError');
        }
        write.call(this, key, value);
      };
    });
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await page.evaluate(() => sessionStorage.setItem('full', '1'));
    await ask(page, 'Tokyo');
    await expect(clockOf(page, 'Tokyo')).toHaveText('22:20');
    await expect(page.getByRole('alert')).toContainText('is not letting us save');
    await page.evaluate(() => sessionStorage.removeItem('full'));
    await ask(page, 'London');
    await expect(page.getByRole('alert')).toBeHidden();
    await page.reload();
    await expect(names(page)).toHaveText(['São Paulo', 'Lisbon', 'Tokyo', 'London']);
  });

  test('still works when it does not even let us read', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('blocked', 'SecurityError');
        },
      });
    });
    await page.clock.install({ time: new Date('2026-12-30T13:20:00Z') });
    await page.goto('app/');
    await page.getByRole('button', { name: 'Lisbon', exact: true }).click();
    await expect(clockOf(page, 'Lisbon')).toHaveText('13:20');
    await expect(page.getByRole('alert')).toContainText('is not letting us save');
  });
});

test.describe('a full board', () => {
  test('gives a removed city back only when there is room', async ({ page }) => {
    await openApp(page, { cities: FULL_BOARD });
    await cityButton(page, 'Branch 3').click();
    await page.getByRole('button', { name: 'Remove from the board' }).click();
    await ask(page, 'Dubai');
    await expect(page.getByText('Dubai joined the board.')).toBeVisible();
    await ask(page, 'Lisbon');
    await expect(page.getByText('already has 20 cities besides yours')).toBeVisible();
    await expect(names(page)).toHaveCount(21);
  });

  test('keeps a shared board in sight when it does not all fit', async ({ page }) => {
    await openApp(page, { cities: FULL_BOARD.slice(0, 20), hash: '#c=london.lisbon.dubai' });
    await page.getByRole('button', { name: 'Add to my board' }).click();
    await expect(
      page.getByText('One city joined your board. There was no room for Lisbon and Dubai'),
    ).toBeVisible();
    await expect(page.getByText('Somebody shared these cities')).toBeVisible();
  });

  test('keeps what was left behind at sign-in until it fits', async ({ page }) => {
    const leftovers = JSON.stringify([LISBON]);
    await openApp(page, { cities: FULL_BOARD, storage: { 'timebuddy.leftovers': leftovers } });
    await page.getByRole('button', { name: 'Add them to my board' }).click();
    await expect(page.getByText('already has 20 cities besides yours')).toBeVisible();
    await expect(page.getByText('Only this browser had Lisbon.')).toBeVisible();
  });
});

test('an "Undo" that finds no room stays while the focus is on it', async ({ page, context }) => {
  await openApp(page, { cities: FULL_BOARD });
  await cityButton(page, 'Branch 3').click();
  await page.getByRole('button', { name: 'Remove from the board' }).click();
  const other = await context.newPage();
  await openApp(other, { cities: FULL_BOARD.filter(({ key }) => key !== 'zone-3') });
  await ask(other, 'Dubai');
  await expect(names(page)).toHaveCount(21);
  await page.getByRole('button', { name: 'Undo' }).press('Enter');
  await expect(notice(page)).toContainText('already has 20 cities besides yours');
  await page.clock.runFor(9000);
  await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused();
});

test.describe('a link', () => {
  test('with one city does not offer to change a board that is hidden', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON], hash: '#c=london' });
    await expect(clockOf(page, 'London')).toHaveText('13:20');
    await expect(page.getByText('Which cities do you talk to?')).toBeHidden();
    await box(page).fill('Tokyo');
    await expect(page.getByRole('option')).toContainText('Compare with Tokyo');
    await box(page).press('Enter');
    await expect(page.getByText('Just to compare')).toBeVisible();
    await page.getByRole('button', { name: 'Go to my board' }).click();
    await expect(names(page)).toHaveText(['São Paulo', 'Lisbon']);
  });

  test('that arrived broken says so and leaves the board alone', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON], hash: '#c=%E0%A4%A' });
    await expect(page.getByText('This link arrived incomplete.')).toBeVisible();
    await expect(names(page)).toHaveText(['São Paulo', 'Lisbon']);
  });
});

/** The hours of the day on the screen that are said to work for everyone, on the hour. */
async function goodHours(page: Page): Promise<string[]> {
  const good: string[] = [];
  await handle(page).press('Home');
  for (let hour = 0; hour < 24; hour += 1) {
    const said = (await handle(page).getAttribute('aria-valuetext')) ?? '';
    if (said.endsWith(', works for everyone')) good.push(said.slice(0, 5));
    await page.keyboard.press('PageUp');
  }
  return good;
}
const hours = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, i) => `${String(first + i).padStart(2, '0')}:00`);

test.describe('a zone nobody knows', () => {
  test('is not counted among everyone, and its line says so', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON, NOWHERE] });
    await expect(row(page, 'Olympus')).toContainText('Pick the city again.');
    await expect(yellow(page)).toHaveCount(1);
    expect(await goodHours(page)).toEqual(hours(8, 14));
  });

  test('at home leaves the hours in UTC, by name, and the box still converts', async ({ page }) => {
    await openApp(page, { cities: [NOWHERE, LISBON, LONDON] });
    await expect(page.getByText('the hours at the top are in UTC')).toBeVisible();
    await expect(row(page, 'Olympus')).toContainText('Pick the city again.');
    await expect(yellow(page)).toHaveCount(1);
    expect(await goodHours(page)).toEqual(hours(8, 17));
    await expect(handle(page)).toHaveAttribute('aria-label', 'Hour to compare, in UTC');
    await ask(page, '15h in Lisbon');
    await expect(clockOf(page, 'Lisbon')).toHaveText('15:00');
  });

  test('is not replaced by a city that is already there', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON, NOWHERE] });
    await cityButton(page, 'Olympus').click();
    await page.getByLabel('Choose the city again').fill('lisbon');
    await page.getByRole('dialog').getByRole('button', { name: 'Lisbon' }).click();
    await expect(page.getByRole('dialog')).toContainText('Your board already has Lisbon.');
  });
});

test.describe('the screen', () => {
  test('survives a part that did not load', async ({ page }) => {
    // The other tests must not see an error on the console: this one causes it.
    let isDown = true;
    await page.route(/panels-.*\.js$/, (route) =>
      isDown
        ? route.fulfill({ body: 'throw 0', contentType: 'text/javascript' })
        : route.continue(),
    );
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByText('We could not open this.')).toBeVisible();
    await expect(clockOf(page, 'Lisbon')).toHaveText('13:20');
    isDown = false;
    await page.reload();
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  });

  /** Where the board is through a whole day of choosing. One place, if nothing moves it. */
  const placesOfBoard = async (page: Page) => {
    const top = async () => (await page.locator('.board').boundingBox())?.y;
    const places = new Set([await top()]);
    await handle(page).press('Home');
    for (let hour = 0; hour < 24; hour += 1) {
      places.add(await top());
      await page.keyboard.press('PageUp');
    }
    return [...places];
  };
  const LONG_NAMES = [
    line('mexico-city', 'America/Mexico_City', 'Mexico City'),
    line('los-angeles', 'America/Los_Angeles', 'Los Angeles'),
    line('buenos-aires', 'America/Argentina/Buenos_Aires', 'Buenos Aires'),
    SYDNEY,
    TOKYO,
    LONDON,
  ];

  for (const width of [320, 360, 375, 640, 768, 1100, 1280]) {
    test(`does not move the board under a choice, at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      // With AM and PM the clocks and the handle are at their widest.
      const preferences = JSON.stringify({ version: 1, clock: 'h12' });
      await openApp(page, {
        cities: LONG_NAMES,
        storage: { 'timebuddy.preferences': preferences },
      });
      expect(await placesOfBoard(page)).toHaveLength(1);
      // Its button came into the bar on the way, beside the box.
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

  test('cuts a long nickname on the line, not in the panel', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    const nickname = 'Maria Aparecida e o time de Moçambique';
    const cities = [SAO_PAULO, { ...TOKYO, nickname }, { ...SYDNEY, nickname }, NEW_YORK];
    await openApp(page, { cities });
    expect(await placesOfBoard(page)).toHaveLength(1);
    const name = cityButton(page, `${nickname}, Tokyo`);
    expect(await name.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
    await expectNoSidewaysScroll(page);
    await name.click();
    await expect(page.getByLabel('Name for this line')).toHaveValue(nickname);
  });

  test('keeps the line of the hour behind the words about a visitor', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await ask(page, '15h in Dubai');
    const words = page.getByText('Not on your board');
    await expect(words).toBeVisible();
    await expect(words).toHaveCSS('background-color', 'rgb(241, 235, 252)');
  });

  test('keeps answering when there is one city and an hour is chosen', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO] });
    await handle(page).press('PageUp');
    // One city always agrees with itself, which is no news.
    await expect(handle(page)).toHaveAttribute('aria-valuetext', '11:15');
    await expect(yellow(page)).toHaveCount(0);
    await expect(page.getByText('Which cities do you talk to?')).toBeVisible();
  });

  test('keeps the name of an unknown zone in sight beside its message', async ({ page }) => {
    await page.setViewportSize({ width: 740, height: 700 });
    await openApp(page, { cities: [SAO_PAULO, LISBON, NOWHERE] });
    await page.locator('.board-scroll').evaluate((node) => {
      node.scrollLeft = node.scrollWidth;
    });
    const name = cityButton(page, 'Olympus');
    // A click would scroll the message out of the way first.
    const isOnTop = await name.evaluate((node) => {
      const { left, top } = node.getBoundingClientRect();
      return node.contains(document.elementFromPoint(left + 5, top + 8));
    });
    expect(isOnTop).toBe(true);
  });

  test('shows the working hours whole at 320 px, with AM and PM', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const preferences = JSON.stringify({ version: 1, clock: 'h12' });
    await openApp(page, {
      cities: [SAO_PAULO, LISBON],
      storage: { 'timebuddy.preferences': preferences },
    });
    await page.getByRole('button', { name: 'Settings' }).click();
    const select = page.getByRole('dialog').getByLabel('From', { exact: true });
    // The text needs 68 px, and the arrow and the edges take 54.
    expect((await select.boundingBox())?.width).toBeGreaterThan(130);
    await expectNoSidewaysScroll(page);
  });

  test('keeps its marks in forced colours', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    const marks = ['.board-dot-work', '.board-dot-off', '.board-shared', '.board-hand-now'];
    for (const mark of marks) {
      expect(await isLost(page.locator(`.board ${mark}`), 'backgroundColor'), mark).toBe(false);
    }
  });

  test('keeps the edges of what floats in forced colours', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await ask(page, 'Dubai');
    expect(await isLost(notice(page).locator('> div'), 'borderTopColor')).toBe(false);
    await page.getByRole('button', { name: 'Share' }).click();
    expect(await isLost(page.getByRole('dialog'), 'borderTopColor')).toBe(false);
    expect(await isLost(page.getByRole('button', { name: 'Copy link' }), 'borderTopColor')).toBe(
      false,
    );
  });
});

test.describe('a part of the screen that did not arrive', () => {
  test.use({ brokenFile: /panels-.*\.js$/ });

  test('is asked for again each time a panel opens', async ({ page }) => {
    let isDown = true;
    await page.route(/panels-.*\.js$/, (route) =>
      isDown ? route.fulfill({ status: 503 }) : route.continue(),
    );
    const leftovers = JSON.stringify([TOKYO]);
    await openApp(page, {
      cities: [SAO_PAULO, LISBON],
      storage: { 'timebuddy.leftovers': leftovers },
    });
    for (const opener of [null, 'Settings', 'Lisbon: details']) {
      if (opener) await page.getByRole('button', { name: opener }).click();
      await expect(notice(page)).toContainText('We could not open this.');
      await notice(page).getByRole('button', { name: 'Close' }).click();
      await expect(notice(page)).toBeEmpty();
    }
    isDown = false;
    await page.getByRole('button', { name: 'Share' }).click();
    await expect(page.getByRole('dialog', { name: 'Share' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('Only this browser had Tokyo.')).toBeVisible();
  });
});

test('selecting a nickname with the mouse does not close the panel', async ({ page }) => {
  test.skip(test.info().project.name === 'phone', 'there is no mouse to drag');
  await openApp(page, { cities: [SAO_PAULO, LISBON] });
  await cityButton(page, 'Lisbon').click();
  const field = page.getByLabel('Name for this line');
  await field.fill('Ana Maria');
  const area = await field.boundingBox();
  if (!area) throw new Error('no field');
  await page.mouse.move(area.x + 90, area.y + 20);
  await page.mouse.down();
  await page.mouse.move(area.x - 120, area.y + 20, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('asking for the present leaves the chosen hour', async ({ page }) => {
  await openApp(page, { cities: [SAO_PAULO, LISBON] });
  await ask(page, '18h');
  await expect(clockOf(page, 'Lisbon')).toHaveText('21:00');
  await ask(page, 'what time is it in Lisbon now?');
  await expect(clockOf(page, 'Lisbon')).toHaveText('13:20');
});

test('shows the link when the browser does not let it be copied', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('no'));
  });
  await openApp(page, { cities: [SAO_PAULO, LISBON] });
  await page.getByRole('button', { name: 'Share' }).click();
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByText('The browser did not let us copy.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Link' })).toHaveValue(/#c=sao-paulo\.lisbon$/);
});
