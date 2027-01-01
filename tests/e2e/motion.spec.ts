import type { Locator, Page } from '@playwright/test';
import {
  cityButton,
  focused,
  grip,
  handle,
  LISBON,
  MUMBAI,
  notice,
  openApp,
  order,
  row,
  SAO_PAULO,
} from './board';
import { comeToRest, drag, lifted, middleOf } from './lines';
import { CITIES, chooseTheme, html, moved, travelled, watch } from './movement';
import { expect, test } from './open-page';

test.use({ locale: 'en-GB', timezoneId: 'America/Sao_Paulo' });

/** A bar under the mouse. */
const GROWN = '1 1.16';
/** The dots that fly. */
const cloud = (page: Page) => page.locator('.burst');
/** Every dialog on the page, also the copy of one that is on its way out. */
const dialogs = (page: Page) => page.locator('dialog');

async function pointOf(target: Locator): Promise<[x: number, y: number]> {
  const { x, y } = await middleOf(target);
  return [x, y];
}

/** Stops the circle of the new theme halfway: whatever is pressed next is pressed under it. */
async function stopHalfway(page: Page) {
  await chooseTheme(page, 'Dark');
  const isStopped = () =>
    page.evaluate(() => {
      const circle = document.getAnimations().find(({ effect }) => {
        const part = effect instanceof KeyframeEffect ? effect.pseudoElement : null;
        return part === '::view-transition-new(root)';
      });
      circle?.pause();
      return circle !== undefined;
    });
  await expect.poll(isStopped).toBe(true);
}

test.describe('with motion', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  test('the bead of a new hour jumps in every line, and no hour is drawn again', async ({
    page,
  }) => {
    await openApp(page, { cities: CITIES });
    const seen = await watch(page);
    await handle(page).press('PageUp');
    // From 10:20 to 11:15 at home.
    await expect.poll(() => moved(seen, '.board-bead', 'scale')).toEqual(['11', '14', '23']);
    expect(await moved(seen, '.board-bar:not(.board-bead)')).toEqual([]);
    expect(await seen.evaluate(({ redrawn }) => redrawn)).toBe(0);
  });

  test('a quarter of an hour moves no bead', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    const seen = await watch(page);
    await handle(page).press('ArrowRight');
    await expect(handle(page)).toHaveAttribute('aria-valuetext', '10:30');
    // Only the digit that changed rolls in, and it is the last thing to be noticed here.
    await expect.poll(() => moved(seen, '.board-row .digits > span')).toEqual(['3', '3', '3']);
    expect(await moved(seen, '.board-bar', 'scale')).toEqual([]);
  });

  test('an hour that works for everyone flies dots once', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    const seen = await watch(page);
    const flown = async () => {
      // They wait for the handle to arrive, so longer than that.
      await page.clock.runFor(2000);
      return seen.evaluate(({ clouds }) => clouds);
    };
    await handle(page).press('PageUp');
    await expect(handle(page)).toHaveClass(/board-handle-good/);
    await expect(cloud(page)).toHaveCount(1);
    await expect(cloud(page)).toHaveCount(0);
    // It goes on working, so nothing else flies.
    await handle(page).press('PageUp');
    await expect(handle(page)).toHaveAttribute('aria-valuetext', '12:15, works for everyone');
    expect(await flown()).toBe(1);
    await handle(page).press('Home');
    await expect(handle(page)).not.toHaveClass(/board-handle-good/);
    expect(await flown()).toBe(1);
  });

  test('a line that changes places travels, with the one that makes room', async ({ page }) => {
    await openApp(page, { cities: [...CITIES, MUMBAI] });
    const seen = await watch(page);
    await grip(page, 'Lisbon').press('ArrowDown');
    // It is on its place already, for whoever presses again before it gets there.
    expect(await order(page)).toEqual(['São Paulo', 'Tokyo', 'Lisbon', 'Mumbai']);
    await expect.poll(() => travelled(seen)).toEqual(['lisbon', 'tokyo']);
    await page.keyboard.press('ArrowDown');
    expect(await order(page)).toEqual(['São Paulo', 'Tokyo', 'Mumbai', 'Lisbon']);
    await expect.poll(() => travelled(seen)).toEqual(['lisbon', 'mumbai', 'tokyo']);
  });

  test('dots fly from the mark of a new city of one’s own', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await grip(page, 'Lisbon').press('ArrowUp');
    await expect(cloud(page)).toHaveCount(1);
    await expect(cloud(page)).toHaveCount(0);
  });

  test('a panel gives the focus back at once, and what is seen leaving is only a picture', async ({
    page,
  }) => {
    await openApp(page, { cities: CITIES });
    await cityButton(page, 'Lisbon').press('Enter');
    const close = page.getByRole('dialog').getByRole('button', { name: 'Close' });
    // Stopped halfway, or it would be gone before anybody could look.
    const next = await close.evaluate(async (button: HTMLElement) => {
      button.click();
      await new Promise(requestAnimationFrame);
      for (const animation of document.getAnimations()) animation.pause();
      return document.activeElement?.id;
    });
    expect(next).toBe('city-lisbon');
    await expect(dialogs(page)).toHaveCount(1);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // Right after the last thing on the page, where the copy is.
    await page.evaluate(() => {
      [...document.querySelectorAll<HTMLElement>('main :is(button, a)')].at(-1)?.focus();
    });
    await page.keyboard.press('Tab');
    await expect(dialogs(page).locator(':focus')).toHaveCount(0);
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) animation.play();
    });
    await expect(dialogs(page)).toHaveCount(0);
  });

  test('a panel only fades on its way out, as it was left', async ({ page }) => {
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height: 420 });
    await openApp(page, { cities: CITIES });
    await page.getByRole('button', { name: 'Settings' }).click();
    const panel = page.getByRole('dialog', { name: 'Settings' });
    await expect(panel.locator('select')).toHaveCount(2);
    await comeToRest(panel);
    const seen = await panel.evaluate(async (dialog) => {
      const nextFrame = () => new Promise((done) => requestAnimationFrame(done));
      const lists = (node: Element) => [...node.querySelectorAll('select')].map((s) => s.value);
      dialog.scrollTop = 90;
      const before = { top: dialog.scrollTop, lists: lists(dialog) };
      dialog.querySelector('button')?.click();
      await nextFrame();
      const copy = document.querySelector('dialog');
      if (!copy) throw new Error('nothing is leaving');
      const after = { top: copy.scrollTop, lists: lists(copy) };
      const opacities: number[] = [];
      while (copy.isConnected) {
        const parts = [copy, ...copy.querySelectorAll(':scope > div > *')];
        opacities.push(
          parts.reduce((all, part) => all + Number(getComputedStyle(part).opacity), 0),
        );
        await nextFrame();
      }
      return { before, after, opacities };
    });
    expect(seen.before.top).toBe(90);
    expect(seen.after).toEqual(seen.before);
    expect(seen.opacities).toEqual(seen.opacities.toSorted((a, b) => b - a));
  });

  test('a line caught on its way to a place follows the pointer', async ({ page }) => {
    // Tall enough for all of it: a page that gets shorter scrolls by itself.
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height: 1200 });
    await openApp(page, { cities: [...CITIES, MUMBAI] });
    await drag(page, grip(page, 'Lisbon'), row(page, 'Tokyo'));
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) animation.pause();
    });
    const { x, y } = await middleOf(grip(page, 'Lisbon'));
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 20, { steps: 4 });
    await expect(lifted(page)).toHaveCSS('translate', '0px -20px');
    await page.mouse.up();
  });

  test('a city that was removed is off the board before it is seen leaving', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await cityButton(page, 'Lisbon').press('Enter');
    await page.getByRole('button', { name: 'Remove from the board' }).press('Enter');
    expect(await cityButton(page, 'Lisbon').count()).toBe(0);
    await expect.poll(() => focused(page)).toBe('city-tokyo');
    await expect(page.locator('[data-line]')).toHaveCount(2);
  });

  test('the board stays where it is while its last line leaves', async ({ page }) => {
    // Tall enough for all of it: a page that gets shorter scrolls by itself.
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height: 1200 });
    await openApp(page, { cities: CITIES });
    await cityButton(page, 'Tokyo').click();
    const remove = page.getByRole('button', { name: 'Remove from the board' });
    await comeToRest(page.getByRole('dialog'));
    const places = await remove.evaluate(async (button: HTMLElement) => {
      const placeOf = () => document.querySelector('.board')?.getBoundingClientRect().top;
      const tops = new Set([placeOf()]);
      button.click();
      for (let i = 0; i < 20; i += 1) {
        await new Promise(requestAnimationFrame);
        tops.add(placeOf());
      }
      return [...tops];
    });
    expect(places).toHaveLength(1);
  });

  test('a line that leaves does so from where it was', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    const before = await row(page, 'Tokyo').boundingBox();
    await cityButton(page, 'Tokyo').click();
    const remove = page.getByRole('button', { name: 'Remove from the board' });
    await comeToRest(page.getByRole('dialog'));
    const copy = await remove.evaluate(async (button: HTMLElement) => {
      button.click();
      await new Promise(requestAnimationFrame);
      const leaving = document.querySelector<HTMLElement>('.board > .is-leaving');
      return { left: leaving?.offsetLeft ?? 0, width: leaving?.offsetWidth ?? 0 };
    });
    const board = await page.locator('.board').boundingBox();
    expect(Math.abs((board?.x ?? 0) + copy.left - (before?.x ?? 0))).toBeLessThan(1);
    expect(Math.abs(copy.width - (before?.width ?? 0))).toBeLessThan(1);
  });

  test('a button that leaves keeps its words on one line', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await handle(page).press('ArrowRight');
    const back = page.getByRole('button', { name: 'Back to now' });
    await comeToRest(back);
    const { width } = (await back.boundingBox()) ?? { width: 0 };
    const { x, y } = await middleOf(back);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await expect(back).toHaveCSS('scale', '0.92');
    // Stopped as it begins to leave, or it would be gone before anybody could look.
    await page.evaluate(() => {
      const stop = () => {
        for (const animation of document.getAnimations()) animation.pause();
      };
      addEventListener('click', () => requestAnimationFrame(stop), { once: true });
    });
    await page.mouse.up();
    const copy = page.locator('.is-leaving', { hasText: 'Back to now' });
    await expect(copy).toHaveCount(1);
    expect(await copy.evaluate((node: HTMLElement) => node.offsetWidth)).toBeCloseTo(width, -0.5);
  });

  test('a notice leaves in one piece', async ({ page }) => {
    await openApp(page, { cities: [...CITIES, MUMBAI] });
    for (const name of ['Mumbai', 'Tokyo', 'Lisbon']) {
      await cityButton(page, name).click();
      await page.getByRole('button', { name: 'Remove from the board' }).click();
      const undo = notice(page).getByRole('button', { name: 'Undo' });
      await comeToRest(notice(page));
      const moved = await undo.evaluate(async (button: HTMLElement) => {
        const placeOf = (node?: Element) => node?.getBoundingClientRect().top ?? Number.NaN;
        const before = placeOf(button);
        button.click();
        await new Promise(requestAnimationFrame);
        const copies = [...document.querySelectorAll('.is-leaving button')];
        return placeOf(copies.find(({ textContent }) => textContent === 'Undo')) - before;
      });
      expect(Math.abs(moved)).toBeLessThan(20);
      await expect(page.locator('.is-leaving')).toHaveCount(0);
    }
  });

  test('the ring around the hour is whole', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await handle(page).focus();
    await page.keyboard.press('ArrowRight');
    const [ring, board] = [await handle(page).boundingBox(), page.locator('.board')];
    const room = await handle(page).evaluate((node) => {
      const { outlineOffset, outlineWidth } = getComputedStyle(node);
      return Number.parseFloat(outlineOffset) + Number.parseFloat(outlineWidth);
    });
    expect(room).toBeGreaterThan(0);
    expect((ring?.y ?? 0) - room).toBeGreaterThanOrEqual((await board.boundingBox())?.y ?? 0);
  });

  test('the bead jumps from the size it has under the mouse, and back to it', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'nothing hovers under a finger');
    await openApp(page, { cities: CITIES });
    const bar = page.locator('[data-line="lisbon"] .board-bar-work').first();
    const { x, y } = await middleOf(bar);
    await page.mouse.move(x, y);
    await expect(bar).toHaveCSS('scale', GROWN);
    await page.evaluate(() => {
      const stop = () => {
        for (const jump of document.getAnimations()) {
          if (!(jump instanceof CSSTransition)) jump.pause();
        }
        requestAnimationFrame(stop);
      };
      stop();
    });
    await page.mouse.click(x, y);
    /** The size at one end of the jump, once the press itself is over. */
    const sizeAt = (end: 'start' | 'end') =>
      page.locator('[data-line="lisbon"] .board-bead').evaluate((node, where) => {
        const jump = node.getAnimations().find((one) => !(one instanceof CSSTransition));
        const { delay = 0, duration = 0 } = jump?.effect?.getComputedTiming() ?? {};
        if (!jump) return 'no jump';
        jump.currentTime = Number(delay) + (where === 'end' ? Number(duration) - 0.01 : 0);
        const [wide, tall = wide] = getComputedStyle(node).scale.split(' ').map(Number);
        return `${wide?.toFixed(2)} ${tall?.toFixed(2)}`;
      }, end);
    await expect.poll(() => sizeAt('start')).toBe('1.00 1.16');
    await expect.poll(() => sizeAt('end')).toBe('1.00 1.16');
  });

  test('a bar grows only under the mouse, and the bead over it as one', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'nothing hovers under a finger');
    await openApp(page, { cities: CITIES });
    const hours = page.locator('[data-line="tokyo"] .board-hour');
    const bead = hours.locator('.board-bead');
    // Beside it in the code, and far from it on the screen.
    await page.mouse.move(...(await pointOf(hours.nth(23))));
    await expect(hours.nth(23).locator('.board-bar')).toHaveCSS('scale', GROWN);
    await expect(bead).toHaveCSS('scale', 'none');
    await page.mouse.move(...(await pointOf(bead)));
    await expect(bead).toHaveCSS('scale', GROWN);
    // The bar under it stays as it is, or its edge would show around the bead.
    expect(await hours.locator('.board-bar-night:hover').count()).toBe(0);
  });

  test('the dark theme opens and stays, and the last choice is the one that counts', async ({
    page,
  }) => {
    await openApp(page, { cities: CITIES });
    await page.getByRole('button', { name: 'Settings' }).click();
    await chooseTheme(page, 'Dark');
    await expect(html(page)).toHaveAttribute('data-theme', 'dark');
    await chooseTheme(page, 'Light');
    await chooseTheme(page, 'Dark');
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
    await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  });

  test('a click while the theme opens goes where it was meant', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await page.getByRole('button', { name: 'Settings' }).click();
    await comeToRest(page.getByRole('dialog'));
    const close = await middleOf(page.getByRole('button', { name: 'Close' }));
    await stopHalfway(page);
    // Playwright itself would wait until nothing covers the button.
    await page.mouse.click(close.x, close.y);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  });

  test('a press beside the panel closes it, also while the theme opens', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await page.getByRole('button', { name: 'Settings' }).click();
    await comeToRest(page.getByRole('dialog'));
    await stopHalfway(page);
    await page.mouse.click(3, 3);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('a press on a list opens it, also while the theme opens', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await page.getByRole('button', { name: 'Settings' }).click();
    await comeToRest(page.getByRole('dialog'));
    const list = page.getByLabel('From', { exact: true });
    const { x, y } = await middleOf(list);
    await stopHalfway(page);
    await page.mouse.click(x, y);
    await expect(list).toBeFocused();
    await expect.poll(() => list.evaluate((node) => node.matches(':open'))).toBe(true);
  });
});
