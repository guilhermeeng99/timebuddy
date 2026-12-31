import type { Page } from '@playwright/test';
import {
  ask,
  clockOf,
  focused,
  LISBON,
  LONDON,
  line,
  MUMBAI,
  NEW_YORK,
  notice,
  openApp,
  SAO_PAULO,
  SYDNEY,
  TOKYO,
} from './board';
import { expect, test } from './open-page';

test.use({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });

const closeButton = (page: Page) => notice(page).getByRole('button', { name: 'Fechar' });

/** The edges of the notice, of its text and of its buttons, the X being the last. */
const partsOf = (page: Page) =>
  notice(page)
    .locator('> div')
    .evaluate((bar) => {
      const edges = (node: Element | null) => {
        if (!node) throw new Error('no notice');
        const { left, right, top, bottom, width, height } = node.getBoundingClientRect();
        return { left, right, top, bottom, width, height };
      };
      return {
        bar: edges(bar),
        words: edges(bar.querySelector('p')),
        buttons: [...bar.querySelectorAll('button')].map(edges),
      };
    });

test.describe('a notice', () => {
  test('goes away by itself even after one was closed by hand', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO] });
    await ask(page, 'Lisboa');
    await closeButton(page).click();
    await ask(page, 'Tóquio');
    await expect(notice(page)).toContainText('Tóquio entrou no quadro.');
    await page.mouse.move(5, 5);
    await page.clock.runFor(9000);
    await expect(notice(page)).toBeEmpty();
  });

  test('about the limit goes away when the screen leaves that hour', async ({ page }) => {
    await openApp(page, { cities: [SAO_PAULO, LISBON] });
    await ask(page, '15/1/2037 12h');
    await expect(notice(page)).toContainText('O quadro vai até dez anos para cada lado.');
    await page.getByRole('button', { name: 'Próximo dia' }).click();
    await expect(notice(page)).toBeEmpty();
  });

  for (const width of [320, 360, 390, 412]) {
    test(`gives a long text the whole width at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 640 });
      await openApp(page, { cities: [LONDON, LISBON], now: '2026-10-24T10:00:00Z' });
      await ask(page, '25/10 1h30');
      await expect(notice(page)).toContainText('01:30 acontece duas vezes');
      const { bar, words, buttons } = await partsOf(page);
      const [second, close] = buttons;
      if (!second || !close) throw new Error('no buttons');
      expect(words.width).toBeGreaterThan(bar.width - 35);
      // Both in one row below it: an X alone in its own would leave an empty band.
      expect(second.top).toBeGreaterThanOrEqual(words.bottom);
      expect(close.top).toBe(second.top);
      expect(bar.right - close.right).toBeLessThan(10);
    });
  }

  test('keeps to one row when its text fits beside the button', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await openApp(page, { cities: [SAO_PAULO, LISBON, TOKYO] });
    await page.getByRole('button', { name: 'Lisboa: detalhes' }).click();
    await page.getByRole('button', { name: 'Remover do quadro' }).click();
    await expect(notice(page)).toContainText('Lisboa saiu do quadro.');
    const { bar } = await partsOf(page);
    expect(bar.height).toBeLessThan(60);
    // With room to spare: the same letters are a hair wider on another system.
    const margin = await notice(page).evaluate((node) =>
      parseFloat(getComputedStyle(node).padding),
    );
    expect(360 - 2 * margin - bar.width).toBeGreaterThan(4);
  });

  test('with nothing but an X keeps it beside a long text', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const others = Array.from({ length: 20 }, (_, i) =>
      line(`z-${i}`, 'Asia/Tokyo', `Filial ${i}`),
    );
    await openApp(page, { cities: [SAO_PAULO, ...others] });
    await ask(page, 'Lisboa');
    await expect(notice(page)).toContainText('já tem 20 cidades além da sua');
    const { words, buttons } = await partsOf(page);
    expect(buttons.at(-1)?.top).toBeLessThan(words.bottom);
  });
});

test.describe('closing a notice', () => {
  const MANY = [SAO_PAULO, LISBON, LONDON, MUMBAI, TOKYO, NEW_YORK, SYDNEY];

  /** The page scrolled down, with a notice at the bottom. */
  const openScrolled = async (page: Page) => {
    await page.setViewportSize({ width: 360, height: 420 });
    await openApp(page, { cities: MANY });
    await ask(page, 'Dubai');
    await page.evaluate(() => scrollTo(0, 200));
  };
  const scrolled = (page: Page) => page.evaluate(() => scrollY);

  test('with a finger or a mouse does not scroll the page away', async ({ page }) => {
    await openScrolled(page);
    await closeButton(page).click();
    await expect(notice(page)).toBeEmpty();
    // Still on the page, for whoever goes on with Tab.
    await expect.poll(() => focused(page)).toBe('content');
    expect(await scrolled(page)).toBe(200);
  });

  for (const key of ['PageDown', 'ArrowDown', 'End']) {
    test(`with a mouse leaves ${key} to the page, and not to the hour`, async ({ page }) => {
      await openScrolled(page);
      await closeButton(page).click();
      await expect.poll(() => focused(page)).not.toBe('');
      await page.keyboard.press(key);
      await expect.poll(() => scrolled(page)).toBeGreaterThan(200);
      await expect(clockOf(page, 'São Paulo')).toHaveText('10:20');
    });
  }
});
