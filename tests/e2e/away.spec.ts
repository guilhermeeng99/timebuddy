import type { Page } from '@playwright/test';
import { ask, clockOf, handle, LISBON, NEW_YORK, openApp, SAO_PAULO } from './board';
import { expect, test } from './open-page';

test.use({ locale: 'en-GB', timezoneId: 'America/Sao_Paulo' });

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

const isNowInSight = (page: Page) =>
  page.locator('.board-hand-now').evaluate((hand) => {
    const { left } = hand.getBoundingClientRect();
    return left > 0 && left < innerWidth;
  });

test.describe('somebody who comes back to the page', () => {
  const cities = [SAO_PAULO, LISBON, NEW_YORK];

  test('hours later finds the present on the screen', async ({ page }) => {
    // From 9:00 to 18:00 of the same day.
    await openApp(page, { cities, now: '2026-12-30T12:00:00Z' });
    await goAway(page, 9 * 60);
    await expect(clockOf(page, 'São Paulo')).toHaveText('18:00');
    expect(await isNowInSight(page)).toBe(true);
  });

  test('on another day finds the present on the screen', async ({ page }) => {
    await openApp(page, { cities, now: '2026-12-31T02:50:00Z' });
    await goAway(page, 30);
    await expect(clockOf(page, 'São Paulo')).toHaveText('00:20');
    await expect.poll(() => isNowInSight(page)).toBe(true);
  });

  test('a moment later finds the hour that was chosen', async ({ page }) => {
    await openApp(page, { cities, now: '2026-12-30T12:00:00Z' });
    await ask(page, '18h');
    await goAway(page, 2);
    await expect(clockOf(page, 'São Paulo')).toHaveText('18:00');
    await expect(handle(page)).toHaveAttribute('aria-valuetext', /^18:00/);
  });
});
