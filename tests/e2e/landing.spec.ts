import { expect, expectAccessible, expectNoSidewaysScroll, test } from './open-page';

test.use({ timezoneId: 'America/Sao_Paulo' });

test('shows the live grid, with the half-hour zone in half hours', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-07-15T15:37:20Z'));
  await page.goto('./');
  const rows = page.locator('#live-grid tbody tr');
  await expect(rows).toHaveCount(5);
  await expect(rows.nth(0)).toContainText('Your time');
  await expect(rows.nth(0).locator('.hour-now')).toHaveText('12');
  await expect(rows.nth(3).locator('.hour-now')).toHaveText('20:30');
});

test('leads to the app', async ({ page }) => {
  await page.goto('./');
  const links = page.getByRole('link', { name: /open (the )?app/i });
  await expect(links).toHaveCount(3);
  for (const link of await links.all()) await expect(link).toHaveAttribute('href', './app/');
  await links.first().click();
  await expect(page).toHaveURL(/\/timebuddy\/app\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('sends an old bookmark to the app', async ({ page }) => {
  await page.goto('./#/settings');
  await expect(page).toHaveURL(/\/timebuddy\/app\/#\/settings$/);
});

// The page came over exactly as it is online, defects included, and stage 6 of
// docs/rewrite/plano.md redraws it. This one reports by itself when it is fixed:
// turn `test.fail` back into `test` then.
test.fail('has no accessibility problem', async ({ page }) => {
  await page.goto('./');
  await expectAccessible(page);
});

// Online the header is 8 px too wide here, but only with its Google fonts, which
// these tests never load. Turn it on once the page serves its own font.
test.fixme('fits a 320 px screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./');
  await expectNoSidewaysScroll(page);
});
