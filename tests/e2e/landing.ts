import { expect, type Locator, type Page } from '@playwright/test';

/** What the tests about the landing page share: a day, and the live board of that day. */

// 12:37 in São Paulo, 15:37 in Lisbon, 18:37 in Nairobi and 21:07 in Mumbai.
export const NOW = new Date('2026-12-30T15:37:20Z');

/** Where the middle of something is drawn, in hours since midnight at home. */
const hourOf = (mark: Locator) =>
  mark.evaluate((element) => {
    const track = document.querySelector('#board li .track')?.getBoundingClientRect();
    const { left, width } = element.getBoundingClientRect();
    return track ? ((left + width / 2 - track.left) / track.width) * 24 : Number.NaN;
  });

/** Where the bead of a row is. */
export const beadAt = (page: Page, row: number) =>
  hourOf(page.locator('#board li').nth(row).locator('.bead'));

/** Where the line of the present is. */
export const nowAt = (page: Page) => hourOf(page.locator('#board .line.now'));

export const clocksOf = (page: Page): Locator => page.locator('#board li time');
export const NOW_CLOCKS = ['12:37', '15:37', '18:37', '21:07'];
export const hourPicker = (page: Page): Locator =>
  page.getByRole('slider', { name: 'Pick an hour' });

/** At NOW and early in a minute: when it turns, the board is drawn again. */
export async function openAtNow(page: Page): Promise<void> {
  await page.clock.setFixedTime(NOW);
  await page.goto('./');
  await expect(clocksOf(page)).toHaveCount(4);
  // A font that comes late moves what a test is about to point at.
  await page.evaluate(() => document.fonts.ready.then(() => null));
}

/** The kind of hour of each level that a selector finds, in order. */
export const bandsOf = (page: Page, levels: string) =>
  page.locator(levels).evaluateAll((all) => all.map((level) => level.getAttribute('data-band')));

export const IN_SAO_PAULO = { timezoneId: 'America/Sao_Paulo', locale: 'en-GB' };

/** A point of the live board: an hour of the day, over one of its rows. */
export async function pointAt(page: Page, hour: number, row = 1): Promise<[x: number, y: number]> {
  const box = await page.locator('#board li .track').nth(row).boundingBox();
  if (!box) throw new Error('the board has no such row');
  return [box.x + (hour / 24) * box.width, box.y + box.height / 2];
}
