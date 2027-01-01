import type { Page } from '@playwright/test';
import { IN_SAO_PAULO, openAtNow } from './landing';
import { expect, test } from './open-page';

/** What is drawn on the landing page, measured: what touches, what fits and what lines up. */

/** From the smallest phone to a wide screen. The page changes its columns in between. */
const WIDTHS = [320, 390, 600, 768, 1024, 1440, 1900];

/** Opens the page in each width, and tells what is found there. */
async function atEach<Found>(page: Page, widths: number[], look: () => Promise<Found>) {
  const found: [width: number, found: Found][] = [];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    found.push([width, await look()]);
  }
  return found;
}

const setFontSize = async (page: Page, standard: number) => {
  const session = await page.context().newCDPSession(page);
  await session.send('Page.setFontSizes', { fontSizes: { standard } });
};

test.describe('the drawings of the landing page', () => {
  test.use(IN_SAO_PAULO);

  test.beforeEach(({ page }) => openAtNow(page));

  test('has nothing drawn behind the words', async ({ page }) => {
    const drawings = page.locator('.tile svg:not(.icon, .dial svg)');
    expect(await drawings.evaluateAll((all) => all.map((svg) => svg.outerHTML))).toEqual([]);
  });

  test('draw a better hour taller, wherever they draw one as a bar', async ({ page }) => {
    for (const drawing of ['.legend', '.crowd', '.skyline']) {
      const heights = await page.locator(drawing).evaluate((box) =>
        ['night', 'off', 'edge', 'work'].map((band) => {
          const level = box.querySelector(`.level[data-band='${band}']`);
          return level ? Number.parseFloat(getComputedStyle(level, '::before').height) : 0;
        }),
      );
      expect(heights, drawing).toEqual([...heights].sort((a, b) => a - b));
      expect(new Set(heights).size, drawing).toBe(4);
      expect(heights[0], drawing).toBeGreaterThan(0);
    }
  });

  test('keep to a column with the words, and only colour goes on to the edges', async ({
    page,
  }) => {
    const sides = await atEach(page, [320, 390, 768, 1024, 1180, 1280, 1440, 1710, 2560], () =>
      page.evaluate(() => {
        const sidesOf = (query: string) =>
          [...document.querySelectorAll(query)].map((box) => {
            const { left, right } = box.getBoundingClientRect();
            return [left, document.documentElement.clientWidth - right] as const;
          });
        return {
          cards: sidesOf('.bento, .size, .pair'),
          colour: sidesOf('.hero, .care, .closing'),
          words: sidesOf('h1, .pitch, .ways-title h2, .care h2, .closing h2, .foot > .brand'),
          day: sidesOf('.skyline'),
        };
      }),
    );
    for (const [width, { cards, colour, words, day }] of sides) {
      // As in a page whose column is 1120 px. It gets to that in a window of 1280.
      const side = width < 768 ? 12 : Math.max(width * 0.035, (width - 1120) / 2);
      for (const [left, right] of cards) {
        expect(left, `a card at ${width} px`).toBeGreaterThan(side - 0.5);
        expect(right, `a card at ${width} px`).toBeCloseTo(left, 1);
        if (width >= 1280) expect(left, `a card at ${width} px`).toBeCloseTo(side, 1);
      }
      for (const edges of colour) expect(edges, `a wide tile at ${width} px`).toEqual([12, 12]);
      // What is written on a wide tile begins where the cards do.
      const [[begins] = [0]] = cards;
      for (const [left] of words) {
        expect(left, `words at ${width} px`).toBeGreaterThan(begins - 0.5);
        if (width >= 768) expect(left, `words at ${width} px`).toBeCloseTo(begins, 1);
      }
      // The day at the end stands with the words, or well outside them and as far as its colour.
      for (const [left, right] of day) {
        expect(right, `the day at ${width} px`).toBeCloseTo(left, 1);
        if (width >= 1280) expect(left, `the day at ${width} px`).toBeLessThan(60);
        else if (width >= 768) expect(left, `the day at ${width} px`).toBeCloseTo(begins, 1);
      }
    }
  });

  test('say what is under a title in one line, where the cards stand side by side', async ({
    page,
  }) => {
    const lines = await atEach(page, [1124, 1180, 1280, 1440, 1900], () =>
      page.locator('.legend dd, .reasons p').evaluateAll((all) =>
        all.flatMap((words) => {
          const line = Number.parseFloat(getComputedStyle(words).lineHeight);
          const count = Math.round(words.getBoundingClientRect().height / line);
          return count > 1 ? [words.textContent] : [];
        }),
      ),
    );
    for (const [width, broken] of lines) expect(broken, `at ${width} px`).toEqual([]);
  });

  test('leave the sentence of the first screen some air over the board', async ({ page }) => {
    const gaps = await atEach(page, WIDTHS, () =>
      page.evaluate(() => {
        const board = document.querySelector('#board')?.getBoundingClientRect();
        const pitch = document.querySelector('.pitch')?.getBoundingClientRect();
        return board && pitch ? board.top - pitch.bottom : 0;
      }),
    );
    for (const [width, gap] of gaps) expect(gap, `at ${width} px`).toBeGreaterThan(24);
  });

  test('fill the row of "One screen is enough", from a small tablet on', async ({ page }) => {
    const shares = await atEach(page, [744, 768, 1024, 1440, 1900], () =>
      page.locator('.ways-title').evaluate((row) => {
        const { left, width } = row.getBoundingClientRect();
        const pieces = [...row.querySelectorAll('h2 > *')].map((piece) => {
          const words = document.createRange();
          words.selectNodeContents(piece);
          return words.getBoundingClientRect();
        });
        const [light, heavy] = pieces;
        // Two lines would begin at the same place.
        if (!light || !heavy || heavy.left < light.right) return 0;
        return (heavy.right - left) / width;
      }),
    );
    for (const [width, share] of shares) {
      expect(share, `at ${width} px`).toBeGreaterThan(0.85);
      expect(share, `at ${width} px`).toBeLessThan(1);
    }
  });

  test('tell a good hour from a poor one by its fill too, on the blue tile', async ({ page }) => {
    const fills = await page.locator('.look .level').evaluateAll((levels) =>
      ['work', 'off'].map((band) => {
        const [level] = levels;
        level?.setAttribute('data-band', band);
        return level ? getComputedStyle(level, '::before').backgroundColor : '';
      }),
    );
    expect(fills).toEqual(['rgb(255, 255, 255)', 'rgba(0, 0, 0, 0)']);
  });

  for (const letters of [16, 32]) {
    test(`keep every number of "Or let it choose" in its bar, in letters of ${letters} px`, async ({
      page,
    }) => {
      await setFontSize(page, letters);
      const room = await atEach(page, [...WIDTHS, 1100, 1280], () =>
        page.locator('.best').evaluate((box) => {
          const level = box.querySelector('.best-bars .level');
          const number = level?.querySelector('b');
          const card = box.querySelector('.best-card')?.getBoundingClientRect();
          if (!level || !number || !card) return 0;
          const digits = document.createRange();
          digits.selectNodeContents(number);
          const gaps = ['work', 'edge', 'off', 'night'].flatMap((band) => {
            level.setAttribute('data-band', band);
            const height = Number.parseFloat(getComputedStyle(level, '::before').height);
            const { top, bottom } = digits.getBoundingClientRect();
            return [top - (level.getBoundingClientRect().bottom - height), card.top - bottom];
          });
          return Math.min(...gaps);
        }),
      );
      for (const [width, gap] of room) expect(gap, `at ${width} px`).toBeGreaterThanOrEqual(3);
    });
  }

  test('keep the words of the green card apart from its time', async ({ page }) => {
    const gaps = await atEach(page, [...WIDTHS, 744, 800, 1124, 1180, 1280], () =>
      page.locator('.best').evaluate((box) => {
        const [count, time] = ['.best-count', 'time'].map((query) => {
          const words = document.createRange();
          words.selectNodeContents(box.querySelector(query) ?? box);
          return words.getBoundingClientRect();
        });
        return count && time ? time.left - count.right : 0;
      }),
    );
    for (const [width, gap] of gaps) expect(gap, `at ${width} px`).toBeGreaterThan(12);
  });

  test('have each mark of the green card under its own bar', async ({ page }) => {
    const apart = await atEach(page, [...WIDTHS, 700], () =>
      page.locator('.best').evaluate((box) => {
        const edges = (query: string) =>
          [...box.querySelectorAll(query)].flatMap((piece) => {
            const { left, right } = piece.getBoundingClientRect();
            return [left, right];
          });
        const marks = edges('.meter i');
        return Math.max(
          ...edges('.best-bars .level').map((at, i) => Math.abs(at - (marks[i] ?? 0))),
        );
      }),
    );
    for (const [width, most] of apart) expect(most, `at ${width} px`).toBeLessThan(0.5);
  });

  test("leave the ring around the person's own city whole", async ({ page }) => {
    const room = await atEach(page, WIDTHS, () =>
      page.locator('.keep').evaluate((tile) => {
        const mine = tile.querySelector('.crowd .mine');
        const next = mine?.nextElementSibling;
        const last = tile.querySelector('.crowd')?.lastElementChild;
        if (!mine || !next || !last) return [0, 0];
        const { outlineWidth, outlineOffset } = getComputedStyle(mine);
        const ring = Number.parseFloat(outlineWidth) + Number.parseFloat(outlineOffset);
        const { left, right } = mine.getBoundingClientRect();
        const start = mine.parentElement?.getBoundingClientRect().left ?? 0;
        const end =
          tile.getBoundingClientRect().right -
          Number.parseFloat(getComputedStyle(tile).paddingRight);
        return [
          next.getBoundingClientRect().left - right - ring,
          left - ring - start,
          end - last.getBoundingClientRect().right,
        ];
      }),
    );
    for (const [width, [beside = 0, before = -1, after = -1]] of room) {
      expect(beside, `at ${width} px`).toBeGreaterThan(1);
      // It begins where the title does, or a hair after it.
      expect(Math.abs(before), `at ${width} px`).toBeLessThan(1);
      expect(after, `at ${width} px`).toBeGreaterThan(-0.5);
    }
  });

  test('keep the round clock readable on a small phone', async ({ page }) => {
    const found = await atEach(page, [320, 360, 390], () =>
      page.locator('.dial').evaluate((dial) => {
        const scale = dial.querySelector('svg')?.getScreenCTM()?.a ?? 0;
        const numbers = [...dial.querySelectorAll('text')].map(
          (number) => Number.parseFloat(getComputedStyle(number).fontSize) * scale,
        );
        // Without an edge, a pale bar could not be told from the white of the tile.
        const bare = [...dial.querySelectorAll('.dial-bar:not(.is-now) path')].filter(
          (bar) => getComputedStyle(bar).stroke === 'none',
        );
        return { smallest: Math.min(...numbers), bare: bare.length };
      }),
    );
    for (const [width, { smallest, bare }] of found) {
      expect(smallest, `at ${width} px`).toBeGreaterThan(11);
      expect(bare, `at ${width} px`).toBe(0);
    }
  });
});
