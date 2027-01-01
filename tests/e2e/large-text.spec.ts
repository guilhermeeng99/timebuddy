import type { Page } from '@playwright/test';
import {
  ask,
  cityButton,
  handle,
  LISBON,
  notice,
  openApp,
  SAO_PAULO,
  SYDNEY,
  TOKYO,
} from './board';
import { expect, expectNoSidewaysScroll, test } from './open-page';

test.use({ locale: 'en-GB', timezoneId: 'America/Sao_Paulo' });

/** The font size of the browser's own settings, where 16 is the usual one. */
async function setFontSize(page: Page, standard: number): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send('Page.setFontSizes', { fontSizes: { standard } });
}

const isCut = (page: Page, text: string) =>
  page
    .locator('.day-bar')
    .getByText(text)
    .evaluate((node) => node.scrollWidth > node.clientWidth);

test.describe('with the text at twice its size', () => {
  for (const width of [390, 740, 1280]) {
    test(`the date is whole at ${width} px`, async ({ page }) => {
      await setFontSize(page, 32);
      await page.setViewportSize({ width, height: 800 });
      await openApp(page, { cities: [SAO_PAULO, LISBON] });
      expect(await isCut(page, 'Wed 30 Dec')).toBe(false);
      // As long as they get: September is the only month with four letters.
      await ask(page, '22/09/2027 10h');
      expect(await isCut(page, 'Wed, 22 Sept 2027')).toBe(false);
    });
  }

  for (const width of [320, 360, 640, 768, 1280]) {
    test(`an hour that is chosen moves and widens nothing at ${width} px`, async ({ page }) => {
      await setFontSize(page, 32);
      await page.setViewportSize({ width, height: 800 });
      await openApp(page, { cities: [SAO_PAULO, LISBON] });
      const top = async () => (await page.locator('.board').boundingBox())?.y;
      const before = await top();
      await handle(page).press('PageUp');
      await expect(page.locator('#back-to-now')).toBeVisible();
      expect(await top()).toBe(before);
      await expectNoSidewaysScroll(page);
    });
  }

  test('a city where it is already tomorrow keeps its height on a phone', async ({ page }) => {
    await setFontSize(page, 32);
    await page.setViewportSize({ width: 390, height: 800 });
    await openApp(page, { cities: [SAO_PAULO, TOKYO, SYDNEY] });
    const height = async () => (await page.locator('.board').boundingBox())?.height;
    await handle(page).press('Home');
    const seen = new Set<number | undefined>();
    for (let hour = 0; hour < 24; hour += 1) {
      seen.add(await height());
      await page.keyboard.press('PageUp');
    }
    expect([...seen]).toHaveLength(1);
  });

  test('the arrows of the day stay inside their bar', async ({ page }) => {
    await setFontSize(page, 32);
    await page.setViewportSize({ width: 390, height: 800 });
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    const bar = await page.locator('.day-bar').boundingBox();
    const arrow = await page.getByRole('button', { name: 'Next day' }).boundingBox();
    expect(arrow?.height).toBe(44);
    expect(arrow?.y).toBe(bar?.y);
  });

  test('the cities that could be home keep their names', async ({ page }) => {
    await setFontSize(page, 32);
    await page.setViewportSize({ width: 360, height: 800 });
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await page.getByRole('button', { name: /^Your city: / }).click();
    const dialog = page.getByRole('dialog', { name: 'Which city is yours?' });
    for (const name of ['São Paulo', 'Lisbon']) {
      const isWhole = await dialog
        .getByText(name, { exact: true })
        .evaluate((node) => node.clientWidth > 0 && node.scrollWidth <= node.clientWidth);
      expect(isWhole, name).toBe(true);
    }
  });

  for (const path of ['app/', './']) {
    test(`${path} does not scroll sideways on a phone`, async ({ page }) => {
      await setFontSize(page, 32);
      await page.setViewportSize({ width: 390, height: 800 });
      await page.goto(path);
      await expect(page.getByRole(path === 'app/' ? 'combobox' : 'heading').first()).toBeVisible();
      await expectNoSidewaysScroll(page);
    });
  }
});

test('a nickname in one long word leaves the way back on the screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const nickname = 'W'.repeat(40);
  await openApp(page, { cities: [SAO_PAULO, { ...LISBON, nickname }] });
  await cityButton(page, `${nickname}, Lisbon`).click();
  await page.getByRole('button', { name: 'Remove from the board' }).click();
  const undo = await notice(page).getByRole('button', { name: 'Undo' }).boundingBox();
  expect(undo?.x).toBeGreaterThan(0);
  expect((undo?.x ?? 0) + (undo?.width ?? 0)).toBeLessThan(320);
});
