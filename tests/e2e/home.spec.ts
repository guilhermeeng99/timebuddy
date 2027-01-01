import {
  cityButton,
  FULL_BOARD,
  grip,
  LISBON,
  line,
  NOWHERE,
  notice,
  openApp,
  order,
  row,
  TOKYO,
} from './board';
import {
  CITIES,
  expectOrder,
  homeMark,
  lifted,
  NAMES,
  offer,
  picker,
  undo,
  waitForDragging,
} from './lines';
import { expect, expectAccessible, expectNoSidewaysScroll, test } from './open-page';

test.use({ locale: 'en-GB', timezoneId: 'America/Sao_Paulo' });

test.describe('choosing which city is yours', () => {
  test('takes one of the board from the mark, and the focus goes along', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await homeMark(page).press('Enter');
    await offer(page, /^Tokyo/).press('Enter');
    await expectOrder(page, ['Tokyo', 'São Paulo', 'Lisbon', 'Mumbai']);
    await expect(row(page, 'Tokyo').locator(':focus')).toHaveCount(1);
  });

  test('never loses the focus with "Undo"', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await grip(page, 'Lisbon').press('ArrowUp');
    await undo(page).press('Enter');
    await expectOrder(page, NAMES);
    await expect(page.locator('.board :focus')).toHaveCount(1);
  });

  test('gives the lead back to the old home with "Undo", even if it moved', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await grip(page, 'Lisbon').press('ArrowUp');
    await grip(page, 'São Paulo').press('ArrowDown');
    await expectOrder(page, ['Lisbon', 'Mumbai', 'São Paulo', 'Tokyo']);
    await undo(page).click();
    await expect.poll(async () => (await order(page))[0]).toBe('São Paulo');
  });

  test('offers the city of this device, which joins the board', async ({ page }) => {
    await openApp(page, { cities: [LISBON, TOKYO] });
    await homeMark(page).click();
    await offer(page, /The time zone of this device/).click();
    await expectOrder(page, ['São Paulo', 'Lisbon', 'Tokyo']);
    await undo(page).click();
    await expectOrder(page, ['Lisbon', 'Tokyo']);
  });

  test('finds any other city by its name', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await homeMark(page).click();
    await page.getByLabel('Look for another city').fill('cair');
    await offer(page, /^Cairo/).press('Enter');
    await expectOrder(page, ['Cairo', ...NAMES]);
  });

  test('changes nothing with Esc, and the mark has the focus back', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await homeMark(page).press('Enter');
    await expect(picker(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(picker(page)).toHaveCount(0);
    await expect(homeMark(page)).toBeFocused();
    expect(await order(page)).toEqual(NAMES);
  });

  test('is a row of the settings as well', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    await offer(page, /^Lisbon/).click();
    await expectOrder(page, ['Lisbon', 'São Paulo', 'Mumbai', 'Tokyo']);
    await expect(cityButton(page, 'Lisbon')).toBeFocused();
  });

  test('speaks of the person, also under a board that somebody shared', async ({ page }) => {
    await openApp(page, { cities: CITIES, hash: '#c=london.dubai' });
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('dialog')).toContainText('Your citySão Paulo');
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    await expect(offer(page, /^São Paulo/)).toHaveAttribute('aria-current', 'true');
    await offer(page, /^Tokyo/).press('Enter');
    await expect(notice(page)).toContainText('Tokyo is your city now.');
    // Its line is on the board that is hidden.
    await expect(cityButton(page, 'London')).toBeFocused();
  });

  test('goes back with "Undo" to a city that nobody can place', async ({ page }) => {
    await openApp(page, { cities: [NOWHERE, LISBON, TOKYO] });
    await grip(page, 'Lisbon').press('ArrowUp');
    await undo(page).press('Enter');
    await expectOrder(page, ['Olympus', 'Lisbon', 'Tokyo']);
    await expect(cityButton(page, 'Olympus')).toBeFocused();
    // Also when the new one was not on the board.
    await homeMark(page).click();
    await page.getByLabel('Look for another city').fill('cairo');
    await offer(page, /^Cairo/).click();
    await undo(page).press('Enter');
    await expectOrder(page, ['Olympus', 'Lisbon', 'Tokyo']);
  });

  test('finds a line by its nickname', async ({ page }) => {
    await openApp(page, { cities: [LISBON, { ...TOKYO, nickname: 'Ana' }] });
    await homeMark(page).click();
    await page.getByLabel('Look for another city').fill('ana');
    await offer(page, /^Ana Tokyo/).click();
    await expect(notice(page)).toContainText('Ana is your city now.');
    await expectOrder(page, ['Ana', 'Lisbon']);
  });

  test('offers no second city in the time zone of this device', async ({ page }) => {
    const rio = line('rio-de-janeiro', 'America/Sao_Paulo', 'Rio de Janeiro');
    await openApp(page, { cities: [LISBON, rio] });
    await homeMark(page).click();
    await expect(offer(page, /^Rio de Janeiro/)).toContainText('The time zone of this device');
    await expect(picker(page).getByRole('listitem')).toHaveCount(2);
  });

  test('opens also from beside the mark, and from a hand that shakes', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await waitForDragging(page, grip(page, 'Tokyo'), row(page, 'Mumbai'));
    await page.evaluate(() => scrollTo(0, 0));
    const box = await homeMark(page).boundingBox();
    if (!box) throw new Error('no mark');
    const x = box.x + box.width / 2;
    for (const y of [box.y - 6, box.y + box.height + 6]) {
      await page.mouse.click(x, y);
      await expect(picker(page)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(picker(page)).toHaveCount(0);
    }
    await page.mouse.move(x, box.y + 2);
    await page.mouse.down();
    await page.mouse.move(x, box.y + box.height - 2, { steps: 4 });
    await expect(lifted(page)).toHaveCount(0);
    await page.mouse.up();
    await expect(picker(page)).toBeVisible();
  });

  test('is one click on the house under the mouse', async ({ page }) => {
    test.skip(test.info().project.name === 'phone', 'a finger finds it in the panel');
    await openApp(page, { cities: CITIES });
    const house = page.getByRole('button', { name: 'Make Mumbai my city' });
    await expect(house).toHaveCSS('opacity', '0');
    await row(page, 'Mumbai').hover();
    await expect(house).toHaveCSS('opacity', '1');
    await house.click();
    await expectOrder(page, ['Mumbai', 'São Paulo', 'Lisbon', 'Tokyo']);
    await expect(cityButton(page, 'Mumbai')).toBeFocused();
  });

  test('takes a double click on the house as one', async ({ page }) => {
    test.skip(test.info().project.name === 'phone', 'there is no house to click on a phone');
    await openApp(page, { cities: CITIES });
    await page.getByRole('button', { name: 'Make Mumbai my city' }).dblclick();
    await expectOrder(page, ['Mumbai', 'São Paulo', 'Lisbon', 'Tokyo']);
    await expect(notice(page)).toContainText('Mumbai is your city now.');
  });

  test('has no room for a new city on a full board', async ({ page }) => {
    await openApp(page, { cities: FULL_BOARD });
    await homeMark(page).click();
    await page.getByLabel('Look for another city').fill('lisbon');
    await offer(page, /^Lisbon/).click();
    await expect(notice(page)).toContainText('The board already has 20 cities besides yours.');
    expect(await order(page)).toEqual(FULL_BOARD.map(({ label }) => label));
  });

  for (const theme of ['light', 'dark']) {
    test(`is accessible in the ${theme} theme`, async ({ page }) => {
      const storage = { 'timebuddy.preferences': JSON.stringify({ version: 1, theme }) };
      await openApp(page, { cities: [LISBON, TOKYO], storage });
      await homeMark(page).click();
      await expect(picker(page)).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expectAccessible(page);
    });
  }

  test('fits a 320 px screen', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const nickname = 'Ana and the whole support team of Brazil';
    await openApp(page, { cities: [LISBON, { ...TOKYO, nickname }] });
    await homeMark(page).click();
    expect(await picker(page).evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
    await expectNoSidewaysScroll(page);
  });
});
