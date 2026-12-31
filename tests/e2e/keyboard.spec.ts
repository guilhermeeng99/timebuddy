import {
  ask,
  cityButton,
  clockOf,
  focused,
  handle,
  LISBON,
  LONDON,
  MUMBAI,
  NOWHERE,
  notice,
  openApp,
  row,
  SAO_PAULO,
  TOKYO,
} from './board';
import { expect, test } from './open-page';

test.use({ locale: 'en-GB', timezoneId: 'America/Sao_Paulo' });

test.describe('the keyboard', () => {
  test('never loses its place', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON, TOKYO] });
    await cityButton(page, 'Lisbon').press('Enter');
    await page.getByRole('button', { name: 'Remove from the board' }).press('Enter');
    await expect.poll(() => focused(page)).toBe('city-tokyo');
    await page.getByRole('button', { name: 'Undo' }).press('Enter');
    await expect.poll(() => focused(page)).toBe('city-lisbon');
    await cityButton(page, 'Tokyo').press('Enter');
    const up = page.getByRole('button', { name: 'Move up' });
    await up.press('Enter');
    await expect(up).toHaveAttribute('aria-disabled', 'true');
    await expect(up).toBeFocused();
    await page.keyboard.press('Escape');
    await handle(page).press('PageUp');
    await page.getByRole('button', { name: 'Back to now' }).press('Enter');
    await expect.poll(() => focused(page)).toBe('moment');
  });

  test('goes on to the first city that was added', async ({ page }) => {
    await openApp(page);
    await page.getByRole('button', { name: 'Lisbon' }).press('Enter');
    await expect.poll(() => focused(page)).toBe('city-lisbon');
  });

  test('goes back to the hour from a notice', async ({ page }) => {
    await openApp(page, { cities: [LONDON, LISBON], now: '2026-10-24T10:00:00Z' });
    await ask(page, '25/10 1h30');
    await page.getByRole('button', { name: 'See the second' }).press('Enter');
    await expect.poll(() => focused(page)).toBe('moment');
    await page.keyboard.press('ArrowRight');
    await expect(clockOf(page, 'London')).toHaveText('01:45');
    await ask(page, 'Tokyo');
    await notice(page).getByRole('button', { name: 'Close' }).press('Enter');
    await expect.poll(() => focused(page)).toBe('moment');
  });

  test('goes on to the city that took the place of an unknown one', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, NOWHERE] });
    await cityButton(page, 'Olympus').press('Enter');
    await page.getByLabel('Choose the city again').fill('athens');
    await page.getByRole('button', { name: 'Athens' }).press('Enter');
    await expect.poll(() => focused(page)).toBe('city-athens');
  });

  test('goes on to the city that became home', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON, TOKYO] });
    await cityButton(page, 'Tokyo').press('Enter');
    await page.getByRole('button', { name: 'Make it my city' }).press('Enter');
    await expect.poll(() => focused(page)).toBe('city-tokyo');
  });

  for (const [answer, next] of [
    ['Add them to my board', 'city-tokyo'],
    ['Leave out', 'city-sao-paulo'],
  ] as const) {
    test(`goes on to the board after “${answer}”`, async ({ page }) => {
      const leftovers = JSON.stringify([TOKYO]);
      await openApp(page, {
        cities: [SAO_PAULO, LISBON],
        storage: { 'timebuddy.leftovers': leftovers },
      });
      const question = page.getByText('Only this browser had Tokyo.');
      await expect(question).toBeVisible();
      await page.getByRole('button', { name: answer }).press('Enter');
      await expect(question).toBeHidden();
      await expect.poll(() => focused(page)).toBe(next);
    });
  }

  test('goes on to the board on the screen when that is a shared one', async ({ page }) => {
    await openApp(page, {
      cities: [SAO_PAULO, LISBON],
      storage: { 'timebuddy.leftovers': JSON.stringify([TOKYO, MUMBAI]) },
      hash: '#c=london.dubai',
    });
    await page.getByRole('button', { name: 'Add them to my board' }).press('Enter');
    await expect.poll(() => focused(page)).toBe('city-london');
    // Their lines are on the board that is hidden, so only words can say it.
    await expect(notice(page)).toContainText('2 cities joined your board.');
    await page.getByRole('button', { name: 'Go to my board' }).press('Enter');
    await expect(clockOf(page, 'Tokyo')).toHaveText('22:20');
  });

  test('goes to your own line when another tab removes the city of the panel', async ({
    page,
    context,
  }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON, TOKYO] });
    await cityButton(page, 'Tokyo').press('Enter');
    await expect(page.getByRole('dialog', { name: 'Tokyo' })).toBeVisible();
    const other = await context.newPage();
    await other.goto('app/');
    const write = (cities: object[]) =>
      other.evaluate(
        (value) => localStorage.setItem('timebuddy.board', value),
        JSON.stringify({ version: 1, home: SAO_PAULO, cities }),
      );
    await write([LISBON]);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect.poll(() => focused(page)).toBe('city-sao-paulo');
    // And the panel does not come back with the city.
    await write([LISBON, TOKYO]);
    await expect(cityButton(page, 'Tokyo')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('goes on to the line of a city that another tab added', async ({ page, context }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await ask(page, '15h in Dubai');
    await page.getByRole('button', { name: 'Add', exact: true }).focus();
    const other = await context.newPage();
    await openApp(other, { cities: [SAO_PAULO, LISBON] });
    await ask(other, 'Dubai');
    // Once, on the board, and not a second time as somebody passing by.
    await expect(page.getByRole('button', { name: 'Add', exact: true })).toBeHidden();
    await expect(row(page, 'Dubai')).toHaveCount(1);
    await expect.poll(() => focused(page)).toBe('city-dubai');
  });

  test('goes on to the board on the screen after an "Undo" that it hides', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON, TOKYO] });
    await cityButton(page, 'Tokyo').click();
    await page.getByRole('button', { name: 'Remove from the board' }).click();
    await page.evaluate(() => {
      location.hash = '#c=london.dubai';
    });
    await expect(row(page, 'London')).toBeVisible();
    await page.getByRole('button', { name: 'Undo' }).press('Enter');
    await expect(notice(page)).toContainText('One city joined your board.');
    await expect.poll(() => focused(page)).toBe('city-london');
  });

  test('leaves the arrows with Alt, Ctrl or Cmd to the browser', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await handle(page).focus();
    for (const key of ['Alt', 'Control', 'Meta']) {
      const isTaken = await handle(page).evaluate((node, modifier) => {
        const event = new KeyboardEvent('keydown', {
          key: 'ArrowLeft',
          bubbles: true,
          cancelable: true,
          altKey: modifier === 'Alt',
          ctrlKey: modifier === 'Control',
          metaKey: modifier === 'Meta',
        });
        return !node.dispatchEvent(event);
      }, key);
      expect(isTaken).toBe(false);
    }
    await expect(clockOf(page, 'Lisbon')).toHaveText('13:20');
  });

  test('is on its new place before the next key arrives', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await ask(page, 'Tokyo');
    const close = notice(page).getByRole('button', { name: 'Close' });
    // A frame later, the focus would be taken from whoever had moved on by then.
    const next = await close.evaluate(async (button: HTMLElement) => {
      button.focus();
      button.click();
      await Promise.resolve();
      return document.activeElement?.id;
    });
    expect(next).toBe('moment');
  });

  test('goes from the box to a line without opening it', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    const clicked = page.evaluate(
      () =>
        new Promise((resolve) => {
          addEventListener('click', () => resolve('clicked'));
          addEventListener('keyup', () => resolve('only the key'));
        }),
    );
    await ask(page, 'Lisbon');
    await expect.poll(() => focused(page)).toBe('city-lisbon');
    // The browser sends the rest of the key press to whatever has the focus by then.
    expect(await clicked).toBe('only the key');
  });

  test('stays on the arrow that reached the last date', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await ask(page, '27/12/2036 12h');
    await expect(handle(page)).toBeFocused();
    const next = page.getByRole('button', { name: 'Next day' });
    await next.press('Enter');
    await expect(page.getByText('Sun, 28 Dec 2036')).toBeVisible();
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    await expect(next).toBeFocused();
    await next.press('Enter');
    await expect(page.getByText('Sun, 28 Dec 2036')).toBeVisible();
  });
});
