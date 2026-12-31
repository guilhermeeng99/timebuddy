import type { Page } from '@playwright/test';
import { clocksOf, IN_SAO_PAULO, NOW, openAtNow, pointAt } from './landing';
import { expect, expectNoSidewaysScroll, test } from './open-page';

/** What moved since the page began: styles by name, yellow bursts, and jumps of the layout. */
interface Seen {
  names: string[];
  bursts: number;
  jumped: number;
}

async function watchMovement(page: Page): Promise<() => Promise<Seen>> {
  await page.addInitScript(() => {
    const seen: Seen = { names: [], bursts: 0, jumped: 0 };
    Object.assign(window, { seen });
    document.addEventListener('animationstart', (event) => seen.names.push(event.animationName));
    new MutationObserver((changes) => {
      const added = changes.flatMap(({ addedNodes }) => [...addedNodes]);
      seen.bursts += added.filter((n) => n instanceof Element && n.matches('.burst')).length;
    }).observe(document, { childList: true, subtree: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) seen.jumped += Number(entry.toJSON().value);
    }).observe({ type: 'layout-shift', buffered: true });
  });
  return () => page.evaluate(() => (window as unknown as { seen: Seen }).seen);
}

/** Goes down the page the way a person does, a part of the window at a time. */
async function scrollToTheEnd(page: Page): Promise<void> {
  const isAtTheEnd = () =>
    page.evaluate(() => {
      window.scrollBy({ top: window.innerHeight * 0.7, behavior: 'instant' });
      const { scrollHeight } = document.documentElement;
      return window.scrollY + window.innerHeight >= scrollHeight - 1;
    });
  while (!(await isAtTheEnd())) await page.waitForTimeout(60);
}

/** Scrolls until the top of a drawing is in the window, and little more of it. */
const bringUp = (page: Page, drawing: string) =>
  page.locator(drawing).evaluate((box) => {
    const top = box.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top - window.innerHeight + 60, behavior: 'instant' });
  });

test.describe('its movement', () => {
  test.use(IN_SAO_PAULO);

  test('opens the day, and the hour for everyone flies yellow once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const seen = await watchMovement(page);
    await openAtNow(page);
    await page.locator('#board .grid-lines').scrollIntoViewIfNeeded();
    await expect.poll(async () => (await seen()).names).toContain('swell');
    await expect.poll(async () => (await seen()).bursts).toBe(1);
    await expect(page.locator('.burst')).toHaveCount(0);
    expect((await seen()).bursts).toBe(1);
  });

  test('brings in what is below the window as it comes into sight', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const seen = await watchMovement(page);
    await openAtNow(page);
    const waiting = page.locator('.waiting');
    expect(await waiting.count()).toBeGreaterThan(10);
    const tops = await waiting.evaluateAll((all) => all.map((e) => e.getBoundingClientRect().top));
    expect(Math.min(...tops)).toBeGreaterThanOrEqual(page.viewportSize()?.height ?? 0);
    await scrollToTheEnd(page);
    await expect(waiting).toHaveCount(0);
    // The drawings that act something out end in what they say.
    await expect(page.locator('.typed')).toHaveText('3pm in Lisbon');
    await expect(page.locator('.picking .flag')).toHaveText('3:00 PM');
    const movements = ['rise', 'open', 'say', 'sweep', 'half-step'];
    await expect.poll(async () => (await seen()).names).toEqual(expect.arrayContaining(movements));
    expect((await seen()).jumped).toBeLessThan(0.01);
    await expectNoSidewaysScroll(page);
  });

  for (const [title, name, part, start, end] of [
    ['Pick an hour', '.picking', ' .flag', '3:00 PM', '3:00 PM'],
    ['Or type it', '.typed', '', '', '3pm in Lisbon'],
  ] as const) {
    test(`acts out "${title}" only where it can be seen`, async ({ page }) => {
      await page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height: 740 });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await openAtNow(page);
      await bringUp(page, name);
      await expect(page.locator(name + part)).toHaveText(start);
      const seen: string[] = [];
      await page.exposeFunction('note', (words: string) => seen.push(words));
      await page.locator(name + part).evaluate((node) => {
        const { note } = window as unknown as { note: (words: string) => void };
        const watcher = new MutationObserver(() => note(node.textContent ?? ''));
        watcher.observe(node, { childList: true, characterData: true, subtree: true });
      });
      await page.waitForTimeout(400);
      expect(seen).toEqual([]);
      await page.mouse.wheel(0, 200);
      await expect.poll(() => seen.length).toBeGreaterThan(5);
      await expect.poll(() => seen.at(-1)).toBe(end);
    });
  }

  test('prints the question whole, also before it was typed', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openAtNow(page);
    const typed = page.locator('.typed');
    await bringUp(page, '.typed');
    await expect(typed).toHaveText('');
    await page.pdf();
    await expect(typed).toHaveText('3pm in Lisbon');
  });

  test('shows the answers once the question is written', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openAtNow(page);
    const answer = page.locator('.typed + .clocks li').first();
    // The box is in the window by a little: it waits, and so does its answer.
    await bringUp(page, '.typed');
    await expect(answer).toHaveCSS('opacity', '0');
    await page.locator('.typed').evaluate((box) => box.scrollIntoView({ block: 'center' }));
    await expect(page.locator('.typed')).toHaveText('3pm in Lisbon');
    await expect(answer).toHaveCSS('opacity', '1');
  });

  test('opens the day only once, also when the minute turns meanwhile', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const seen = await watchMovement(page);
    await openAtNow(page);
    await page.locator('#board .grid-lines').scrollIntoViewIfNeeded();
    const opened = async () => (await seen()).names.filter((name) => name === 'swell').length;
    await expect.poll(opened).toBeGreaterThan(90);
    await expect(page.locator('#board')).toHaveClass(/opening/);
    const before = await opened();
    await page.clock.setFixedTime(new Date(NOW.getTime() + 60_000));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(clocksOf(page).first()).toHaveText('12:38');
    await page.waitForTimeout(300);
    expect(await opened()).toBe(before);
  });

  test('has everything in place for whoever jumps to the end', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openAtNow(page);
    await page.keyboard.press('End');
    await expect(page.locator('.waiting')).toHaveCount(0);
    await expect(page.locator('.closing .button')).toBeVisible();
  });

  test('is not there for whoever asked for less of it', async ({ page }) => {
    const seen = await watchMovement(page);
    await openAtNow(page);
    await expect(page.locator('.waiting')).toHaveCount(0);
    await page.locator('#board .grid-lines').scrollIntoViewIfNeeded();
    await page.mouse.move(...(await pointAt(page, 8.5)));
    await expect(clocksOf(page).first()).toHaveText('08:30');
    await scrollToTheEnd(page);
    const moving = await page.evaluate(() => document.getAnimations().length);
    // The example shows after two seconds if the script never comes, and that is no movement.
    const { names, bursts } = await seen();
    expect(names.filter((name) => name !== 'show-example')).toEqual([]);
    expect({ bursts, moving }).toEqual({ bursts: 0, moving: 0 });
  });
});
