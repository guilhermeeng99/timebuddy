import type { Page } from '@playwright/test';
import { ask, box, clockOf, handle, LISBON, notice, openApp, row, SAO_PAULO } from './board';
import { expect, test } from './open-page';

test.use({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });

const READER = /answer-.*\.js$/;

/** Keeps the reader on its way until the function it gives back is called. */
async function holdReader(page: Page): Promise<() => void> {
  let arrive = () => {};
  const wait = new Promise<void>((done) => {
    arrive = done;
  });
  await page.route(READER, async (route) => {
    await wait;
    await route.continue();
  });
  return () => arrive();
}

test('a request typed before its reader arrives is not lost', async ({ page }) => {
  const arrive = await holdReader(page);
  await openApp(page, { cities: [SAO_PAULO, LISBON] });
  await ask(page, '15h em Lisboa');
  await expect(box(page)).toHaveValue('15h em Lisboa');
  await expect(page.getByText('Nada encontrado')).toBeHidden();
  arrive();
  await expect(clockOf(page, 'Lisboa')).toHaveText('15:00');
  await expect(box(page)).toHaveValue('');
});

test('an Enter that waits for the reader counts once', async ({ page }) => {
  const arrive = await holdReader(page);
  await openApp(page, { cities: [SAO_PAULO, LISBON] });
  await ask(page, 'Tóquio');
  await box(page).press('Enter');
  arrive();
  await expect(row(page, 'Tóquio')).toBeVisible();
  // A second time would say that the city is already there.
  await expect(notice(page)).toContainText('Tóquio entrou no quadro.');
});

test('changing the text takes back an Enter that waits', async ({ page }) => {
  const arrive = await holdReader(page);
  await openApp(page, { cities: [SAO_PAULO, LISBON] });
  await ask(page, 'Tóquio');
  await box(page).fill('Cairo');
  arrive();
  await expect(page.getByRole('option')).toContainText(['Adicionar Cairo']);
  await expect(box(page)).toHaveValue('Cairo');
  await expect(row(page, 'Tóquio')).toBeHidden();
});

test.describe('without the part that reads the box', () => {
  test.use({ brokenFile: READER });

  test('the person hears it, and the next letter tries again', async ({ page }) => {
    let isDown = true;
    await page.route(READER, (route) =>
      isDown ? route.fulfill({ status: 503 }) : route.continue(),
    );
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await box(page).focus();
    await expect(notice(page)).toContainText('Não deu para abrir.');
    isDown = false;
    await box(page).pressSequentially('toq');
    await expect(page.getByRole('option')).toContainText(['Adicionar Tóquio']);
    await box(page).press('Enter');
    await expect(row(page, 'Tóquio')).toBeVisible();
  });
});

for (const [when, now] of [
  ['starts', '2026-12-30T03:02:00Z'],
  ['ends', '2026-12-31T02:58:00Z'],
] as const) {
  test(`the dot of now touches its line when the day ${when}`, async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON], now });
    const dot = await handle(page).locator('span').boundingBox();
    const hand = await page.locator('.board-hand-now').boundingBox();
    if (!dot || !hand) throw new Error('nothing to measure');
    const middle = hand.x + hand.width / 2;
    expect(dot.x).toBeLessThanOrEqual(middle + 2.5);
    expect(dot.x + dot.width).toBeGreaterThanOrEqual(middle);
    const extra = await page
      .locator('.board-scroll')
      .evaluate((node) => node.scrollWidth - node.clientWidth);
    if (test.info().project.name === 'desktop') expect(extra).toBe(0);
  });
}
