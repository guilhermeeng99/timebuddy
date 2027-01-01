import { expect, type Locator, type Page } from '@playwright/test';
import { LISBON, MUMBAI, notice, order, SAO_PAULO, TOKYO } from './board';

/** What the tests about the lines share: their order, and which one is the person's own. */
export const CITIES = [SAO_PAULO, LISBON, MUMBAI, TOKYO];
export const NAMES = CITIES.map(({ label }) => label);
export const lifted = (page: Page) => page.locator('.is-lifted');
export const undo = (page: Page) => notice(page).getByRole('button', { name: 'Undo' });
export const homeMark = (page: Page) => page.getByRole('button', { name: /^Your city: / });
export const picker = (page: Page) => page.getByRole('dialog', { name: 'Which city is yours?' });
export const offer = (page: Page, name: string | RegExp) =>
  picker(page).getByRole('button', { name });
export const expectOrder = (page: Page, names: string[]) =>
  expect.poll(() => order(page)).toEqual(names);
/** What a screen reader hears of a line that moved. */
export const heard = (page: Page) => page.locator('p[aria-live]');

export async function middleOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error('nothing to point at');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** The line comes to the pointer when the screen is drawn. */
export const nextFrame = (page: Page) =>
  page.evaluate(() => new Promise((done) => requestAnimationFrame(done)));

/**
 * Holds a line by `from` over another one. The code that drags comes a moment after the
 * board, and before it a pull does nothing: that is why it may take more than one.
 */
export async function carry(page: Page, from: Locator, over: Locator) {
  await from.scrollIntoViewIfNeeded();
  await expect(async () => {
    await page.mouse.up();
    const [start, end] = [await middleOf(from), await middleOf(over)];
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x, end.y, { steps: 6 });
    await expect(lifted(page)).toBeVisible({ timeout: 200 });
  }).toPass();
  await nextFrame(page);
}

export async function drag(page: Page, from: Locator, over: Locator) {
  await carry(page, from, over);
  await page.mouse.up();
}

/**
 * Waits until something is where it stays. Before that, its place is not the one to click. What
 * never ends, as the ring of now, is not waited for.
 */
export const comeToRest = (target: Locator) =>
  target.evaluate(async (node) => {
    const passing = node
      .getAnimations({ subtree: true })
      .filter(({ effect }) => effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY);
    await Promise.allSettled(passing.map((animation) => animation.finished));
  });

/** Lifts a line and puts it back: from then on the code that drags is there. */
export async function waitForDragging(page: Page, from: Locator, over: Locator) {
  await carry(page, from, over);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  // The end of a drag swallows a click that comes together with it.
  await nextFrame(page);
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
}
