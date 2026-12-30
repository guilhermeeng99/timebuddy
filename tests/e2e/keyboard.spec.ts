import {
  ask,
  clockOf,
  focused,
  handle,
  LISBON,
  LONDON,
  MUMBAI,
  NOWHERE,
  notice,
  openApp,
  SAO_PAULO,
  TOKYO,
} from './board';
import { expect, test } from './open-page';

test.use({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });

test.describe('the keyboard', () => {
  test('never loses its place', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON, TOKYO] });
    await page.getByRole('button', { name: 'Lisboa: detalhes' }).press('Enter');
    await page.getByRole('button', { name: 'Remover do quadro' }).press('Enter');
    await expect.poll(() => focused(page)).toBe('city-tokyo');
    await page.getByRole('button', { name: 'Desfazer' }).press('Enter');
    await expect.poll(() => focused(page)).toBe('city-lisbon');
    await page.getByRole('button', { name: 'Tóquio: detalhes' }).press('Enter');
    const up = page.getByRole('button', { name: 'Subir' });
    await up.press('Enter');
    await expect(up).toHaveAttribute('aria-disabled', 'true');
    await expect(up).toBeFocused();
    await page.keyboard.press('Escape');
    await handle(page).press('PageUp');
    await page.getByRole('button', { name: 'Voltar para agora' }).press('Enter');
    await expect.poll(() => focused(page)).toBe('moment');
  });

  test('goes on to the first city that was added', async ({ page }) => {
    await openApp(page);
    await page.getByRole('button', { name: 'Lisboa' }).press('Enter');
    await expect.poll(() => focused(page)).toBe('city-lisbon');
  });

  test('goes back to the hour from a notice', async ({ page }) => {
    await openApp(page, { cities: [LONDON, LISBON], now: '2026-10-24T10:00:00Z' });
    await ask(page, '25/10 1h30');
    await page.getByRole('button', { name: 'Ver a segunda' }).press('Enter');
    await expect.poll(() => focused(page)).toBe('moment');
    await page.keyboard.press('ArrowRight');
    await expect(clockOf(page, 'Londres')).toHaveText('01:45');
    await ask(page, 'Tóquio');
    await notice(page).getByRole('button', { name: 'Fechar' }).press('Enter');
    await expect.poll(() => focused(page)).toBe('moment');
  });

  test('goes on to the city that took the place of an unknown one', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, NOWHERE] });
    await page.getByRole('button', { name: 'Olympus: detalhes' }).press('Enter');
    await page.getByLabel('Escolher a cidade de novo').fill('atenas');
    await page.getByRole('button', { name: 'Atenas' }).press('Enter');
    await expect.poll(() => focused(page)).toBe('city-athens');
  });

  test('goes on to the city that became home', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON, TOKYO] });
    await page.getByRole('button', { name: 'Tóquio: detalhes' }).press('Enter');
    await page.getByRole('button', { name: 'Usar como minha cidade' }).press('Enter');
    await expect.poll(() => focused(page)).toBe('city-tokyo');
  });

  for (const [answer, next] of [
    ['Adicionar ao quadro', 'city-tokyo'],
    ['Deixar de fora', 'city-sao-paulo'],
  ] as const) {
    test(`goes on to the board after “${answer}”`, async ({ page }) => {
      const leftovers = JSON.stringify([TOKYO]);
      await openApp(page, {
        cities: [SAO_PAULO, LISBON],
        storage: { 'timebuddy.leftovers': leftovers },
      });
      await page.getByRole('button', { name: answer }).press('Enter');
      await expect(page.getByText('Tóquio estava só neste navegador.')).toBeHidden();
      await expect.poll(() => focused(page)).toBe(next);
    });
  }

  test('stays on the arrow that reached the last date', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await ask(page, '27/12/2036 12h');
    await expect(handle(page)).toBeFocused();
    const next = page.getByRole('button', { name: 'Próximo dia' });
    await next.press('Enter');
    await expect(page.getByText('dom, 28 de dez de 2036')).toBeVisible();
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    await expect(next).toBeFocused();
    await next.press('Enter');
    await expect(page.getByText('dom, 28 de dez de 2036')).toBeVisible();
  });
});

test('closing a notice with a finger does not scroll the page away', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 500 });
  await openApp(page, { cities: [SAO_PAULO, LISBON, LONDON, MUMBAI] });
  await ask(page, 'Tóquio');
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  const before = await page.evaluate(() => scrollY);
  expect(before).toBeGreaterThan(100);
  await notice(page).getByRole('button', { name: 'Fechar' }).click();
  await expect.poll(() => focused(page)).toBe('moment');
  expect(await page.evaluate(() => scrollY)).toBe(before);
});
