import type { Page } from '@playwright/test';
import {
  ask,
  box,
  clockOf,
  FULL_BOARD,
  handle,
  LISBON,
  LONDON,
  line,
  NEW_YORK,
  NOWHERE,
  notice,
  openApp,
  SAO_PAULO,
  SYDNEY,
  TOKYO,
} from './board';
import { expect, expectNoSidewaysScroll, isLost, test } from './open-page';

test.use({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });

const names = (page: Page) => page.locator('.board-row button');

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
    await openApp(page, { cities: FULL_BOARD });
    await page.getByRole('button', { name: 'Filial 3: detalhes' }).click();
    await page.getByRole('button', { name: 'Remover do quadro' }).click();
    await ask(page, 'Dubai');
    await expect(page.getByText('Dubai entrou no quadro.')).toBeVisible();
    await ask(page, 'Lisboa');
    await expect(page.getByText('já tem 20 cidades além da sua')).toBeVisible();
    await expect(names(page)).toHaveCount(21);
  });

  test('keeps a shared board in sight when it does not all fit', async ({ page }) => {
    await openApp(page, { cities: FULL_BOARD.slice(0, 20), hash: '#c=london.lisbon.dubai' });
    await page.getByRole('button', { name: 'Adicionar ao meu quadro' }).click();
    await expect(
      page.getByText('Uma cidade entrou no seu quadro. Não couberam Lisboa e Dubai'),
    ).toBeVisible();
    await expect(page.getByText('Alguém compartilhou estas cidades')).toBeVisible();
  });

  test('keeps what was left behind at sign-in until it fits', async ({ page }) => {
    const leftovers = JSON.stringify([LISBON]);
    await openApp(page, { cities: FULL_BOARD, storage: { 'timebuddy.leftovers': leftovers } });
    await page.getByRole('button', { name: 'Adicionar ao quadro' }).click();
    await expect(page.getByText('já tem 20 cidades além da sua')).toBeVisible();
    await expect(page.getByText('Lisboa estava só neste navegador.')).toBeVisible();
  });
});

test('an "Undo" that finds no room stays while the focus is on it', async ({ page, context }) => {
  await openApp(page, { cities: FULL_BOARD });
  await page.getByRole('button', { name: 'Filial 3: detalhes' }).click();
  await page.getByRole('button', { name: 'Remover do quadro' }).click();
  const other = await context.newPage();
  await openApp(other, { cities: FULL_BOARD.filter(({ key }) => key !== 'zone-3') });
  await ask(other, 'Dubai');
  await expect(names(page)).toHaveCount(21);
  await page.getByRole('button', { name: 'Desfazer' }).press('Enter');
  await expect(notice(page)).toContainText('já tem 20 cidades além da sua');
  await page.clock.runFor(9000);
  await expect(page.getByRole('button', { name: 'Desfazer' })).toBeFocused();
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

  /** Where the board is through a whole day of choosing. One place, if nothing moves it. */
  const placesOfBoard = async (page: Page) => {
    const top = async () => (await page.locator('.board').boundingBox())?.y;
    const places = new Set([await top()]);
    await handle(page).press('Home');
    for (let hour = 0; hour < 24; hour += 1) {
      places.add(await top());
      await page.keyboard.press('PageUp');
    }
    return [...places];
  };
  const LONG_NAMES = [
    line('mexico-city', 'America/Mexico_City', 'Mexico City'),
    line('los-angeles', 'America/Los_Angeles', 'Los Angeles'),
    line('buenos-aires', 'America/Argentina/Buenos_Aires', 'Buenos Aires'),
    SYDNEY,
    TOKYO,
    LONDON,
  ];

  for (const width of [320, 360, 375, 640, 768, 1100, 1280]) {
    for (const language of ['pt-BR', 'en']) {
      test(`does not move the board under a choice, at ${width} px in ${language}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 });
        // With AM and PM the sentence is at its longest.
        const preferences = JSON.stringify({ version: 1, language, clock: 'h12' });
        await openApp(page, {
          cities: LONG_NAMES,
          storage: { 'timebuddy.preferences': preferences },
        });
        expect(await placesOfBoard(page)).toHaveLength(1);
      });
    }
  }

  for (const width of [320, 390, 768]) {
    test(`does not move the board with a zone nobody knows, at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      const cities = [
        line('mexico-city', 'America/Mexico_City', 'Mexico City'),
        line('san-francisco', 'America/Los_Angeles', 'San Francisco'),
        line('kuala-lumpur', 'Asia/Kuala_Lumpur', 'Kuala Lumpur'),
        line('johannesburg', 'Africa/Johannesburg', 'Johannesburg'),
        NOWHERE,
        line('Mars/Hellas|Hellas', 'Mars/Hellas', 'Hellas'),
      ];
      await openApp(page, { cities });
      await expect(page.locator('header')).toContainText('Sem contar Olympus e mais 1.');
      expect(await placesOfBoard(page)).toHaveLength(1);
    });
  }

  test('cuts a long nickname in the sentence, not in the panel', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    const nickname = 'Maria Aparecida e o time de Moçambique';
    const cities = [SAO_PAULO, { ...TOKYO, nickname }, { ...SYDNEY, nickname }, NEW_YORK];
    await openApp(page, { cities });
    expect(await placesOfBoard(page)).toHaveLength(1);
    await ask(page, '15h');
    await expect(page.locator('header')).toContainText('fora do expediente: Maria Aparecida…');
    await page.getByRole('button', { name: `${nickname}, Tóquio` }).click();
    await expect(page.getByLabel('Apelido da linha')).toHaveValue(nickname);
  });

  test('keeps the line of the hour behind the words about a visitor', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await ask(page, '15h em Dubai');
    const words = page.getByText('Fora do seu quadro');
    await expect(words).toBeVisible();
    await expect(words).toHaveCSS('background-color', 'rgb(241, 235, 252)');
  });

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
    const marks = ['.board-dot-work', '.board-dot-off', '.board-shared', '.board-hand-now'];
    for (const mark of marks) {
      expect(await isLost(page.locator(`.board ${mark}`), 'backgroundColor'), mark).toBe(false);
    }
  });

  test('keeps the edges of what floats in forced colours', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await ask(page, 'Dubai');
    expect(await isLost(notice(page).locator('> div'), 'borderTopColor')).toBe(false);
    await page.getByRole('button', { name: 'Compartilhar' }).click();
    expect(await isLost(page.getByRole('dialog'), 'borderTopColor')).toBe(false);
    expect(await isLost(page.getByRole('button', { name: 'Copiar link' }), 'borderTopColor')).toBe(
      false,
    );
  });
});

test.describe('a part of the screen that did not arrive', () => {
  test.use({ brokenFile: /panels-.*\.js$/ });

  test('is asked for again each time a panel opens', async ({ page }) => {
    let isDown = true;
    await page.route(/panels-.*\.js$/, (route) =>
      isDown ? route.fulfill({ status: 503 }) : route.continue(),
    );
    const leftovers = JSON.stringify([TOKYO]);
    await openApp(page, {
      cities: [SAO_PAULO, LISBON],
      storage: { 'timebuddy.leftovers': leftovers },
    });
    for (const opener of [null, 'Ajustes', 'Lisboa: detalhes']) {
      if (opener) await page.getByRole('button', { name: opener }).click();
      await expect(notice(page)).toContainText('Não deu para abrir.');
      await notice(page).getByRole('button', { name: 'Fechar' }).click();
      await expect(notice(page)).toBeEmpty();
    }
    isDown = false;
    await page.getByRole('button', { name: 'Compartilhar' }).click();
    await expect(page.getByRole('dialog', { name: 'Compartilhar' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('Tóquio estava só neste navegador.')).toBeVisible();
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
