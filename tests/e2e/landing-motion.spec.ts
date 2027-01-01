import type { Page } from '@playwright/test';
import { bandsOf, clocksOf, IN_SAO_PAULO, NOW, openAtNow, pointAt } from './landing';
import { expect, expectNoSidewaysScroll, test } from './open-page';

/** What moved since the page began: styles by name, green bursts, and jumps of the layout. */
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

  test('opens the day, and the hour for everyone flies green once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const seen = await watchMovement(page);
    await openAtNow(page);
    await page.locator('#board .grid').scrollIntoViewIfNeeded();
    await expect.poll(async () => (await seen()).names).toContain('grow');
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
    // Here the string goes through the hours by itself, and is watched until it is back.
    const knob = page.locator('.picking .knob');
    await page.locator('.picking').evaluate((box) => box.scrollIntoView({ block: 'center' }));
    await expect(knob).not.toHaveText('3:00 PM');
    await expect(knob).toHaveText('3:00 PM');
    await page.waitForTimeout(500);
    await scrollToTheEnd(page);
    await expect(waiting).toHaveCount(0);
    // The drawings that act something out end in what they say.
    await expect(page.locator('.typed')).toHaveText('3pm in Lisbon');
    await expect(knob).toHaveText('3:00 PM');
    await expect(page.locator('.best-count')).toHaveText('Everyone can talk');
    const movements = ['rise', 'open', 'unfold', 'grow', 'say', 'become-now', 'half-step'];
    await expect.poll(async () => (await seen()).names).toEqual(expect.arrayContaining(movements));
    expect((await seen()).jumped).toBeLessThan(0.01);
    await expectNoSidewaysScroll(page);
  });

  for (const [title, name, part, start, end] of [
    ['Pick an hour', '.picking', ' .knob b', '3:00 PM', '3:00 PM'],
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
    await page.locator('#board .grid').scrollIntoViewIfNeeded();
    const opened = async () => (await seen()).names.filter((name) => name === 'grow').length;
    // Every bar has begun by then, the last one too, and none is standing still yet.
    const bars = await page.locator('#board .bar').count();
    expect(bars).toBeGreaterThan(90);
    await expect.poll(opened).toBe(bars);
    await expect(page.locator('#board')).toHaveClass(/opening/);
    await page.clock.setFixedTime(new Date(NOW.getTime() + 60_000));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(clocksOf(page).first()).toHaveText('12:38');
    await page.waitForTimeout(300);
    expect(await opened()).toBe(bars);
  });

  test('looks for the best hour, and its four bars rise to it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openAtNow(page);
    const levels = '.best-bars .level';
    const seen: string[] = [];
    await page.exposeFunction('note', (bands: string) => seen.push(bands));
    await page.locator('.best-bars').evaluate((box) => {
      const { note } = window as unknown as { note: (bands: string) => void };
      const last = box.lastElementChild;
      const read = () =>
        note([...box.children].map((level) => level.getAttribute('data-band')).join(' '));
      if (last) new MutationObserver(read).observe(last, { attributeFilter: ['data-band'] });
    });
    await page.locator('.choose').evaluate((tile) => tile.scrollIntoView({ block: 'center' }));
    const best = 'edge work work work';
    await expect.poll(() => seen).toEqual(['night off work work', 'night work work work', best]);
    expect(await bandsOf(page, levels)).toEqual(best.split(' '));
    await expect(page.locator(levels)).toHaveText(['8', '11', '2', '4']);
    // And once more, for whoever touches it.
    await page.locator('.choose h3').dispatchEvent('pointerdown');
    await expect(page.locator(levels)).toHaveText(['4', '7', '10', '12']);
    await expect(page.locator(levels)).toHaveText(['8', '11', '2', '4']);
  });

  test('raises the day at the end where the mouse is', async ({ page, isMobile }) => {
    test.skip(isMobile, 'a phone has no mouse');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openAtNow(page);
    const skyline = page.locator('.skyline');
    await skyline.scrollIntoViewIfNeeded();
    const scaleAt = (hour: number) =>
      skyline
        .locator('.level')
        .nth(hour)
        .evaluate((level) => Number(getComputedStyle(level).scale.split(' ')[1] ?? 1));
    await skyline
      .locator('.level')
      .nth(12)
      .hover({ position: { x: 4, y: 200 } });
    await expect.poll(() => scaleAt(12)).toBeGreaterThan(1.1);
    expect(await scaleAt(3)).toBe(1);
    await page.mouse.move(1, 1);
    await expect.poll(() => scaleAt(12)).toBe(1);
  });

  test('looks for the best hour without moving the page under it', async ({ page }) => {
    for (const width of [344, 360, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await openAtNow(page);
      const tile = page.locator('.choose');
      const heights = await tile.evaluate((box) => {
        const count = box.querySelector('.best-count');
        const words = ['1 of 4 can talk', '3 of 4 can talk', 'Everyone can talk'];
        return words.map((text) => {
          if (count) count.textContent = text;
          return box.getBoundingClientRect().height;
        });
      });
      expect(new Set(heights).size, `at ${width} px`).toBe(1);
    }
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
    await page.locator('#board .grid').scrollIntoViewIfNeeded();
    await page.mouse.move(...(await pointAt(page, 8.5)));
    await expect(clocksOf(page).first()).toHaveText('08:30');
    // Not one that was asked for just now, either: the levels, the sky and the string jump.
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    await scrollToTheEnd(page);
    const moving = await page.evaluate(() => document.getAnimations().length);
    // The example shows after two seconds if the script never comes, and that is no movement.
    const { names, bursts } = await seen();
    expect(names.filter((name) => name !== 'show-example')).toEqual([]);
    expect({ bursts, moving }).toEqual({ bursts: 0, moving: 0 });
  });
});
