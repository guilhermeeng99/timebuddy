import type { Page } from '@playwright/test';
import {
  ask,
  box,
  clockOf,
  handle,
  LISBON,
  line,
  MUMBAI,
  NOWHERE,
  openApp,
  row,
  SAO_PAULO,
  TOKYO,
} from './board';
import { expect, expectNoSidewaysScroll, test } from './open-page';

test.use({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });

const LONDON = line('london', 'Europe/London', 'London');
const names = (page: Page) => page.locator('.board-row button');

/** Twenty more besides the home city: no room for another. */
const FULL = [
  SAO_PAULO,
  ...Array.from({ length: 20 }, (_, i) => line(`zone-${i}`, 'Asia/Tokyo', `Filial ${i}`)),
];

test.describe('a browser that does not save', () => {
  test('keeps the cities on the screen and says so while it lasts', async ({ page }) => {
    await page.addInitScript(() => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key.startsWith('timebuddy.') && sessionStorage.getItem('full')) {
          throw new DOMException('full', 'QuotaExceededError');
        }
        write.call(this, key, value);
      };
    });
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await page.evaluate(() => sessionStorage.setItem('full', '1'));
    await ask(page, 'Tóquio');
    await expect(clockOf(page, 'Tóquio')).toHaveText('22:20');
    await expect(page.getByRole('alert')).toContainText('não está deixando salvar');
    await page.evaluate(() => sessionStorage.removeItem('full'));
    await ask(page, 'Londres');
    await expect(page.getByRole('alert')).toBeHidden();
    await page.reload();
    await expect(names(page)).toHaveText(['São Paulo', 'Lisboa', 'Tóquio', 'Londres']);
  });

  test('still works when it does not even let us read', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('blocked', 'SecurityError');
        },
      });
    });
    await page.clock.install({ time: new Date('2026-12-30T13:20:00Z') });
    await page.goto('app/');
    await page.getByRole('button', { name: 'Lisboa' }).click();
    await expect(clockOf(page, 'Lisboa')).toHaveText('13:20');
    await expect(page.getByRole('alert')).toContainText('não está deixando salvar');
  });
});

test.describe('a full board', () => {
  test('gives a removed city back only when there is room', async ({ page }) => {
    await openApp(page, { cities: FULL });
    await page.getByRole('button', { name: 'Filial 3: detalhes' }).click();
    await page.getByRole('button', { name: 'Remover do quadro' }).click();
    await ask(page, 'Dubai');
    await expect(page.getByText('Dubai entrou no quadro.')).toBeVisible();
    await ask(page, 'Lisboa');
    await expect(page.getByText('já tem 20 cidades além da sua')).toBeVisible();
    await expect(names(page)).toHaveCount(21);
  });

  test('keeps a shared board in sight when it does not all fit', async ({ page }) => {
    await openApp(page, { cities: FULL.slice(0, 20), hash: '#c=london.lisbon.dubai' });
    await page.getByRole('button', { name: 'Adicionar ao meu quadro' }).click();
    await expect(
      page.getByText('Uma cidade entrou no seu quadro. Não couberam Lisboa e Dubai'),
    ).toBeVisible();
    await expect(page.getByText('Alguém compartilhou estas cidades')).toBeVisible();
  });

  test('keeps what was left behind at sign-in until it fits', async ({ page }) => {
    const leftovers = JSON.stringify([LISBON]);
    await openApp(page, { cities: FULL, storage: { 'timebuddy.leftovers': leftovers } });
    await page.getByRole('button', { name: 'Adicionar ao quadro' }).click();
    await expect(page.getByText('já tem 20 cidades além da sua')).toBeVisible();
    await expect(page.getByText('Lisboa estava só neste navegador.')).toBeVisible();
  });
});

test.describe('a link', () => {
  test('with one city does not offer to change a board that is hidden', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON], hash: '#c=london' });
    await expect(clockOf(page, 'Londres')).toHaveText('13:20');
    await expect(page.getByText('Com quais cidades você fala?')).toBeHidden();
    await box(page).fill('Tóquio');
    await expect(page.getByRole('option')).toContainText('Comparar com Tóquio');
    await box(page).press('Enter');
    await expect(page.getByText('Só para comparar')).toBeVisible();
    await page.getByRole('button', { name: 'Ir para o meu quadro' }).click();
    await expect(names(page)).toHaveText(['São Paulo', 'Lisboa']);
  });

  test('that arrived broken says so and leaves the board alone', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON], hash: '#c=%E0%A4%A' });
    await expect(page.getByText('Este link veio incompleto.')).toBeVisible();
    await expect(names(page)).toHaveText(['São Paulo', 'Lisboa']);
  });
});

test.describe('a notice', () => {
  test('goes away by itself even after one was closed by hand', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO] });
    await ask(page, 'Lisboa');
    await page.getByRole('status').getByRole('button', { name: 'Fechar' }).click();
    await ask(page, 'Tóquio');
    const notice = page.getByText('Tóquio entrou no quadro.');
    await expect(notice).toBeVisible();
    await page.mouse.move(5, 5);
    await page.clock.runFor(9000);
    await expect(notice).toBeHidden();
  });
});

test.describe('a zone nobody knows', () => {
  test('is not counted among everyone, and the sentence says so', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON, NOWHERE] });
    await expect(page.getByText('no horário de São Paulo. Sem contar Olympus.')).toBeVisible();
  });

  test('at home leaves the hours in UTC, by name, and the box still converts', async ({ page }) => {
    await openApp(page, { cities: [NOWHERE, LISBON, LONDON] });
    await expect(page.getByText('no horário de UTC. Sem contar Olympus.')).toBeVisible();
    await expect(handle(page)).toHaveAttribute('aria-label', 'Hora para comparar, em UTC');
    await ask(page, '15h em Lisboa');
    await expect(clockOf(page, 'Lisboa')).toHaveText('15:00');
  });

  test('is not replaced by a city that is already there', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON, NOWHERE] });
    await page.getByRole('button', { name: 'Olympus: detalhes' }).click();
    await page.getByLabel('Escolher a cidade de novo').fill('lisboa');
    await page.getByRole('dialog').getByRole('button', { name: 'Lisboa' }).click();
    await expect(page.getByRole('dialog')).toContainText('Lisboa já está no seu quadro.');
  });
});

test.describe('a clock change', () => {
  test('is counted on the home calendar', async ({ page }) => {
    // New York changes at 07:00Z on 14 March 2027, which is already the 14th in Tokyo.
    const newYork = line('new-york', 'America/New_York', 'New York');
    await openApp(page, { cities: [TOKYO, newYork], now: '2027-03-13T13:00:00Z' });
    await expect(row(page, 'Nova York')).toContainText('o relógio muda amanhã');
  });

  test('does not take the hour away from the days around it', async ({ page }) => {
    await openApp(page, { cities: [LONDON, LISBON], now: '2027-03-27T01:30:00Z' });
    const next = page.getByRole('button', { name: 'Próximo dia' });
    await next.click();
    await expect(clockOf(page, 'Londres')).toHaveText('02:30');
    await expect(page.getByText('o relógio de Londres pula a 01:30')).toBeVisible();
    await next.click();
    await expect(clockOf(page, 'Londres')).toHaveText('01:30');
  });

  test('at midnight does not skip the date that was asked for', async ({ page }) => {
    const nuuk = line('nuuk', 'America/Nuuk', 'Nuuk');
    // 23:30 on the 26th there. On the 27th the clock goes from 23:00 to midnight.
    await openApp(page, { cities: [nuuk, LISBON], now: '2027-03-27T01:30:00Z' });
    await page.getByRole('button', { name: 'Próximo dia' }).click();
    await expect(page.getByText(/^sáb, 27 de mar$/)).toBeVisible();
    await expect(page.getByText('o relógio de Nuuk pula as 23:30')).toBeVisible();
  });
});

test.describe('dates', () => {
  test('in another year say which one', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await box(page).fill('29/12 15h');
    await expect(page.getByRole('option')).toContainText('29 de dez de 2027');
    await box(page).press('Enter');
    const date = page.locator('fieldset [aria-live]');
    await expect(date).toHaveText('qua, 29 de dez de 2027');
    // Whole, and not cut with an ellipsis.
    expect(await date.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    await page.getByRole('button', { name: 'Compartilhar' }).click();
    await expect(page.getByText('São Paulo: 15:00 (qua, 29 de dez de 2027)')).toBeVisible();
  });

  test('two days away are named, not called tomorrow', async ({ page }) => {
    const pago = line('pago-pago', 'Pacific/Pago_Pago', 'Pago Pago');
    const kiritimati = line('kiritimati', 'Pacific/Kiritimati', 'Kiritimati');
    await openApp(page, { cities: [pago, kiritimati], now: '2026-12-31T10:30:00Z' });
    await expect(row(page, 'Kiritimati').locator('.board-label')).toContainText('1 de jan');
  });

  test('keep their last letter when midnight is near the end of the day', async ({ page }) => {
    const madrid = line('madrid', 'Europe/Madrid', 'Madrid');
    await openApp(page, { cities: [LISBON, madrid] });
    const track = row(page, 'Madri').locator('.board-track');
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
    const field = page.getByLabel('Escolher uma data');
    await page.getByRole('button', { name: 'Dia anterior' }).focus();
    await expect(field).toHaveCSS('opacity', '0');
    await page.keyboard.press('Tab');
    await expect(field).toHaveCSS('opacity', '1');
    for (let i = 0; i < 4; i += 1) await page.keyboard.press('Tab');
    await expect(field).toHaveCSS('opacity', '0');
  });
});

test.describe('the screen', () => {
  test('survives a part that did not load', async ({ page }) => {
    // The other tests must not see an error on the console: this one causes it.
    let isDown = true;
    await page.route(/panels-.*\.js$/, (route) =>
      isDown
        ? route.fulfill({ body: 'throw 0', contentType: 'text/javascript' })
        : route.continue(),
    );
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await page.getByRole('button', { name: 'Ajustes' }).click();
    await expect(page.getByText('Não deu para abrir.')).toBeVisible();
    await expect(clockOf(page, 'Lisboa')).toHaveText('13:20');
    isDown = false;
    await page.reload();
    await page.getByRole('button', { name: 'Ajustes' }).click();
    await expect(page.getByRole('dialog', { name: 'Ajustes' })).toBeVisible();
  });

  for (const width of [360, 768, 1100]) {
    test(`does not move the board when an hour is chosen, at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      const newYork = line('new-york', 'America/New_York', 'New York');
      const sydney = line('sydney', 'Australia/Sydney', 'Sydney');
      await openApp(page, { cities: [SAO_PAULO, LISBON, TOKYO, newYork, sydney, MUMBAI] });
      const top = async () => (await page.locator('.board').boundingBox())?.y;
      const before = await top();
      await handle(page).focus();
      for (let i = 0; i < 6; i += 1) {
        await page.keyboard.press('PageUp');
        expect(await top()).toBe(before);
      }
    });
  }

  test('keeps answering when there is one city and an hour is chosen', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO] });
    await handle(page).press('PageUp');
    await expect(page.getByText('Digite uma cidade para comparar as horas.')).toBeVisible();
  });

  test('keeps the name of an unknown zone in sight beside its message', async ({ page }) => {
    await page.setViewportSize({ width: 740, height: 700 });
    await openApp(page, { cities: [SAO_PAULO, LISBON, NOWHERE] });
    await page.locator('.board-scroll').evaluate((node) => {
      node.scrollLeft = node.scrollWidth;
    });
    const name = page.getByRole('button', { name: 'Olympus: detalhes' });
    // A click would scroll the message out of the way first.
    const isOnTop = await name.evaluate((node) => {
      const { left, top } = node.getBoundingClientRect();
      return node.contains(document.elementFromPoint(left + 5, top + 8));
    });
    expect(isOnTop).toBe(true);
  });

  test('shows the working hours whole at 320 px, with AM and PM', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const preferences = JSON.stringify({ version: 1, clock: 'h12' });
    await openApp(page, {
      cities: [SAO_PAULO, LISBON],
      storage: { 'timebuddy.preferences': preferences },
    });
    await page.getByRole('button', { name: 'Ajustes' }).click();
    const select = page.getByRole('dialog').getByLabel('Das');
    // The text needs 68 px, and the arrow and the edges take 54.
    expect((await select.boundingBox())?.width).toBeGreaterThan(130);
    await expectNoSidewaysScroll(page);
  });

  test('keeps its marks in forced colours', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    const paint = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((node) => getComputedStyle(node).backgroundColor);
    const canvas = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    for (const mark of ['work', 'off'].map((band) => `.board-hour .board-dot-${band}`)) {
      expect(await paint(mark)).not.toBe(canvas);
    }
    expect(await paint('.board-shared')).not.toBe(canvas);
    expect(await paint('.board-hand-now')).not.toBe(canvas);
  });
});

test.describe('the keyboard', () => {
  const focused = (page: Page) => page.evaluate(() => document.activeElement?.id);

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
});

test('selecting a nickname with the mouse does not close the panel', async ({ page }) => {
  test.skip(test.info().project.name === 'phone', 'there is no mouse to drag');
  await openApp(page, { cities: [SAO_PAULO, LISBON] });
  await page.getByRole('button', { name: 'Lisboa: detalhes' }).click();
  const field = page.getByLabel('Apelido da linha');
  await field.fill('Ana Maria');
  const area = await field.boundingBox();
  if (!area) throw new Error('no field');
  await page.mouse.move(area.x + 90, area.y + 20);
  await page.mouse.down();
  await page.mouse.move(area.x - 120, area.y + 20, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('asking for the present leaves the chosen hour', async ({ page }) => {
  await openApp(page, { cities: [SAO_PAULO, LISBON] });
  await ask(page, '18h');
  await expect(clockOf(page, 'Lisboa')).toHaveText('21:00');
  await ask(page, 'que horas são em Lisboa agora?');
  await expect(clockOf(page, 'Lisboa')).toHaveText('13:20');
});

test('shows the link when the browser does not let it be copied', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('no'));
  });
  await openApp(page, { cities: [SAO_PAULO, LISBON] });
  await page.getByRole('button', { name: 'Compartilhar' }).click();
  await page.getByRole('button', { name: 'Copiar link' }).click();
  await expect(page.getByText('O navegador não deixou copiar.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Link' })).toHaveValue(/#c=sao-paulo\.lisbon$/);
});
