import type { Page } from '@playwright/test';
import { FULL_BOARD, grip, handle, LISBON, openApp, SAO_PAULO } from './board';
import { expect, test } from './open-page';

test.use({ locale: 'en-GB', timezoneId: 'America/Sao_Paulo' });

const H12 = { 'timebuddy.preferences': JSON.stringify({ version: 1, clock: 'h12' }) };

/** The numbers that can be read and have the knob over a part of them. */
const halfCovered = (page: Page) =>
  page.evaluate(() => {
    const knob = document.querySelector('.board-handle span')?.getBoundingClientRect();
    if (!knob) return ['no knob'];
    return [...document.querySelectorAll('.board-ruler-number')]
      .filter((number) => getComputedStyle(number).visibility === 'visible')
      .filter((number) => number.getClientRects().length > 0)
      .filter((number) => {
        const words = document.createRange();
        words.selectNodeContents(number);
        const { left, right, width } = words.getBoundingClientRect();
        return width > 1 && left < knob.right && right > knob.left;
      })
      .map((number) => number.textContent);
  });

test.describe('the ruler', () => {
  for (const width of [320, 390, 768, 1100, 1440]) {
    test(`has no number half under the knob, at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await openApp(page, { cities: [SAO_PAULO, LISBON], storage: H12 });
      expect(await halfCovered(page)).toEqual([]);
      await handle(page).press('Home');
      for (let hour = 0; hour < 24; hour += 1) {
        await expect.poll(() => halfCovered(page)).toEqual([]);
        // The hours and the quarters, which are where a number is half way out.
        await page.keyboard.press(hour % 2 ? 'PageUp' : 'ArrowRight');
      }
    });
  }

  for (const now of ['2026-12-30T03:05:00Z', '2026-12-31T02:55:00Z']) {
    test(`keeps the knob on its string at ${now.slice(11, 16)}`, async ({ page }) => {
      await openApp(page, { cities: [SAO_PAULO, LISBON], now });
      const middle = async (selector: string) => {
        const box = await page.locator(selector).boundingBox();
        return (box?.x ?? 0) + (box?.width ?? 0) / 2;
      };
      const string = await middle('.board-hand-now');
      expect(Math.abs((await middle('.board-stem')) - string)).toBeLessThan(0.6);
      const knob = await page.locator('.board-handle span').boundingBox();
      expect(knob?.x).toBeLessThan(string);
      expect((knob?.x ?? 0) + (knob?.width ?? 0)).toBeGreaterThan(string);
    });
  }

  test('never hides what has the focus on the way back up', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openApp(page, { cities: FULL_BOARD });
    await expect(grip(page, 'Branch 19')).toBeVisible();
    await page.getByRole('button', { name: 'Add a city' }).focus();
    const hidden: (string | null)[] = [];
    for (let stop = 0; stop < 30; stop += 1) {
      await page.keyboard.press('Shift+Tab');
      const name = await page.evaluate(() => {
        const ruler = document.querySelector('.board-top')?.getBoundingClientRect();
        const focused = document.activeElement?.getBoundingClientRect();
        const isHidden = focused && ruler && focused.top < ruler.bottom && ruler.top <= 0;
        return isHidden ? (document.activeElement?.getAttribute('aria-label') ?? '') : null;
      });
      if (name !== null) hidden.push(name);
    }
    expect(hidden).toEqual([]);
  });
});
