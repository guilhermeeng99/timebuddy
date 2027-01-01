import type { Locator, Page } from '@playwright/test';
import {
  clocksOf,
  hourPicker,
  IN_SAO_PAULO,
  NOW,
  NOW_CLOCKS,
  nowAt,
  openAtNow,
  pointAt,
} from './landing';
import { expect, expectAccessible, expectNoSidewaysScroll, test } from './open-page';

test.describe('an hour of the live board', () => {
  test.use(IN_SAO_PAULO);

  test.beforeEach(async ({ page }) => {
    await openAtNow(page);
    // A finger or a mouse is given a place in the window, so the board has to be in it.
    await page.locator('#board .grid').scrollIntoViewIfNeeded();
  });

  test('is told in every city while the mouse is on it', async ({ page }) => {
    const board = page.locator('#board');
    await page.locator('#board .bar').evaluateAll((bars) => {
      for (const bar of bars) bar.setAttribute('data-first', '');
    });
    await page.mouse.move(...(await pointAt(page, 8.5)));
    await expect(clocksOf(page)).toHaveText(['08:30', '11:30', '14:30', '17:00']);
    await expect(board.locator('.knob')).toHaveText('08:30');
    await expect(board).toHaveAttribute('data-hour', 'works');
    await page.mouse.move(...(await pointAt(page, 20)));
    await expect(clocksOf(page)).toHaveText(['20:00', '23:00', '02:00', '04:30']);
    await expect(board.locator('li').nth(2)).toContainText('+6h, tomorrow');
    await expect(board).toHaveAttribute('data-hour', 'picked');
    // Nothing of it draws the bars again.
    await expect(board.locator('.bar:not([data-first])')).toHaveCount(0);
    await page.mouse.move(1, 1);
    await expect(clocksOf(page)).toHaveText(NOW_CLOCKS);
    await expect(board.locator('.knob')).toHaveText('now');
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
    expect(await nowAt(page)).toBeCloseTo(12 + 38 / 60, 2);
    await expect(clocksOf(page).first()).toHaveText('23:45');
    await expect(page.locator('#board .knob')).toHaveText('23:45');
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
      const knob = await page.locator('#board .knob b').boundingBox();
      expect(knob?.x).toBeGreaterThanOrEqual(0);
      expect((knob?.x ?? 0) + (knob?.width ?? 320)).toBeLessThanOrEqual(320);
    }
  });
});

/** Every height the board has while each quarter of the day is picked, and every broken name. */
const sweep = (page: Page) =>
  page.evaluate(async () => {
    const board = document.querySelector('#board');
    const range = board?.querySelector('input');
    const [heights, broken] = [new Set<number>(), new Set<string>()];
    for (let minute = 0; board && range && minute < 24 * 60; minute += 15) {
      range.value = String(minute);
      range.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise(requestAnimationFrame);
      heights.add(Math.round(board.getBoundingClientRect().height));
      for (const name of board.querySelectorAll('strong')) {
        if (name.getClientRects().length > 1) broken.add(name.textContent ?? '');
      }
    }
    return { heights: heights.size, broken: [...broken] };
  });

// The longest names and notes: Singapore, and "+10h30, tomorrow".
for (const timezoneId of ['America/New_York', 'America/Los_Angeles', 'Asia/Kolkata']) {
  for (const locale of ['en-US', 'en-GB']) {
    test.describe(`in ${timezoneId} for ${locale}`, () => {
      test.use({ timezoneId, locale });

      test('the board keeps its height from midnight to midnight', async ({ page }) => {
        await openAtNow(page);
        for (const width of [320, 360, 390, 768, 1280]) {
          await page.setViewportSize({ width, height: 800 });
          expect(await sweep(page), `at ${width} px`).toEqual({ heights: 1, broken: [] });
        }
      });
    });
  }
}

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
    // A page goes on a little after the finger lifts, and would undo what comes next.
    const isStill = async () => {
      const top = await place();
      for (let frame = 0; frame < 6; frame++) await nextFrame();
      return top === (await place());
    };
    await expect.poll(isStill).toBe(true);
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
      await expect(page.locator('#board .knob')).toHaveText('now');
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

  test('a mouse that leaves without having pointed keeps what was tapped', async ({ page }) => {
    await page.touchscreen.tap(...(await pointAt(page, 8.5)));
    // Chrome says this by itself after a pen, but not every time.
    await page.locator('#board').dispatchEvent('pointerleave', { pointerType: 'mouse' });
    await expect(clocksOf(page)).toHaveText(['08:30', '11:30', '14:30', '17:00']);
  });

  test('sliding goes along the hours, and up or down scrolls the page', async ({ page }) => {
    const touch = await fingerOf(page);
    const knob = page.locator('#board .knob b');
    await touch('touchStart', await pointAt(page, 4));
    for (const hour of [6, 8, 10, 14]) await touch('touchMove', await pointAt(page, hour));
    await expect(knob).toHaveText('14:00');
    await touch('touchEnd');
    await expect(knob).toHaveText('14:00');
    await page.locator('#board .answer').tap();
    await expect(knob).toHaveText('now');

    await knob.evaluate((element) => {
      const watcher = new MutationObserver(() => element.setAttribute('data-wrong', ''));
      watcher.observe(element, { childList: true });
    });
    const before = await page.evaluate(() => window.scrollY);
    const [x, y] = await pointAt(page, 4);
    await touch('touchStart', [x, y]);
    for (const up of [20, 60, 100, 140]) await touch('touchMove', [x + 2, y - up]);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
    await touch('touchEnd');
    await expect(knob).not.toHaveAttribute('data-wrong');
  });

  test('the hour of the round clock stays too, until something else is tapped', async ({
    page,
  }) => {
    const middle = page.locator('.dial-middle');
    await page.locator('.dial .dial-bar').nth(2).tap();
    await expect(middle).toHaveText('02Night');
    await page.locator('.size h2').tap();
    await expect(middle).toHaveText('12At work');
  });

  test('scrolling from the round clock, or from the words beside it, changes nothing in it', async ({
    page,
  }) => {
    const scroll = await scrollerOf(page);
    const bars = page.locator('.dial .dial-bar');
    for (const said of ['12At work', '02Night']) {
      for (const from of [page.locator('.legend > [data-band="off"]'), bars.nth(20)]) {
        await from.scrollIntoViewIfNeeded();
        await scroll(await middleOf(from));
        await expect(page.locator('.dial-middle')).toHaveText(said);
      }
      await bars.nth(2).tap();
    }
  });

  test('a tap on the words beside the round clock wakes their bars, and they stay', async ({
    page,
  }) => {
    const middle = page.locator('.dial-middle');
    await page.locator('.legend > [data-band="off"]').tap();
    await expect(middle).toHaveText('6 hoursOff work');
    await (await scrollerOf(page))(await middleOf(page.locator('.dial .dial-bar').nth(20)));
    await expect(middle).toHaveText('6 hoursOff work');
    await page.locator('.size h2').tap();
    await expect(middle).toHaveText('12At work');
  });

  test('the drawing of "Pick an hour" answers too, and goes back to 3pm', async ({ page }) => {
    const drawing = page.locator('.picking');
    await drawing.scrollIntoViewIfNeeded();
    await expect(drawing.locator('.knob')).toHaveText('3:00 PM');
    await drawing.locator('.bar').nth(3).tap();
    await expect(drawing.locator('.knob')).toHaveText('10:30 AM');
    await page.getByRole('heading', { name: 'Pick an hour' }).tap();
    await expect(drawing.locator('.knob')).toHaveText('3:00 PM');
  });
});

test.describe('the round clock of 24 bars', () => {
  test.use(IN_SAO_PAULO);

  test('says the hour that is pointed at, and its kind', async ({ page }) => {
    await openAtNow(page);
    const middle = page.locator('.dial-middle');
    await expect(middle).toHaveText('12At work');
    // Midnight is at the top, and the bar of 2 is the third one to its right.
    await page.locator('.dial .dial-bar').nth(2).hover();
    await expect(middle).toHaveText('02Night');
    await expect(page.locator('.dial-kind')).toHaveAttribute('data-band', 'night');
    await page.mouse.move(1, 1);
    await expect(middle).toHaveText('12At work');
  });

  test('has the bar of now in the colour of now, and no other', async ({ page }) => {
    await openAtNow(page);
    const now = page.locator('.dial .dial-bar.is-now');
    await expect(now).toHaveText('12');
    await page.clock.setFixedTime(new Date(NOW.getTime() + 3_600_000));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(now).toHaveText('13');
    await expect(page.locator('.dial-middle')).toHaveText('13At work');
  });

  test('wakes the bars that the words beside it are about, and counts them', async ({ page }) => {
    await openAtNow(page);
    const dial = page.locator('.dial');
    for (const [band, words] of [
      ['work', '8 hoursAt work'],
      ['edge', '2 hoursAlmost'],
      ['off', '6 hoursOff work'],
      ['night', '8 hoursNight'],
    ] as const) {
      await page.locator(`.legend > [data-band="${band}"]`).hover();
      await expect(dial).toHaveAttribute('data-wake', band);
      await expect(page.locator('.dial-middle')).toHaveText(words);
    }
    await page.mouse.move(1, 1);
    await expect(dial).not.toHaveAttribute('data-wake');
    await expect(page.locator('.dial-middle')).toHaveText('12At work');
  });
});

test.describe('the round clock on 12 hours', () => {
  test.use({ timezoneId: 'America/Sao_Paulo', locale: 'en-US' });

  test('has AM or PM beside its hour, and never more than 12 on a bar', async ({ page }) => {
    await openAtNow(page);
    await expect(page.locator('.dial-middle')).toHaveText('12 PMAt work');
    await expect(page.locator('.dial .dial-bar').nth(15)).toHaveText('3');
  });
});
