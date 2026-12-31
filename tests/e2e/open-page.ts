import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Locator, type Page } from '@playwright/test';

/**
 * Every test in tests/e2e uses this `test`: it fails when the page logs an
 * error or a file does not load, which a plain assertion would never notice.
 */
export const test = base.extend<{ brokenFile: RegExp | null; failOnPageErrors: undefined }>({
  /** A file that the test breaks on purpose, so what the page logs about it is no news. */
  brokenFile: [null, { option: true }],
  failOnPageErrors: [
    async ({ page, baseURL, brokenFile }, use) => {
      const problems: string[] = [];
      const isExpected = (address: string) => brokenFile?.test(address) ?? false;
      // No test depends on somebody else's server being up.
      await page.route(
        (url) => url.origin !== new URL(baseURL ?? '').origin,
        (route) => route.fulfill({ body: '' }),
      );
      page.on('pageerror', (error) => problems.push(error.message));
      page.on('console', (message) => {
        if (message.type() !== 'error' || isExpected(message.location().url)) return;
        problems.push(message.text());
      });
      page.on('response', (response) => {
        if (response.status() < 400 || isExpected(response.url())) return;
        problems.push(`${response.status()} ${response.url()}`);
      });
      await use(undefined);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

/** Waits for what is still changing colour, because half a colour fails. */
export async function expectAccessible(page: Page): Promise<void> {
  await page.evaluate(() => {
    const ends = document
      .getAnimations()
      .filter(({ effect }) => effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY);
    return Promise.allSettled(ends.map(({ finished }) => finished));
  });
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

/**
 * Whether a mark cannot be told from the page behind it. Forced colours take a background
 * away in two ways: painted as the canvas, or with no opacity at all.
 */
export const isLost = (
  mark: Locator,
  property: 'backgroundColor' | 'borderTopColor',
): Promise<boolean> =>
  mark.first().evaluate((node, name) => {
    const { [name]: colour, borderTopWidth } = getComputedStyle(node);
    const canvas = getComputedStyle(document.body).backgroundColor;
    if (name === 'borderTopColor' && borderTopWidth === '0px') return true;
    return colour === canvas || /^rgba\(.*, 0\)$/.test(colour);
  }, property);

export { expect };
