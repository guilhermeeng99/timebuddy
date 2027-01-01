import type { Page } from '@playwright/test';
import {
  box,
  clockOf,
  FULL_BOARD,
  handle,
  LISBON,
  MUMBAI,
  NOWHERE,
  openApp,
  row,
  SAO_PAULO,
  TOKYO,
} from './board';
import { expect, test } from './open-page';

test.use({ locale: 'en-GB', timezoneId: 'America/Sao_Paulo' });

const card = (page: Page) => page.getByRole('region', { name: 'Who can talk' });

test.describe('who can talk', () => {
  test('is counted at the moment on the screen', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON, TOKYO] });
    // 10:20, 13:20 and 22:20.
    await expect(card(page)).toContainText('2 of 3 can talk');
    await handle(page).press('Home');
    await expect(card(page)).toContainText('1 of 3 can talk');
  });

  test('has a button that goes to the best hour, and then sends it', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, MUMBAI] });
    await expect(card(page)).toContainText('1 of 2 can talk');
    // The one of today is over: both are around only from 8:00 to 9:30 in São Paulo.
    const go = card(page).getByRole('button', { name: 'Best hour for everyone tomorrow, 08:00' });
    await go.click();
    await expect(clockOf(page, 'São Paulo')).toHaveText('08:00');
    await expect(clockOf(page, 'Mumbai')).toHaveText('16:30');
    await expect(page.locator('.day-bar')).toContainText('Thu 31 Dec');
    await expect(card(page)).toContainText('Both can talk');
    await expect(page.locator('p[aria-live]')).toContainText('2 of 2 can talk');
    await card(page).getByRole('button', { name: 'Send this hour' }).click();
    await expect(page.getByRole('dialog', { name: 'Share' })).toBeVisible();
  });

  test('sends the present when it gets no better', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await expect(card(page)).toContainText('Both can talk');
    await expect(card(page).getByRole('button')).toHaveText('Send this hour');
  });

  test('names an hour of a past date, and never the present', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, MUMBAI] });
    await page.getByRole('button', { name: 'Previous day' }).click();
    const go = card(page).getByRole('button', { name: 'Best hour for everyone 08:00' });
    await go.click();
    await expect(clockOf(page, 'São Paulo')).toHaveText('08:00');
    await expect(page.locator('.day-bar')).toContainText('Tue 29 Dec');
  });

  test('takes a double click for one', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, MUMBAI] });
    await card(page).getByRole('button').dblclick();
    await expect(card(page).getByRole('button')).toHaveText('Send this hour');
    await expect(clockOf(page, 'São Paulo')).toHaveText('08:00');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('waits for tomorrow when today it would wake somebody up', async ({ page }) => {
    // 23:10 in São Paulo, which is asleep, and 11:10 in Tokyo. They are never at work together.
    await openApp(page, { cities: [SAO_PAULO, TOKYO], now: '2026-12-31T02:10:00Z' });
    await expect(card(page).getByRole('button')).toHaveText(/^Kindest hour\s*tomorrow, 09:00/);
  });

  test('is said again when the same hour is chosen again', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, MUMBAI] });
    const heard = page.locator('p[aria-live]');
    await card(page).getByRole('button').click();
    await expect(heard).toContainText('2 of 2 can talk');
    const first = await heard.evaluate((node) => node.textContent);
    await handle(page).press('Escape');
    await card(page).getByRole('button').click();
    await expect(card(page).getByRole('button')).toHaveText('Send this hour');
    expect(await heard.evaluate((node) => node.textContent)).not.toBe(first);
  });

  test('leaves out a zone nobody knows, and gives it no bar', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON, NOWHERE] });
    await expect(card(page)).toContainText('Both can talk');
    await expect(row(page, 'Lisbon').locator('.level')).toHaveAttribute('data-band', 'work');
    await expect(row(page, 'Olympus').locator('.level-lost')).toHaveText('?');
  });

  test('is no news with one city', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO] });
    await expect(card(page)).toHaveCount(0);
  });
});

test.describe('the board', () => {
  test('ends with a way to add a city, which goes to the box', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await page.getByRole('button', { name: 'Add a city' }).click();
    await expect(box(page)).toBeFocused();
    await expect(box(page)).toBeInViewport();
  });

  test('keeps its ruler in sight while the cities go by', async ({ page }) => {
    await openApp(page, { cities: FULL_BOARD });
    await page.evaluate(() => scrollTo(0, 1000));
    await expect(handle(page)).toBeInViewport();
    await handle(page).press('ArrowRight');
    await expect(handle(page)).toHaveAttribute('aria-valuetext', /^10:30/);
  });
});
