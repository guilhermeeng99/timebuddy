import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, expectAccessible, expectNoSidewaysScroll, test } from './open-page';

/** What the Flutter app wrote in a real browser: São Paulo, Vladivostok and London. */
const flutterStorage: Record<string, string> = JSON.parse(
  readFileSync(new URL('../../src/board/fixtures/flutter-storage.json', import.meta.url), 'utf8'),
);

const line = (key: string, zoneId: string, label: string) => ({ key, zoneId, label });
const SAO_PAULO = line('sao-paulo', 'America/Sao_Paulo', 'São Paulo');
const LISBON = line('lisbon', 'Europe/Lisbon', 'Lisbon');
const MUMBAI = line('mumbai', 'Asia/Kolkata', 'Mumbai');
const TOKYO = line('tokyo', 'Asia/Tokyo', 'Tokyo');
const NOWHERE = line('Mars/Olympus|Olympus', 'Mars/Olympus', 'Olympus');

/** A Wednesday, 10:20 in São Paulo. */
const NOW = '2026-12-30T13:20:00Z';

interface Setup {
  cities?: ReturnType<typeof line>[];
  storage?: Record<string, string>;
  now?: string;
  hash?: string;
}

async function openApp(page: Page, { cities, storage = {}, now = NOW, hash = '' }: Setup = {}) {
  const [home = SAO_PAULO, ...others] = cities ?? [];
  const board = JSON.stringify({ version: 1, home, cities: others });
  const saved = cities ? { ...storage, 'timebuddy.board': board } : storage;
  await page.clock.install({ time: new Date(now) });
  await page.addInitScript((values) => {
    // Only the first time: reloading must find what the app itself saved.
    if (sessionStorage.getItem('ready')) return;
    sessionStorage.setItem('ready', '1');
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
  }, saved);
  await page.goto(`app/${hash}`);
  await expect(page.locator('.board')).toBeVisible();
}

const row = (page: Page, name: string) =>
  page.locator('.board-row').filter({ has: page.getByRole('button', { name }) });
const clockOf = (page: Page, name: string) => row(page, name).locator('.tabular-nums').first();
const handle = (page: Page) => page.getByRole('slider');
const box = (page: Page) => page.getByRole('combobox');

async function ask(page: Page, text: string) {
  await box(page).fill(text);
  await box(page).press('Enter');
}

test.use({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });

test.describe('the first visit', () => {
  test('opens on the city of the device, ready to compare', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await expect(clockOf(page, 'São Paulo')).toHaveText('10:20');
    await page.getByRole('button', { name: 'Lisboa' }).click();
    await expect(clockOf(page, 'Lisboa')).toHaveText('13:20');
    await page.reload();
    await expect(clockOf(page, 'Lisboa')).toHaveText('13:20');
  });

  test.describe('in English', () => {
    test.use({ locale: 'en-US' });
    test('speaks English and shows AM and PM', async ({ page }) => {
      await openApp(page);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(clockOf(page, 'São Paulo')).toHaveText('10:20AM');
    });
  });
});

test.describe('the hours', () => {
  test('are right in a city half an hour off', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, MUMBAI] });
    await expect(clockOf(page, 'Mumbai')).toHaveText('18:50');
    const [home, away] = await Promise.all(
      ['São Paulo', 'Mumbai'].map((name) =>
        row(page, name).locator('.board-hour', { hasText: '12:00, expediente' }).boundingBox(),
      ),
    );
    if (!home || !away) throw new Error('an hour is missing');
    // Noon in Mumbai is 03:30 in São Paulo: eight and a half hours to the left.
    expect((home.x - away.x) / home.width).toBeCloseTo(8.5, 1);
  });

  test('skip the one the clock jumped over', async ({ page }) => {
    const london = line('london', 'Europe/London', 'London');
    await openApp(page, { cities: [london, LISBON], now: '2027-03-28T12:00:00Z' });
    await expect(row(page, 'Londres').locator('.board-hour:not([aria-hidden])')).toHaveCount(23);
    await expect(row(page, 'Londres')).toContainText('o relógio muda hoje');
  });

  test('say when everybody can talk', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await expect(page.getByText('Dá para falar com todos das 08:00 às 15:00')).toBeVisible();
    await expect(page.locator('.board-shared')).toHaveCount(1);
  });

  test('turn to the next day at midnight', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON], now: '2026-12-31T02:59:30Z' });
    await expect(page.getByText('Qua, 30 de dez')).toBeVisible();
    await page.clock.runFor(60_000);
    await expect(page.getByText('Qui, 31 de dez')).toBeVisible();
    await expect(clockOf(page, 'São Paulo')).toHaveText('00:00');
  });
});

test.describe('choosing a moment', () => {
  test('works by keyboard, across midnight and back to now', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, TOKYO] });
    await handle(page).focus();
    await page.keyboard.press('ArrowRight');
    await expect(handle(page)).toHaveAttribute('aria-valuetext', '10:30');
    await expect(clockOf(page, 'Tóquio')).toHaveText('22:30');
    await page.keyboard.press('End');
    await page.keyboard.press('ArrowRight');
    await expect(handle(page)).toHaveAttribute('aria-valuetext', '00:00');
    await expect(page.getByText('Qui, 31 de dez')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(handle(page)).toHaveAttribute('aria-valuetext', 'agora, 10:20');
  });

  test('works with a touch or a click on a small dot, which shows its hour', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, TOKYO] });
    const hour = row(page, 'São Paulo').locator('.board-hour', { hasText: '07:00, fora' });
    const isPhone = test.info().project.name === 'phone';
    await (isPhone ? hour.tap() : hour.click());
    await expect(clockOf(page, 'São Paulo')).toHaveText('07:30');
    await expect(row(page, 'São Paulo').locator('.board-dot-open')).toHaveText('07');
    await expect(page.getByText('Às 07:30 em São Paulo, está fora de hora em')).toBeVisible();
    await page.getByRole('button', { name: 'Voltar para agora' }).click();
    await expect(clockOf(page, 'São Paulo')).toHaveText('10:20');
  });

  test('works by dragging the ruler', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, TOKYO] });
    const ruler = await page.locator('.board-ruler-track').boundingBox();
    const start = await handle(page).boundingBox();
    if (!ruler || !start) throw new Error('no ruler');
    const y = ruler.y + ruler.height / 2;
    await page.mouse.move(start.x + start.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(start.x + start.width / 2 + (ruler.width / 24) * 2, y, { steps: 5 });
    await page.mouse.up();
    await expect(handle(page)).toHaveAttribute('aria-valuetext', /^12:(15|30)$/);
  });

  test('goes to another day and keeps the hour', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await page.getByRole('button', { name: 'Próximo dia' }).click();
    await expect(page.getByText('Qui, 31 de dez')).toBeVisible();
    await expect(clockOf(page, 'Lisboa')).toHaveText('13:20');
    // Lisbon is four hours ahead in the summer, and three in the winter.
    await page.getByLabel('Escolher uma data').fill('2027-07-01');
    await expect(clockOf(page, 'Lisboa')).toHaveText('14:20');
  });
});

test.describe('the box', () => {
  test('converts what was typed, and offers to keep the city', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await page.keyboard.press('/');
    await expect(box(page)).toBeFocused();
    await ask(page, 'amanhã 9h em Tóquio');
    await expect(clockOf(page, 'Tóquio')).toHaveText('09:00');
    await expect(clockOf(page, 'São Paulo')).toHaveText('21:00');
    await expect(handle(page)).toBeFocused();
    await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
    await expect(page.getByText('Tóquio entrou no quadro.')).toBeVisible();
    await page.reload();
    await expect(clockOf(page, 'Tóquio')).toHaveText('22:20');
  });

  test('adds a city with the arrows and Enter', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO] });
    await box(page).fill('san');
    await expect(page.getByRole('option').first()).toHaveAttribute('aria-selected', 'true');
    await box(page).press('ArrowDown');
    const second = page.getByRole('option').nth(1);
    await expect(second).toHaveAttribute('aria-selected', 'true');
    const name = (await second.locator('span').first().innerText()).replace('Adicionar ', '');
    await box(page).press('Enter');
    await expect(row(page, name)).toBeVisible();
  });

  test('explains what it cannot answer', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO] });
    await box(page).fill('25h em Lisboa');
    await expect(page.getByText('“25h” não existe.')).toBeVisible();
    await box(page).fill('xyzzy');
    await expect(page.getByText('Nada encontrado para “xyzzy”.')).toBeVisible();
  });

  test('says when the clock jumped over the time', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await ask(page, '28/03/2027 1h30 em Lisboa');
    await expect(clockOf(page, 'Lisboa')).toHaveText('02:30');
    await expect(page.getByText('o relógio de Lisboa pula as 01:30')).toBeVisible();
  });
});

test.describe('the line of a city', () => {
  test('can be renamed, moved, made home and removed with a way back', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON, TOKYO] });
    const names = page.locator('.board-row button');
    const act = async (city: string, action: string) => {
      await page.getByRole('button', { name: `${city}: detalhes` }).click();
      await page.getByRole('button', { name: action }).click();
    };
    await page.getByRole('button', { name: 'Tóquio: detalhes' }).click();
    await page.getByLabel('Apelido da linha').fill('Ken');
    await page.getByRole('button', { name: 'Subir' }).click();
    await page.getByRole('button', { name: 'Fechar' }).click();
    await expect(names).toHaveText(['São Paulo', 'Ken', 'Lisboa']);
    await act('Lisboa', 'Usar como minha cidade');
    await expect(names).toHaveText(['Lisboa', 'São Paulo', 'Ken']);
    await act('São Paulo', 'Remover do quadro');
    await expect(names).toHaveText(['Lisboa', 'Ken']);
    await page.getByRole('button', { name: 'Desfazer' }).click();
    await expect(names).toHaveText(['Lisboa', 'São Paulo', 'Ken']);
  });

  test('is kept and explained when nobody knows its zone', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, NOWHERE] });
    await expect(row(page, 'Olympus')).toContainText('Este fuso não está na nossa tabela');
    await page.getByRole('button', { name: 'Olympus: detalhes' }).click();
    await page.getByLabel('Escolher a cidade de novo').fill('atenas');
    await page.getByRole('button', { name: 'Atenas' }).click();
    await expect(clockOf(page, 'Atenas')).toHaveText('15:20');
  });
});

test.describe('settings', () => {
  test('change the screen at once and stay after a reload', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await page.getByRole('button', { name: 'Ajustes' }).click();
    await page.getByText('Escuro', { exact: true }).click();
    await page.getByText('3:00 PM').click();
    await page.getByText('English').click();
    await page.getByRole('dialog').getByLabel('From').selectOption('6');
    await page.keyboard.press('Escape');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(clockOf(page, 'Lisbon')).toHaveText('1:20PM');
    await expect(page.getByText('Everyone can talk from 5:00 AM to 12:00 PM')).toBeVisible();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('paint dark from the first frame', async ({ page }) => {
    const preferences = JSON.stringify({ version: 1, theme: 'dark' });
    // Without the app's code, only the page itself can have done it.
    await page.route(/\.js$/, (route) =>
      route.fulfill({ body: '', contentType: 'text/javascript' }),
    );
    await page.addInitScript((value) => {
      localStorage.setItem('timebuddy.preferences', value);
    }, preferences);
    await page.goto('app/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('start light even when the system is dark', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await openApp(page);
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(241, 235, 252)');
  });
});

test.describe('somebody who comes from the old app', () => {
  test('finds the same cities, and the old data untouched', async ({ page }) => {
    await openApp(page, { storage: flutterStorage });
    await expect(page.locator('.board-row button')).toHaveText([
      'São Paulo',
      'Vladivostok',
      'Londres',
    ]);
    const stored = await page.evaluate(() => ({ ...localStorage }));
    expect(stored).toMatchObject(flutterStorage);
  });

  test('has the old settings address opened', async ({ page }) => {
    await openApp(page, { hash: '#/settings' });
    await expect(page.getByRole('dialog', { name: 'Ajustes' })).toBeVisible();
  });
});

test.describe('sharing', () => {
  test('a link opens as a preview and never replaces the board', async ({ page }) => {
    await openApp(page, {
      cities: [SAO_PAULO, LISBON],
      hash: '#c=london.lisbon.tokyo&t=2027-07-01T09:00Z',
    });
    await expect(page.getByText('Alguém compartilhou estas cidades')).toBeVisible();
    await expect(clockOf(page, 'Londres')).toHaveText('10:00');
    await page.getByRole('button', { name: 'Adicionar ao meu quadro' }).click();
    await expect(page.locator('.board-row button')).toHaveText([
      'São Paulo',
      'Lisboa',
      'Londres',
      'Tóquio',
    ]);
    expect(new URL(page.url()).hash).toBe('');
  });

  test('gives a link, the times as text and a calendar', async ({ page, context }) => {
    test.skip(test.info().project.name === 'phone', 'the clipboard is the same');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await ask(page, '4/3/2027 12h30');
    await page.getByRole('button', { name: 'Compartilhar' }).click();
    const copied = () => page.evaluate(() => navigator.clipboard.readText());
    await page.getByRole('button', { name: 'Copiar link' }).click();
    await expect.poll(copied).toMatch(/\/app\/#c=sao-paulo\.lisbon&t=2027-03-04T15:30Z$/);
    await page.getByRole('button', { name: 'Copiar horários' }).click();
    await expect
      .poll(copied)
      .toBe('São Paulo: 12:30 (qui, 4 de mar)\nLisboa: 15:30 (qui, 4 de mar)');
    await expect(page.getByRole('link', { name: 'Google Agenda' })).toHaveAttribute(
      'href',
      /dates=20270304T153000Z%2F20270304T160000Z/,
    );
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Arquivo .ics' }).click();
    expect((await download).suggestedFilename()).toBe('timebuddy.ics');
  });
});

for (const theme of ['light', 'dark']) {
  test(`has no accessibility problem in the ${theme} theme`, async ({ page }) => {
    const preferences = JSON.stringify({ version: 1, theme, clock: 'h24' });
    await openApp(page, {
      cities: [SAO_PAULO, LISBON, MUMBAI, NOWHERE],
      storage: { 'timebuddy.preferences': preferences },
      now: '2027-03-20T13:20:00Z',
    });
    await handle(page).press('PageUp');
    await expectAccessible(page);
    await box(page).fill('15h em par');
    await expectAccessible(page);
    await box(page).fill('');
    for (const panel of ['Lisboa: detalhes', 'Compartilhar', 'Ajustes']) {
      await page.getByRole('button', { name: panel }).click();
      await page.getByRole('dialog').waitFor();
      await page.waitForTimeout(250); // the panel fades in, and half a colour fails
      await expectAccessible(page);
      await page.keyboard.press('Escape');
    }
  });
}

test('asks nothing from other sites, and fits the budget', async ({ page, baseURL }) => {
  const sizes: number[] = [];
  const outside: string[] = [];
  page.on('response', async (response) => {
    if (new URL(response.url()).origin !== new URL(baseURL ?? '').origin) {
      return outside.push(response.url());
    }
    const { responseBodySize } = await response.request().sizes();
    sizes.push(responseBodySize);
  });
  await openApp(page, { cities: [SAO_PAULO, LISBON] });
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family),
      ),
    )
    .toContain('Hanken Grotesk Variable');
  const total = sizes.reduce((sum, size) => sum + size, 0);
  test
    .info()
    .annotations.push({ type: 'first load', description: `${Math.round(total / 1024)} KB` });
  expect(total).toBeGreaterThan(100 * 1024);
  expect(total).toBeLessThanOrEqual(160 * 1024);
  expect(outside).toEqual([]);
});

test('keeps the page still at 320 px, where only the hours scroll', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openApp(page, { cities: [SAO_PAULO, LISBON, MUMBAI] });
  await expectNoSidewaysScroll(page);
  await expect(handle(page)).toBeInViewport();
});

test('moving the hour does not draw the dots again', async ({ page }) => {
  await openApp(page, { cities: [SAO_PAULO, LISBON, MUMBAI, TOKYO] });
  await handle(page).press('ArrowRight');
  const changed = await page.evaluate(async () => {
    const dots = [...document.querySelectorAll('.board-hour:not([aria-hidden])')];
    const kept = new WeakSet(dots);
    let touched = 0;
    const observer = new MutationObserver((records) => {
      for (const { target } of records) {
        const cell = target instanceof Element ? target.closest('.board-hour') : null;
        if (cell && kept.has(cell)) touched += 1;
      }
    });
    observer.observe(document.querySelector('.board') ?? document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });
    const slider = document.querySelector<HTMLElement>('[role=slider]');
    for (let i = 0; i < 12; i += 1) {
      slider?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      await new Promise(requestAnimationFrame);
    }
    observer.disconnect();
    return touched;
  });
  expect(changed).toBe(0);
});
