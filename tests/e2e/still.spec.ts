import type { JSHandle, Page } from '@playwright/test';
import { cityButton, grip, handle, LISBON, openApp, order, row, SAO_PAULO } from './board';
import { CITIES, chooseTheme, html, type Seen, watch } from './movement';
import { expect, test } from './open-page';

test.use({ locale: 'en-GB', timezoneId: 'America/Sao_Paulo' });

test.describe('with less motion', () => {
  /** Nothing has moved, nothing flew, and nothing is on its way. */
  async function expectStill(page: Page, seen: JSHandle<Seen>) {
    // Longer than anything waits before it moves.
    await page.clock.runFor(2000);
    await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
    const names = await seen.evaluate(({ effects }) =>
      [...effects].map(({ target, pseudoElement }) => `${target?.className}${pseudoElement ?? ''}`),
    );
    expect(names).toEqual([]);
    expect(await seen.evaluate(({ clouds }) => clouds)).toBe(0);
  }

  test('an hour that works for everyone is only green', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    const seen = await watch(page);
    await handle(page).press('PageUp');
    expect(await handle(page).getAttribute('class')).toContain('board-handle-good');
    expect(await handle(page).getAttribute('aria-valuetext')).toBe('11:15, works for everyone');
    await expectStill(page, seen);
  });

  test('a line is on its new place at once', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    const seen = await watch(page);
    // On the board, and not on the screen: a phone may scroll to what is pressed.
    const placeOf = (name: string) =>
      row(page, name).evaluate((line: HTMLElement) => line.getBoundingClientRect().top + scrollY);
    const second = await placeOf('Lisbon');
    await grip(page, 'Tokyo').press('ArrowUp');
    expect(await placeOf('Tokyo')).toBe(second);
    await expectStill(page, seen);
  });

  test('a new city of one’s own flies nothing', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    const seen = await watch(page);
    await grip(page, 'Lisbon').press('ArrowUp');
    expect(await order(page)).toEqual(['Lisbon', 'São Paulo', 'Tokyo']);
    await expectStill(page, seen);
  });

  test('a panel is there and gone at once', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    const seen = await watch(page);
    await cityButton(page, 'Lisbon').press('Enter');
    const close = page.getByRole('dialog').getByRole('button', { name: 'Close' });
    const left = await close.evaluate(async (button: HTMLElement) => {
      // Long enough on the screen for `watch` to have seen it come.
      await new Promise(requestAnimationFrame);
      button.click();
      await new Promise(requestAnimationFrame);
      return document.querySelectorAll('dialog, .veil').length;
    });
    expect(left).toBe(0);
    await expectStill(page, seen);
  });

  test('the dark theme is there at once', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
    const seen = await watch(page);
    await chooseTheme(page, 'Dark');
    expect(await html(page).getAttribute('data-theme')).toBe('dark');
    await expectStill(page, seen);
  });
});
