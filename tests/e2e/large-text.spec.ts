import type { Page } from '@playwright/test';
import { ask, cityButton, LISBON, notice, openApp, SAO_PAULO } from './board';
import { expect, expectNoSidewaysScroll, test } from './open-page';

test.use({ locale: 'en-GB', timezoneId: 'America/Sao_Paulo' });

/** The font size of the browser's own settings, where 16 is the usual one. */
async function setFontSize(page: Page, standard: number): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send('Page.setFontSizes', { fontSizes: { standard } });
}

const isCut = (page: Page, text: string) =>
  page
    .locator('.board-label')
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
