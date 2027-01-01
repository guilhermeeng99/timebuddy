import type { JSHandle, Page } from '@playwright/test';
import { LISBON, SAO_PAULO, TOKYO } from './board';

/** What the tests about movement share: a board, and something that notes what moves on it. */

export const CITIES = [SAO_PAULO, LISBON, TOKYO];
export const html = (page: Page) => page.locator('html');

export interface Seen {
  effects: Set<KeyframeEffect>;
  clouds: number;
  /** Changes inside the hours that were drawn from the start. */
  redrawn: number;
}

/** Notes, from now on, what moves, how often dots fly, and whether an hour is drawn again. */
export const watch = (page: Page) =>
  page.evaluateHandle(() => {
    const seen = { effects: new Set<KeyframeEffect>(), clouds: 0, redrawn: 0 };
    const old = new Set(document.getAnimations());
    const look = () => {
      for (const animation of document.getAnimations()) {
        const { effect } = animation;
        if (old.has(animation) || !(effect instanceof KeyframeEffect)) continue;
        // For less motion the styles still pass, in a hundredth of a millisecond.
        if (Number(effect.getComputedTiming().duration) > 1) seen.effects.add(effect);
      }
      requestAnimationFrame(look);
    };
    look();
    const hours = new Set(document.querySelectorAll('.board-hour:not([aria-hidden])'));
    const everything = { subtree: true, childList: true, attributes: true, characterData: true };
    new MutationObserver((changes) => {
      for (const { target, addedNodes } of changes) {
        const hour = (target instanceof Element ? target : target.parentElement)?.closest('li');
        if (hour && hours.has(hour)) seen.redrawn += 1;
        for (const node of addedNodes) {
          if (node instanceof Element && node.matches('.burst')) seen.clouds += 1;
        }
      }
    }).observe(document.body, everything);
    return seen;
  });

/** The text of what moved, among what `selector` finds. With `property`, only what changed in that. */
export const moved = (seen: JSHandle<Seen>, selector: string, property = '') =>
  seen.evaluate(
    ({ effects }, [wanted, name]) => {
      const passing = [...effects].filter(
        (effect) => !name || effect.getKeyframes().some((frame) => name in frame),
      );
      const targets = new Set(passing.map(({ target }) => target));
      return [...targets].filter((node) => node?.matches(wanted)).map((node) => node?.textContent);
    },
    [selector, property] as const,
  );

/** The lines that travelled, by the key of their city. */
export const travelled = (seen: JSHandle<Seen>) =>
  seen.evaluate(({ effects }) => {
    const keys = [...effects].map(({ target }) => target?.getAttribute('data-line'));
    return [...new Set(keys)].filter(Boolean).sort();
  });

export async function chooseTheme(page: Page, name: 'Light' | 'Dark') {
  await page.getByRole('dialog').getByText(name, { exact: true }).click();
}
