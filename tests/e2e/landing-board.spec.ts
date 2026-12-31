import type { Locator, Page } from '@playwright/test';
import {
  clocksOf,
  hourOf,
  hourPicker,
  IN_SAO_PAULO,
  NOW,
  NOW_CLOCKS,
  openAtNow,
  pointAt,
} from './landing';
import { expect, expectAccessible, expectNoSidewaysScroll, test } from './open-page';

test.describe('an hour of the live board', () => {
  test.use(IN_SAO_PAULO);

  test.beforeEach(async ({ page }) => {
    await openAtNow(page);
    // A finger or a mouse is given a place in the window, so the board has to be in it.
    await page.locator('#board .grid-lines').scrollIntoViewIfNeeded();
  });

  test('is told in every city while the mouse is on it', async ({ page }) => {
    const board = page.locator('#board');
    await page.locator('#board .dot').evaluateAll((dots) => {
      for (const dot of dots) dot.setAttribute('data-first', '');
    });
    await page.mouse.move(...(await pointAt(page, 8.5)));
    await expect(clocksOf(page)).toHaveText(['08:30', '11:30', '14:30', '17:00']);
    await expect(board.locator('.flag')).toHaveText('08:30');
    await expect(board).toHaveClass(/works/);
    await page.mouse.move(...(await pointAt(page, 20)));
    await expect(clocksOf(page)).toHaveText(['20:00', '23:00', '02:00', '04:30']);
    await expect(board.locator('li').nth(2)).toContainText('+6h, tomorrow');
    await expect(board).not.toHaveClass(/works/);
    // Nothing of it draws the dots again.
    await expect(board.locator('.dot:not([data-first])')).toHaveCount(0);
    await page.mouse.move(1, 1);
    await expect(clocksOf(page)).toHaveText(NOW_CLOCKS);
    await expect(board.locator('.flag')).toHaveCSS('opacity', '0');
  });

  test('is picked on the keyboard, and Esc goes back to now', async ({ page }) => {
    const hour = hourPicker(page);
    await expect(hour).toHaveAttribute('aria-valuetext', '12:37');
    await hour.fill(String(9 * 60));
    await expect(hour).toHaveAttribute('aria-valuetext', '09:00, Works for everyone');
    await expectAccessible(page);
    await page.keyboard.press('Home');
    await expect(clocksOf(page)).toHaveText(['00:00', '03:00', '06:00', '08:30']);
    await page.keyboard.press('ArrowRight');
    await expect(clocksOf(page).first()).toHaveText('00:15');
    await page.keyboard.press('End');
    await expect(clocksOf(page).first()).toHaveText('23:45');
    await page.keyboard.press('Escape');
    await expect(clocksOf(page)).toHaveText(NOW_CLOCKS);
    await expect(hour).toBeFocused();
  });

  test('is kept, with the focus, when the minute turns', async ({ page }) => {
    await hourPicker(page).focus();
    await page.keyboard.press('End');
    await page.clock.setFixedTime(new Date(NOW.getTime() + 60_000));
    // What wakes a clock that slept.
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(await hourOf(page, 0, '.now')).toBeCloseTo(12 + 38 / 60, 2);
    await expect(clocksOf(page).first()).toHaveText('23:45');
    await expect(page.locator('#board .flag')).toHaveText('23:45');
    await expect(hourPicker(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(clocksOf(page).first()).toHaveText('12:38');
  });

  test('never makes a 320 px screen scroll sideways, at either end', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const hour = hourPicker(page);
    for (const key of ['Home', 'End']) {
      await hour.press(key);
      await expectNoSidewaysScroll(page);
      const flag = await page.locator('#board .flag').boundingBox();
      expect(flag?.x).toBeGreaterThanOrEqual(0);
      expect((flag?.x ?? 0) + (flag?.width ?? 320)).toBeLessThanOrEqual(320);
    }
  });
});

type Point = [x: number, y: number];

/** A finger that Playwright cannot move: it only taps. */
async function fingerOf(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  return (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: Point[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y]) => ({ x, y })) });
}

const cityName = (page: Page) => page.locator('#board li strong').nth(1);

async function middleOf(target: Locator): Promise<Point> {
  const box = await target.boundingBox();
  if (!box) throw new Error('nothing to point at');
  return [box.x + box.width / 2, box.y + box.height / 2];
}

/** Scrolls the page a little from a point, with a finger that shakes at first, and puts it back. */
async function scrollerOf(page: Page) {
  const touch = await fingerOf(page);
  const place = () => page.evaluate(() => window.scrollY);
  const nextFrame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(done)));
  return async ([x, y]: Point) => {
    const before = await place();
    const way = y > 200 ? -1 : 1;
    await touch('touchStart', [x, y]);
    await touch('touchMove', [x + 1, y]);
    for (const far of [2, 7, 20, 50, 80, 110]) {
      await touch('touchMove', [x + 2, y + way * far]);
      await nextFrame();
    }
    await expect.poll(place).not.toBe(before);
    await touch('touchEnd');
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), before);
    await expect.poll(place).toBe(before);
  };
}

test.describe('under a finger', () => {
  test.use({ ...IN_SAO_PAULO, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await openAtNow(page);
    await page.locator('#board li').nth(1).scrollIntoViewIfNeeded();
  });

  test('the hour stays until something else is touched', async ({ page }) => {
    await page.touchscreen.tap(...(await pointAt(page, 8.5)));
    await expect(clocksOf(page)).toHaveText(['08:30', '11:30', '14:30', '17:00']);
    await page.locator('#board .answer').tap();
    await expect(clocksOf(page)).toHaveText(NOW_CLOCKS);
  });

  test('the hour stays while the page scrolls down to the other cities', async ({ page }) => {
    const box = await page.locator('#board').boundingBox();
    const [x] = await pointAt(page, 12);
    const besideTheBoard: Point = [x, Math.max(8, (box?.y ?? 0) - 30)];
    const scroll = await scrollerOf(page);
    await page.touchscreen.tap(...(await pointAt(page, 8.5)));
    for (const from of [await pointAt(page, 12), besideTheBoard, await middleOf(cityName(page))]) {
      await scroll(from);
      await expect(clocksOf(page)).toHaveText(['08:30', '11:30', '14:30', '17:00']);
    }
  });

  test('scrolling picks nothing, although no finger goes straight', async ({ page }) => {
    const scroll = await scrollerOf(page);
    for (const from of [await pointAt(page, 12), await middleOf(cityName(page))]) {
      await scroll(from);
      await expect(clocksOf(page)).toHaveText(NOW_CLOCKS);
      await expect(page.locator('#board .flag')).toHaveCSS('opacity', '0');
    }
  });

  test('zooming with two fingers leaves the hour as it was', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'a computer does not zoom this way');
    const touch = await fingerOf(page);
    await page.touchscreen.tap(...(await pointAt(page, 8.5)));
    const [x, y] = await pointAt(page, 12);
    await touch('touchStart', [x - 40, y]);
    await touch('touchStart', [x - 40, y], [x + 40, y]);
    for (const far of [44, 55, 70, 90]) await touch('touchMove', [x - far, y], [x + far, y]);
    await expect.poll(() => page.evaluate(() => visualViewport?.scale)).toBeGreaterThan(1);
    await touch('touchEnd');
    await expect(clocksOf(page)).toHaveText(['08:30', '11:30', '14:30', '17:00']);
  });

  test('a pen leaves the hour where it tapped', async ({ page }) => {
    const cdp = await page.context().newCDPSession(page);
    const pen = (type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', [x, y]: Point) =>
      cdp.send('Input.dispatchMouseEvent', {
        type,
        x,
        y,
        button: type === 'mouseMoved' ? 'none' : 'left',
        buttons: type === 'mousePressed' ? 1 : 0,
        clickCount: 1,
        pointerType: 'pen',
      });
    const point = await pointAt(page, 8.5);
    await pen('mouseMoved', await pointAt(page, 4));
    await expect(clocksOf(page)).toHaveText(NOW_CLOCKS);
    await pen('mousePressed', point);
    await pen('mouseReleased', point);
    await pen('mouseMoved', [2, 2]);
    await expect(clocksOf(page)).toHaveText(['08:30', '11:30', '14:30', '17:00']);
  });

  test('sliding goes along the hours, and up or down scrolls the page', async ({ page }) => {
    const touch = await fingerOf(page);
    const flag = page.locator('#board .flag');
    await touch('touchStart', await pointAt(page, 4));
    for (const hour of [6, 8, 10, 14]) await touch('touchMove', await pointAt(page, hour));
    await expect(flag).toHaveText('14:00');
    await touch('touchEnd');
    await expect(flag).toHaveCSS('opacity', '1');
    await page.locator('#board .answer').tap();
    await expect(flag).toHaveCSS('opacity', '0');

    await flag.evaluate((element) => {
      const watcher = new MutationObserver(() => element.setAttribute('data-wrong', ''));
      watcher.observe(element, { childList: true });
    });
    const before = await page.evaluate(() => window.scrollY);
    const [x, y] = await pointAt(page, 4);
    await touch('touchStart', [x, y]);
    for (const up of [20, 60, 100, 140]) await touch('touchMove', [x + 2, y - up]);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
    await touch('touchEnd');
    await expect(flag).not.toHaveAttribute('data-wrong');
  });

  test('the drawing of "Pick an hour" answers too, and goes back to 3pm', async ({ page }) => {
    const drawing = page.locator('.picking');
    await drawing.scrollIntoViewIfNeeded();
    await expect(drawing.locator('.flag')).toHaveText('3:00 PM');
    await drawing.locator('.dot').nth(3).tap();
    await expect(drawing.locator('.flag')).toHaveText('10:30 AM');
    await page.getByRole('heading', { name: 'Pick an hour' }).tap();
    await expect(drawing.locator('.flag')).toHaveText('3:00 PM');
  });
});
