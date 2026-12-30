import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';

/**
 * Every test in tests/e2e uses this `test`: it fails when the page logs an
 * error or a file does not load, which a plain assertion would never notice.
 */
export const test = base.extend<{ failOnPageErrors: undefined }>({
  failOnPageErrors: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = [];
      // No test depends on somebody else's server being up.
      await page.route(
        (url) => url.origin !== new URL(baseURL ?? '').origin,
        (route) => route.fulfill({ body: '' }),
      );
      page.on('pageerror', (error) => problems.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(message.text());
      });
      page.on('response', (response) => {
        if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`);
      });
      await use(undefined);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export async function expectAccessible(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.impact} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
}

export async function expectNoSidewaysScroll(page: Page): Promise<void> {
  const { content, visible } = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    visible: document.documentElement.clientWidth,
  }));
  // Without the viewport tag a phone lays the page out wider and shrinks it.
  expect(visible).toBe(page.viewportSize()?.width);
  expect(content).toBe(visible);
}

export { expect };
