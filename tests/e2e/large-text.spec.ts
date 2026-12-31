import type { Page } from '@playwright/test';
import { ask, LISBON, notice, openApp, SAO_PAULO } from './board';
import { expect, expectNoSidewaysScroll, test } from './open-page';

test.use({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });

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
      expect(await isCut(page, 'Qua, 30 de dez')).toBe(false);
      await ask(page, '27/03/2027 10h');
      expect(await isCut(page, 'Sáb, 27 de mar de 2027')).toBe(false);
    });
  }

  for (const path of ['app/', 'pt/', './']) {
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
  await page.getByRole('button', { name: `${nickname}, Lisboa: detalhes` }).click();
  await page.getByRole('button', { name: 'Remover do quadro' }).click();
  const undo = await notice(page).getByRole('button', { name: 'Desfazer' }).boundingBox();
  expect(undo?.x).toBeGreaterThan(0);
  expect((undo?.x ?? 0) + (undo?.width ?? 0)).toBeLessThan(320);
});
