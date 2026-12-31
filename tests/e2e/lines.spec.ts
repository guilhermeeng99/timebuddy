import type { Locator } from '@playwright/test';
import {
  cityButton,
  FULL_BOARD,
  grip,
  LISBON,
  MUMBAI,
  NOWHERE,
  notice,
  openApp,
  order,
  row,
  SAO_PAULO,
  TOKYO,
} from './board';
import {
  CITIES,
  carry,
  drag,
  expectOrder,
  heard,
  homeMark,
  lifted,
  middleOf,
  NAMES,
  nextFrame,
  undo,
  waitForDragging,
} from './lines';
import { expect, test } from './open-page';

test.use({ locale: 'en-GB', timezoneId: 'America/Sao_Paulo' });

async function boxOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error('nothing to measure');
  return box;
}

test.describe('dragging a line', () => {
  test.beforeEach(async ({ page }) => {
    // So that no line starts near the bottom, where the page would go along.
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height: 1000 });
  });

  test('by its grip puts it where it is dropped, for good', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await drag(page, grip(page, 'Lisbon'), row(page, 'Tokyo'));
    await expectOrder(page, ['São Paulo', 'Mumbai', 'Tokyo', 'Lisbon']);
    await expect(heard(page)).toHaveText('Lisbon: line 4 of 4.');
    await page.reload();
    await expectOrder(page, ['São Paulo', 'Mumbai', 'Tokyo', 'Lisbon']);
  });

  test('by its name does the same with a mouse', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await drag(page, cityButton(page, 'Tokyo'), row(page, 'Lisbon'));
    await expectOrder(page, ['São Paulo', 'Tokyo', 'Lisbon', 'Mumbai']);
  });

  test('never opens the panel, and a click on the name does', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    const start = await middleOf(cityButton(page, 'Lisbon'));
    await carry(page, cityButton(page, 'Lisbon'), row(page, 'Mumbai'));
    // Let go where it began, which the browser could take for a click on the name.
    await page.mouse.move(start.x, start.y);
    await nextFrame(page);
    await page.mouse.up();
    await expect(lifted(page)).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await cityButton(page, 'Lisbon').click();
    await expect(page.getByRole('dialog', { name: 'Lisbon' })).toBeVisible();
  });

  test('lands where it is let go, also when the screen is slow to follow', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    const { x, y } = await middleOf(row(page, 'Lisbon'));
    await carry(page, grip(page, 'Tokyo'), row(page, 'Mumbai'));
    // With the clock stopped no frame comes between the last move and letting go.
    await page.clock.pauseAt('2026-12-30T13:21:00Z');
    await page.mouse.move(x, y);
    await page.mouse.up();
    await page.clock.resume();
    await expectOrder(page, ['São Paulo', 'Tokyo', 'Lisbon', 'Mumbai']);
  });

  test('to the first place makes it home, and "Undo" goes back', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await carry(page, grip(page, 'Mumbai'), row(page, 'São Paulo'));
    await expect(lifted(page)).toHaveClass(/is-leading/);
    await page.mouse.up();
    await expectOrder(page, ['Mumbai', 'São Paulo', 'Lisbon', 'Tokyo']);
    await expect(homeMark(page)).toHaveAccessibleName('Your city: Mumbai. Change it');
    await expect(notice(page)).toContainText('Mumbai is your city now.');
    await undo(page).click();
    await expectOrder(page, NAMES);
  });

  test('shows the whole outline of a line over the first place', async ({ page, isMobile }) => {
    test.skip(isMobile, 'there it is as wide as the day, and goes on beyond the screen');
    await openApp(page, { cities: CITIES });
    await carry(page, grip(page, 'Mumbai'), row(page, 'São Paulo'));
    await expect(lifted(page)).toHaveClass(/is-leading/);
    await expect(lifted(page)).toHaveCSS('scale', '1.015');
    const [seen, card] = [await lifted(page).boundingBox(), page.locator('.board-scroll')];
    expect(seen?.x).toBeGreaterThanOrEqual((await card.boundingBox())?.x ?? Number.NaN);
    await page.keyboard.press('Escape');
    await page.mouse.up();
  });

  test('is never cut, however far it is pulled past the end', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await carry(page, grip(page, 'Mumbai'), row(page, 'Tokyo'));
    const { x, y } = await middleOf(lifted(page));
    await page.mouse.move(x, y + 300, { steps: 6 });
    await nextFrame(page);
    const [seen, card] = [await boxOf(lifted(page)), await boxOf(page.locator('.board'))];
    expect(seen.y + seen.height).toBeLessThanOrEqual(card.y + card.height);
    await page.keyboard.press('Escape');
    await page.mouse.up();
  });

  test('makes the board no wider when it is home that is lifted', async ({ page, isMobile }) => {
    test.skip(isMobile, 'there it scrolls sideways anyway');
    await openApp(page, { cities: CITIES });
    await carry(page, grip(page, 'São Paulo'), row(page, 'Lisbon'));
    await expect(lifted(page)).toHaveCSS('scale', '1.015');
    const room = await page
      .locator('.board-scroll')
      .evaluate(({ scrollWidth, clientWidth }) => scrollWidth - clientWidth);
    expect(room).toBe(0);
    await page.keyboard.press('Escape');
    await page.mouse.up();
  });

  test('keeps its name over the hours, also where they are scrolled', async ({ page }) => {
    await page.setViewportSize({ width: 760, height: 1000 });
    await openApp(page, { cities: CITIES });
    const card = page.locator('.board-scroll');
    await card.evaluate((node) => node.scrollTo({ left: 9999, behavior: 'instant' }));
    await carry(page, grip(page, 'Tokyo'), row(page, 'Mumbai'));
    await expect(lifted(page)).toHaveCSS('scale', '1.015');
    const [label, edge] = [await boxOf(lifted(page).locator('.board-label')), await boxOf(card)];
    expect(label.x).toBeLessThanOrEqual(edge.x + 0.5);
    await page.keyboard.press('Escape');
    await page.mouse.up();
  });

  test('takes home down too, and the next line leads', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await drag(page, grip(page, 'São Paulo'), row(page, 'Mumbai'));
    await expectOrder(page, ['Lisbon', 'Mumbai', 'São Paulo', 'Tokyo']);
    await expect(notice(page)).toContainText('Lisbon is your city now.');
    await undo(page).click();
    await expectOrder(page, NAMES);
  });

  test('makes the others give it room before it lands', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    const before = await middleOf(row(page, 'Lisbon'));
    await carry(page, grip(page, 'Tokyo'), row(page, 'Lisbon'));
    const moved = async () => (await middleOf(row(page, 'Lisbon'))).y - before.y;
    await expect.poll(moved).toBeGreaterThan(40);
    expect(await order(page)).toEqual(NAMES);
  });

  test('takes the page along near the bottom of the window', async ({ page }) => {
    await openApp(page, { cities: FULL_BOARD });
    await carry(page, grip(page, 'Branch 0'), row(page, 'Branch 1'));
    await page.mouse.move(20, 980);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(200);
    await page.mouse.up();
    await expect.poll(async () => (await order(page)).indexOf('Branch 0')).toBeGreaterThan(4);
  });

  test('puts it back with Esc in the middle', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await carry(page, grip(page, 'Tokyo'), row(page, 'São Paulo'));
    await page.keyboard.press('Escape');
    await expect(lifted(page)).toHaveCount(0);
    await page.mouse.up();
    expect(await order(page)).toEqual(NAMES);
    await expect(notice(page)).toBeEmpty();
  });

  test('never lets one with an unknown zone lead', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, NOWHERE, LISBON] });
    const before = await order(page);
    await carry(page, grip(page, 'Olympus'), row(page, 'São Paulo'));
    await expect(lifted(page)).not.toHaveClass(/is-leading/);
    await page.mouse.up();
    await expect(lifted(page)).toHaveCount(0);
    await expect(notice(page)).toContainText('We do not know the time zone of Olympus');
    expect(await order(page)).toEqual(before);
    // Nor because the one above it leaves.
    await drag(page, grip(page, 'São Paulo'), row(page, 'Olympus'));
    await expect(lifted(page)).toHaveCount(0);
    expect(await order(page)).toEqual(before);
  });

  test('forgets a press that was let go beside the board', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await waitForDragging(page, grip(page, 'Tokyo'), row(page, 'Mumbai'));
    const { x, y } = await middleOf(grip(page, 'Lisbon'));
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(2, y);
    await page.mouse.up();
    await page.mouse.move(x, y);
    await page.mouse.move(x, y + 90, { steps: 4 });
    await expect(lifted(page)).toHaveCount(0);
  });

  test('forgets a line that was let go outside the window', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await carry(page, grip(page, 'Tokyo'), row(page, 'Lisbon'));
    const { x, y } = await middleOf(row(page, 'Lisbon'));
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 });
    await expect(lifted(page)).toHaveCount(0);
    expect(await order(page)).toEqual(NAMES);
    // The next click is a click.
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  });

  test('scrolls only for a pointer that goes to the edge, not for one that is there', async ({
    page,
  }) => {
    await openApp(page, { cities: FULL_BOARD });
    await waitForDragging(page, grip(page, 'Branch 0'), row(page, 'Branch 1'));
    const { x, y } = await middleOf(grip(page, 'Branch 9'));
    await page.evaluate((to) => scrollTo(0, to), y - 960);
    const start = await page.evaluate(() => scrollY);
    await page.mouse.move(x, 960);
    await page.mouse.down();
    await page.mouse.move(x, 954, { steps: 3 });
    await expect(lifted(page)).toBeVisible();
    await page.clock.runFor(600);
    expect(await page.evaluate(() => scrollY)).toBe(start);
    await page.mouse.move(x, 990, { steps: 3 });
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(start + 50);
    await page.keyboard.press('Escape');
    await page.mouse.up();
  });

  test('puts the line down when the board changes under it', async ({ page, context }) => {
    await openApp(page, { cities: CITIES });
    await carry(page, grip(page, 'Tokyo'), row(page, 'Lisbon'));
    const other = await context.newPage();
    await other.goto('app/');
    const board = JSON.stringify({ version: 1, home: SAO_PAULO, cities: [MUMBAI, TOKYO] });
    await other.evaluate((value) => localStorage.setItem('timebuddy.board', value), board);
    await expectOrder(page, ['São Paulo', 'Mumbai', 'Tokyo']);
    await expect(lifted(page)).toHaveCount(0);
    await page.mouse.up();
    expect(await order(page)).toEqual(['São Paulo', 'Mumbai', 'Tokyo']);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('waits for a pen to rest on the name, as for a finger', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await waitForDragging(page, grip(page, 'Tokyo'), row(page, 'Mumbai'));
    const session = await page.context().newCDPSession(page);
    const pen = (type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', x: number, y: number) =>
      session.send('Input.dispatchMouseEvent', {
        type,
        x,
        y,
        button: 'left',
        buttons: type === 'mouseReleased' ? 0 : 1,
        clickCount: 1,
        pointerType: 'pen',
      });
    const { x, y } = await middleOf(cityButton(page, 'Lisbon'));
    await pen('mousePressed', x, y);
    await pen('mouseMoved', x, y + 40);
    await page.clock.runFor(600);
    await expect(lifted(page)).toHaveCount(0);
    await pen('mouseReleased', x, y + 40);
    await pen('mousePressed', x, y);
    await expect(lifted(page)).toBeVisible();
    // Once: the line makes room and moves away from there.
    const over = await middleOf(row(page, 'Mumbai'));
    await pen('mouseMoved', x, over.y);
    await pen('mouseReleased', x, over.y);
    await expectOrder(page, ['São Paulo', 'Mumbai', 'Lisbon', 'Tokyo']);
  });
});

test.describe('the grip', () => {
  test('moves the line with the arrows, and says where it is', async ({ page }) => {
    await openApp(page, { cities: [...CITIES, NOWHERE] });
    await grip(page, 'Mumbai').press('ArrowDown');
    await expect(heard(page)).toHaveText('Mumbai: line 4 of 5.');
    await page.keyboard.press('ArrowUp');
    await expect(heard(page)).toHaveText('Mumbai: line 3 of 5.');
    await expect(grip(page, 'Mumbai')).toBeFocused();
    expect(await order(page)).toEqual([...NAMES, 'Olympus']);
  });

  test('goes no further than the two ends', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await grip(page, 'Tokyo').press('ArrowDown');
    await expect(grip(page, 'Tokyo')).toBeFocused();
    expect(await order(page)).toEqual(NAMES);
    await grip(page, 'Lisbon').press('ArrowUp');
    await expect(notice(page)).toContainText('Lisbon is your city now.');
    await page.keyboard.press('ArrowUp');
    await expect(grip(page, 'Lisbon')).toBeFocused();
    expect(await order(page)).toEqual(['Lisbon', 'São Paulo', 'Mumbai', 'Tokyo']);
  });

  test('takes the page along with the line, and the focus stays in sight', async ({ page }) => {
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height: 640 });
    await openApp(page, { cities: FULL_BOARD });
    const isInSight = async () => {
      const { y } = await middleOf(grip(page, 'Branch 0'));
      return y > 0 && y < 640;
    };
    await grip(page, 'Branch 0').focus();
    for (const key of ['ArrowDown', 'ArrowUp']) {
      for (let i = 0; i < 12; i += 1) await page.keyboard.press(key);
      await expect(grip(page, 'Branch 0')).toBeFocused();
      await expect.poll(isInSight).toBe(true);
    }
  });

  test('keeps the line in sight while the arrow is held down', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height: 640 });
    await openApp(page, { cities: FULL_BOARD });
    await grip(page, 'Branch 0').focus();
    // Without a pause between them, all after the first are the repeats of a held key.
    for (let i = 0; i < 14; i += 1) await page.keyboard.down('ArrowDown');
    await nextFrame(page);
    await nextFrame(page);
    const place = await row(page, 'Branch 0').evaluate((line: HTMLElement) => {
      const board = line.offsetParent?.getBoundingClientRect().top ?? Number.NaN;
      return board + line.offsetTop + line.offsetHeight;
    });
    expect(place).toBeLessThanOrEqual(640);
    await page.keyboard.up('ArrowDown');
  });

  test('opens the panel of the city with a click', async ({ page }) => {
    await openApp(page, { cities: CITIES });
    await grip(page, 'Lisbon').click();
    await expect(page.getByRole('dialog', { name: 'Lisbon' })).toBeVisible();
    await page.getByRole('button', { name: 'Move down' }).click();
    // Nothing outside a panel is read while it is open.
    await expect(page.getByRole('dialog').getByRole('status').first()).toHaveText(
      'Lisbon: line 3 of 4.',
    );
  });

  for (const [where, setup] of [
    ['with one city alone', { cities: [SAO_PAULO] }],
    ['on a board that somebody shared', { cities: CITIES, hash: '#c=sao-paulo.dubai' }],
  ] as const) {
    test(`is not there ${where}`, async ({ page }) => {
      await openApp(page, { ...setup, cities: [...setup.cities] });
      await expect(cityButton(page, 'São Paulo')).toBeVisible();
      await expect(page.locator('.board-grip')).toHaveCount(0);
    });
  }
});
