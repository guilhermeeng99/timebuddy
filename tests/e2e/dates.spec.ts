import {
  ask,
  box,
  cityButton,
  clockOf,
  LISBON,
  LONDON,
  line,
  MUMBAI,
  NEW_YORK,
  notice,
  openApp,
  row,
  SAO_PAULO,
  SYDNEY,
  TOKYO,
} from './board';
import { expect, test } from './open-page';

test.use({ locale: 'en-GB', timezoneId: 'America/Sao_Paulo' });

test.describe('a clock change', () => {
  test('is counted on the home calendar', async ({ page }) => {
    // New York changes at 07:00Z on 14 March 2027, which is already the 14th in Tokyo.
    await openApp(page, { cities: [TOKYO, NEW_YORK], now: '2027-03-13T13:00:00Z' });
    await expect(row(page, 'New York')).toContainText('clock changes tomorrow');
  });

  test('does not take the hour away from the days around it', async ({ page }) => {
    await openApp(page, { cities: [LONDON, LISBON], now: '2027-03-27T01:30:00Z' });
    const next = page.getByRole('button', { name: 'Next day' });
    await next.click();
    await expect(clockOf(page, 'London')).toHaveText('02:30');
    await expect(page.getByText('The clock in London jumps over 01:30')).toBeVisible();
    await next.click();
    await expect(clockOf(page, 'London')).toHaveText('01:30');
  });

  test('at midnight does not skip the date that was asked for', async ({ page }) => {
    const nuuk = line('nuuk', 'America/Nuuk', 'Nuuk');
    // 23:30 on the 26th there. On the 27th the clock goes from 23:00 to midnight.
    await openApp(page, { cities: [nuuk, LISBON], now: '2027-03-27T01:30:00Z' });
    await page.getByRole('button', { name: 'Next day' }).click();
    await expect(page.getByText(/^Sat 27 Mar$/)).toBeVisible();
    await expect(page.getByText('The clock in Nuuk jumps over 23:30')).toBeVisible();
  });

  test('takes the hour of the city that is home now', async ({ page }) => {
    await openApp(page, { cities: [LONDON, TOKYO], now: '2027-03-27T01:30:00Z' });
    const next = page.getByRole('button', { name: 'Next day' });
    await next.click();
    await expect(clockOf(page, 'London')).toHaveText('02:30');
    await cityButton(page, 'Tokyo').click();
    await page.getByRole('button', { name: 'Make it my city' }).click();
    await expect(clockOf(page, 'Tokyo')).toHaveText('10:30');
    await next.click();
    // Not 01:30, which is what London was missing.
    await expect(clockOf(page, 'Tokyo')).toHaveText('10:30');
  });

  test('is told from the date on the screen, and not from today', async ({ page }) => {
    await openApp(page, { cities: [LONDON, NEW_YORK], now: '2026-10-24T10:00:00Z' });
    const london = row(page, 'London');
    await expect(london).toContainText('clock changes tomorrow');
    await page.getByRole('button', { name: 'Next day' }).click();
    await expect(london).toContainText('clock changes on this day');
    await ask(page, '15/6/2027 12h');
    await expect(clockOf(page, 'London')).toHaveText('12:00');
    await expect(london).not.toContainText('clock');
    await ask(page, '20/10/2026 12h');
    await expect(london).toContainText('clock changes on 25 Oct');
    await ask(page, '20/3/2027 12h');
    await expect(london).toContainText('clock changes on 28 Mar 2027');
  });

  test('is named by the date it has in that city, as in its panel', async ({ page }) => {
    // 01:00Z on 28 March 2027: Sunday the 28th in London, and still the 27th in São Paulo.
    await openApp(page, { cities: [SAO_PAULO, LONDON], now: '2027-02-10T13:00:00Z' });
    const london = row(page, 'London');
    await ask(page, '27/3/2027 12h');
    await expect(clockOf(page, 'London')).toHaveText('15:00');
    await expect(london).toContainText('clock changes on 28 Mar');
    await cityButton(page, 'London').click();
    await expect(page.getByRole('dialog')).toContainText('28 Mar: forward 1h');
    await page.keyboard.press('Escape');
    await ask(page, '28/3/2027 12h');
    await expect(london).toContainText('clock changes on this day');
    await ask(page, '29/3/2027 12h');
    await expect(clockOf(page, 'London')).toHaveText('16:00');
    await expect(london).not.toContainText('clock');
  });

  test('that comes tonight is counted from here, whatever the date there', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LONDON], now: '2027-03-28T00:30:00Z' });
    await expect(row(page, 'London')).toContainText('clock changes today');
  });

  test('has happened once the hour on the screen is past it', async ({ page }) => {
    await openApp(page, { cities: [LONDON, LISBON], now: '2026-10-25T00:30:00Z' });
    await expect(row(page, 'London')).toContainText('clock changes today');
    await ask(page, '15h');
    await expect(row(page, 'London')).toContainText('clock changed today');
  });

  test('is not talked about after the screen left that hour', async ({ page }) => {
    await openApp(page, { cities: [LONDON, LISBON], now: '2027-03-27T01:30:00Z' });
    const next = page.getByRole('button', { name: 'Next day' });
    await next.click();
    await expect(notice(page)).toContainText('The clock in London jumps over 01:30');
    await next.click();
    await expect(notice(page)).toBeEmpty();
    await ask(page, '31/10/2027 1h30');
    await expect(notice(page)).toContainText('01:30 happens twice in London');
    await page.getByRole('button', { name: 'Back to now' }).click();
    await expect(notice(page)).toBeEmpty();
  });

  test('does not take away the way back from something else', async ({ page }) => {
    await openApp(page, { cities: [LONDON, LISBON] });
    await cityButton(page, 'Lisbon').click();
    await page.getByRole('button', { name: 'Remove from the board' }).click();
    await page.getByRole('button', { name: 'Next day' }).click();
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
    await ask(page, '15h in Tokyo');
    await expect(clockOf(page, 'Tokyo')).toHaveText('15:00');
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  });
});

test.describe('in the English of Chicago, a clock change', () => {
  test.use({ locale: 'en-US' });
  test('on another date is named by its own', async ({ page }) => {
    await openApp(page, { cities: [LONDON, LISBON], now: '2026-10-20T10:00:00Z' });
    await expect(row(page, 'London')).toContainText('clock changes in 5 days');
    await ask(page, '10/21/2026 12:00');
    await expect(row(page, 'London')).toContainText('clock changes on Oct 25');
    await ask(page, '10/25/2026 12:00');
    await expect(row(page, 'London')).toContainText('clock changes on this day');
  });
});

test.describe('dates', () => {
  test('in another year say which one', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await box(page).fill('29/12 15h');
    await expect(page.getByRole('option')).toContainText('29 Dec 2027');
    await box(page).press('Enter');
    const date = page.locator('fieldset [aria-live]');
    await expect(date).toHaveText('Wed, 29 Dec 2027');
    // Whole, and not cut with an ellipsis. Measured on the words, and not on what holds them.
    const words = date.getByText('Wed, 29 Dec 2027');
    expect(await words.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    await page.getByRole('button', { name: 'Share' }).click();
    await expect(page.getByText('São Paulo: 15:00 (Wed, 29 Dec 2027)')).toBeVisible();
  });

  test('two days away are named, not called tomorrow', async ({ page }) => {
    const pago = line('pago-pago', 'Pacific/Pago_Pago', 'Pago Pago');
    const kiritimati = line('kiritimati', 'Pacific/Kiritimati', 'Kiritimati');
    await openApp(page, { cities: [pago, kiritimati], now: '2026-12-31T10:30:00Z' });
    await expect(row(page, 'Kiritimati').locator('.board-label')).toContainText('1 Jan');
  });

  test('keep their last letter when midnight is near the end of the day', async ({ page }) => {
    const madrid = line('madrid', 'Europe/Madrid', 'Madrid');
    await openApp(page, { cities: [LISBON, madrid] });
    const track = row(page, 'Madrid').locator('.board-track');
    const cut = await track.evaluate((node) => {
      const date = node.querySelector('.board-midnight span')?.getBoundingClientRect();
      const { left, right } = node.getBoundingClientRect();
      return !date || date.right > right || date.left < left;
    });
    expect(cut).toBe(false);
  });

  test('typed on a keyboard show which part is being changed', async ({ page }) => {
    test.skip(test.info().project.name === 'phone', 'a phone opens its own picker');
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    const field = page.getByLabel('Pick a date');
    await page.getByRole('button', { name: 'Previous day' }).focus();
    await expect(field).toHaveCSS('opacity', '0');
    await page.keyboard.press('Tab');
    await expect(field).toHaveCSS('opacity', '1');
    for (let i = 0; i < 4; i += 1) await page.keyboard.press('Tab');
    await expect(field).toHaveCSS('opacity', '0');
  });

  test('change and keep the time to the minute, up to the last one', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON], now: '2026-12-31T02:52:00Z' });
    const next = page.getByRole('button', { name: 'Next day' });
    await next.click();
    await expect(clockOf(page, 'São Paulo')).toHaveText('23:52');
    await page.getByRole('button', { name: 'Previous day' }).click();
    await expect(clockOf(page, 'São Paulo')).toHaveText('23:52');
    await ask(page, '23h59');
    await next.click();
    await expect(clockOf(page, 'São Paulo')).toHaveText('23:59');
  });

  test('turn exactly at the line of each row', async ({ page }) => {
    const paris = line('paris', 'Europe/Paris', 'Paris');
    await openApp(page, { cities: [LONDON, paris, MUMBAI, TOKYO, SYDNEY] });
    const distances = await page.locator('.board-midnight').evaluateAll((lines) =>
      lines.map((mark) => {
        const hours = [...(mark.closest('.board-track')?.children ?? [])];
        const midnight = hours.find((hour) => hour.textContent?.includes('00:00,'));
        const start = midnight?.getBoundingClientRect().left ?? Number.NaN;
        // It is as thick as its border, and the day turns in the middle of it.
        const half = Number.parseFloat(getComputedStyle(mark).borderLeftWidth) / 2;
        return Math.abs(mark.getBoundingClientRect().left + half - start);
      }),
    );
    // Paris is the one with its date before the line.
    await expect(row(page, 'Paris').locator('.board-midnight-late')).toHaveCount(1);
    // And the date ends there, or it would cover the top of the line.
    const covered = await row(page, 'Paris')
      .locator('.board-midnight')
      .evaluate((mark) => {
        const date = mark.querySelector('span')?.getBoundingClientRect().right ?? Number.NaN;
        return date - mark.getBoundingClientRect().left;
      });
    expect(covered).toBeLessThan(0.1);
    expect(distances).toHaveLength(4);
    for (const distance of distances) expect(distance).toBeLessThan(0.5);
  });

  test('out of reach are refused aloud, and the field goes back', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    const field = page.getByLabel('Pick a date');
    // As it is while the year is typed: nothing to say yet.
    await field.fill('0205-12-31');
    await expect(notice(page)).toBeEmpty();
    await field.fill('2050-12-31');
    await expect(notice(page)).toContainText('The board goes ten years to each side.');
    await field.blur();
    await expect(field).toHaveValue('2026-12-30');
    await field.fill('2027-01-04');
    await expect(clockOf(page, 'São Paulo')).toHaveText('10:20');
    await expect(notice(page)).toBeEmpty();
  });

  test('in another year say which one in the panel of a city too', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await cityButton(page, 'Lisbon').click();
    const panel = page.getByRole('dialog');
    await expect(panel).toContainText('13:20');
    await expect(panel).toContainText('Wednesday 30 December');
    await expect(panel).not.toContainText('2026');
    await page.keyboard.press('Escape');
    await ask(page, '15/6/2030 15h');
    await cityButton(page, 'Lisbon').click();
    await expect(panel).toContainText('19:00');
    await expect(panel).toContainText('Saturday, 15 June 2030');
    await expect(panel).toContainText('27 Oct 2030: back');
  });
});
