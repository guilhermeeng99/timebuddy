import { expect, expectAccessible, expectNoSidewaysScroll, test } from './open-page';

test.describe('in Portuguese', () => {
  test.use({ locale: 'pt-BR' });

  test('opens in Portuguese', async ({ page }) => {
    await page.goto('app/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('começa aqui');
  });
});

test('opens in English for everyone else', async ({ page }) => {
  await page.goto('app/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('starts here');
});

for (const theme of ['light', 'dark']) {
  test(`has no accessibility problem in the ${theme} theme`, async ({ page }) => {
    await page.goto('app/');
    await page.evaluate((name) => {
      document.documentElement.dataset.theme = name;
    }, theme);
    await expectAccessible(page);
  });
}

test('stays light when the system is dark', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('app/');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(241, 235, 252)');
});

test('asks nothing from other sites, not even its font', async ({ page, baseURL }) => {
  const outside: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== new URL(baseURL ?? '').origin)
      outside.push(request.url());
  });
  await page.goto('app/');
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family);
  });
  expect(loaded.join()).toContain('Hanken Grotesk Variable');
  expect(outside).toEqual([]);
});

test('fits a 320 px screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('app/');
  await expectNoSidewaysScroll(page);
});
