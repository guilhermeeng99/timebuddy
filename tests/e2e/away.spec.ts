import type { Page } from '@playwright/test';
import { LISBON, NEW_YORK, openApp, SAO_PAULO } from './board';
import { expect, test } from './open-page';

test.use({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });

const MINUTE = 60_000;

const setHidden = (page: Page, isHidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
    const state = hidden ? 'hidden' : 'visible';
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, isHidden);

async function goAway(page: Page, minutes: number): Promise<void> {
  await setHidden(page, true);
  await page.clock.fastForward(minutes * MINUTE);
  await setHidden(page, false);
}

const scrolled = (page: Page) => page.locator('.board-scroll').evaluate((node) => node.scrollLeft);
const isNowInSight = (page: Page) =>
  page.locator('.board-hand-now').evaluate((hand) => {
    const { left } = hand.getBoundingClientRect();
    return left > 0 && left < innerWidth;
  });

/** On a phone the day does not fit, so the present can be out of sight. */
test.describe('somebody who comes back to the page', () => {
  test.use({ viewport: { width: 390, height: 800 } });
  const cities = [SAO_PAULO, LISBON, NEW_YORK];

  test('hours later finds the present on the screen', async ({ page }) => {
    // From 9:00 to 18:00 of the same day.
    await openApp(page, { cities, now: '2026-12-30T12:00:00Z' });
    await goAway(page, 9 * 60);
    await expect.poll(() => isNowInSight(page)).toBe(true);
  });

  test('on another day finds the present on the screen', async ({ page }) => {
    await openApp(page, { cities, now: '2026-12-31T02:50:00Z' });
    await goAway(page, 30);
    await expect.poll(() => isNowInSight(page)).toBe(true);
  });

  test('a moment later finds the hours where they were left', async ({ page }) => {
    await openApp(page, { cities, now: '2026-12-30T12:00:00Z' });
    await page.locator('.board-scroll').evaluate((node) => node.scrollTo({ left: 700 }));
    const before = await scrolled(page);
    await goAway(page, 2);
    await page.clock.runFor(100);
    expect(await scrolled(page)).toBe(before);
    expect(await isNowInSight(page)).toBe(false);
  });
});
