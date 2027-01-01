import type { Page } from '@playwright/test';
import { cityButton, grip, handle, openApp, order, row } from './board';
import { CITIES, expectOrder, lifted, middleOf, NAMES, nextFrame, waitForDragging } from './lines';
import { expect, test } from './open-page';

test.use({ locale: 'en-GB', timezoneId: 'America/Sao_Paulo' });

test.describe('with a finger', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(test.info().project.name === 'desktop', 'a computer has no finger');
    // Room for all of the lines: near the edge of the window the page would scroll under them.
    await page.setViewportSize({ width: 412, height: 1100 });
    await openApp(page, { cities: CITIES });
  });

  type Phase = 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel';
  type Point = { x: number; y: number; id?: number };

  /** Fingers come from the browser's own protocol: Playwright only taps. */
  async function fingersOn(page: Page) {
    await waitForDragging(page, grip(page, 'Lisbon'), row(page, 'Mumbai'));
    const session = await page.context().newCDPSession(page);
    const touch = (type: Phase, ...points: Point[]) => {
      const touchPoints = points.map((point) => ({ id: 0, ...point }));
      return session.send('Input.dispatchTouchEvent', { type, touchPoints });
    };
    const slide = async ({ x, y }: Point, to: number) => {
      for (let i = 1; i <= 10; i++) await touch('touchMove', { x, y: y + ((to - y) * i) / 10 });
      await nextFrame(page);
      return { x, y: to };
    };
    return { touch, slide };
  }

  /** Waits until the page has been in one place for ten frames. */
  const stopSliding = (page: Page) =>
    page.evaluate(async () => {
      for (let still = 0, last = scrollY; still < 10; last = scrollY) {
        await new Promise((done) => requestAnimationFrame(done));
        still = scrollY === last ? still + 1 : 0;
      }
    });

  /** Lisbon in the air, over Mumbai. Tells where the finger is. */
  async function pullByTheGrip(page: Page) {
    const { touch, slide } = await fingersOn(page);
    const start = await middleOf(grip(page, 'Lisbon'));
    await touch('touchStart', start);
    const at = await slide(start, (await middleOf(row(page, 'Mumbai'))).y);
    await expect(lifted(page)).toBeVisible();
    return { touch, at };
  }

  test('the grip drags the line', async ({ page }) => {
    const { touch } = await pullByTheGrip(page);
    await touch('touchEnd');
    await expectOrder(page, ['São Paulo', 'Mumbai', 'Lisbon', 'Tokyo']);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('a call in the middle puts the line back', async ({ page }) => {
    const { touch } = await pullByTheGrip(page);
    await touch('touchCancel');
    await expect(lifted(page)).toHaveCount(0);
    expect(await order(page)).toEqual(NAMES);
  });

  test('a second one neither leads the line nor drops it', async ({ page }) => {
    const { touch, at } = await pullByTheGrip(page);
    const second = { x: 300, y: at.y + 200, id: 1 };
    await touch('touchStart', { ...second, y: at.y });
    await touch('touchMove', at, second);
    await touch('touchEnd', second);
    await nextFrame(page);
    expect((await middleOf(lifted(page))).y).toBeLessThan(at.y + 100);
    await touch('touchEnd');
    await expectOrder(page, ['São Paulo', 'Mumbai', 'Lisbon', 'Tokyo']);
  });

  test('a rest on the name lifts the line', async ({ page }) => {
    const { touch, slide } = await fingersOn(page);
    const start = await middleOf(cityButton(page, 'Lisbon'));
    await touch('touchStart', start);
    await expect(lifted(page)).toBeVisible();
    await slide(start, (await middleOf(row(page, 'Mumbai'))).y);
    await touch('touchEnd');
    await expectOrder(page, ['São Paulo', 'Mumbai', 'Lisbon', 'Tokyo']);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('a quick slide over the name only scrolls', async ({ page }) => {
    const { touch, slide } = await fingersOn(page);
    await page.setViewportSize({ width: 412, height: 640 });
    const start = await middleOf(cityButton(page, 'Mumbai'));
    await touch('touchStart', start);
    await slide(start, start.y - 150);
    await touch('touchEnd');
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(50);
    await expect(lifted(page)).toHaveCount(0);
    expect(await order(page)).toEqual(NAMES);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('a slide along the hours chooses, and one down the page does not', async ({ page }) => {
    const { touch, slide } = await fingersOn(page);
    const hours = row(page, 'Lisbon').locator('.board-hours');
    const middle = await middleOf(hours);
    await touch('touchStart', middle);
    await slide(middle, middle.y - 60);
    await touch('touchEnd');
    await expect(handle(page)).toHaveAttribute('aria-valuetext', /^now/);
    // The page may have scrolled, and the hours with it. From noon on, a quarter of the day.
    const { x, y } = await middleOf(hours);
    const quarter = (await hours.evaluate((node) => node.clientWidth)) / 4;
    await touch('touchStart', { x, y });
    for (let i = 1; i <= 10; i++) await touch('touchMove', { x: x + (quarter * i) / 10, y });
    await touch('touchEnd');
    await expect(handle(page)).toHaveAttribute('aria-valuetext', /^18:00/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('on the ruler scrolls the page too, and a tap there chooses', async ({ page }) => {
    const { touch, slide } = await fingersOn(page);
    await page.setViewportSize({ width: 412, height: 640 });
    const ruler = await page.locator('.board-ruler-track').boundingBox();
    const start = { x: (ruler?.x ?? 0) + 40, y: (ruler?.y ?? 0) + 20 };
    await touch('touchStart', start);
    await slide(start, start.y - 180);
    await touch('touchEnd');
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(50);
    await expect(handle(page)).toHaveAttribute('aria-valuetext', /^now/);
    // While the page still slides, a tap only stops it.
    await stopSliding(page);
    await page.evaluate(() => scrollTo(0, 0));
    await nextFrame(page);
    await page.touchscreen.tap(start.x, start.y);
    await expect(handle(page)).toHaveAttribute('aria-valuetext', /^0[23]:/);
  });

  test('a second one does not take the hour from the one on the ruler', async ({ page }) => {
    const { touch } = await fingersOn(page);
    const ruler = await middleOf(handle(page));
    const other = { ...(await middleOf(cityButton(page, 'Tokyo'))), id: 1 };
    await touch('touchStart', ruler);
    await touch('touchMove', { ...ruler, x: ruler.x + 60 });
    const chosen = await handle(page).getAttribute('aria-valuetext');
    await touch('touchStart', { ...ruler, x: ruler.x + 60 }, other);
    await touch('touchMove', { ...ruler, x: ruler.x + 60 }, { ...other, x: other.x + 150 });
    await nextFrame(page);
    expect(await handle(page).getAttribute('aria-valuetext')).toBe(chosen);
    await touch('touchEnd');
  });
});
