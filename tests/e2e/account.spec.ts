import type { Page } from '@playwright/test';
import { FULL_BOARD, focused, LISBON, notice, openApp, SAO_PAULO, TOKYO } from './board';
import { expect, test } from './open-page';

test.use({ locale: 'en-GB', timezoneId: 'America/Sao_Paulo' });

const FIREBASE = /signed-in-.*\.js$/;
const ANA = { uid: 'ana', name: 'Ana', email: 'ana@example.com', photoUrl: null };
const signedIn = { 'timebuddy.account': JSON.stringify(ANA) };

/** Somebody signed in here before, and Firebase cannot be reached now. */
test.describe('the account, without its server', () => {
  test.use({ brokenFile: FIREBASE });

  const openSettings = (page: Page) => page.getByRole('button', { name: 'Settings' }).click();
  const settings = (page: Page) => page.getByRole('dialog', { name: 'Settings' });

  test('says aloud that the waiting cities do not fit', async ({ page }) => {
    await page.route(FIREBASE, (route) => route.abort());
    await openApp(page, {
      cities: FULL_BOARD,
      storage: { ...signedIn, 'timebuddy.leftovers': JSON.stringify([LISBON]) },
    });
    await openSettings(page);
    await settings(page).getByRole('button', { name: 'Add them to my board' }).click();
    // The settings would cover the notice.
    await expect(settings(page)).toBeHidden();
    await expect(notice(page)).toContainText('already has 20 cities besides yours');
    await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused();
  });

  test('gives the focus back after settings that a notice opened', async ({ page }) => {
    let fail = () => {};
    const wait = new Promise<void>((done) => {
      fail = done;
    });
    let isHeld = false;
    await page.route(FIREBASE, async (route) => {
      if (isHeld) await wait;
      await route.abort();
    });
    await openApp(page, { cities: [SAO_PAULO, TOKYO], storage: signedIn });
    await openSettings(page);
    await expect(settings(page).getByText('Ana', { exact: true })).toBeVisible();
    isHeld = true;
    await settings(page).getByRole('button', { name: 'Delete account' }).click();
    await settings(page).getByRole('button', { name: 'Delete for good' }).click();
    await page.keyboard.press('Escape');
    await expect(settings(page)).toBeHidden();
    fail();
    await notice(page).getByRole('button', { name: 'Settings' }).press('Enter');
    await expect(settings(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect.poll(() => focused(page)).toBe('content');
  });
});
