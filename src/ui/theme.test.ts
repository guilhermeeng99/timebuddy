import { describe, expect, it } from 'vitest';
import css from './tokens.css?raw';

/**
 * WCAG 2.2 AA: 4.5 for text, 3 for a mark that carries meaning without text. A
 * filled shape with text on it (band-edge, shared-hour) is measured by the text.
 */
const TEXT = 4.5;
const SHAPE = 3;

const PAIRS: readonly [token: string, on: string, minimum: number][] = [
  ['ink', 'canvas', TEXT],
  ['ink', 'surface', TEXT],
  ['ink', 'soft', TEXT],
  ['ink-soft', 'canvas', TEXT],
  ['ink-soft', 'surface', TEXT],
  // The second line of the answer that Enter takes.
  ['ink-soft', 'soft', TEXT],
  // The mark of the person's own city.
  ['on-brand', 'brand', TEXT],
  ['on-brand', 'white', SHAPE],
  // The notice at the foot of the screen, the knob of a chosen hour and its beads.
  ['canvas', 'ink', TEXT],
  ['action', 'canvas', TEXT],
  ['action', 'surface', TEXT],
  ['on-action', 'action', TEXT],
  // The greeting and the clock, and the buttons that turn the two around.
  ['on-sky-day', 'sky-day', TEXT],
  ['on-sky-dusk', 'sky-dusk', TEXT],
  ['on-sky-night', 'sky-night', TEXT],
  ['on-shared-hour', 'shared-hour', TEXT],
  ['on-now', 'now', TEXT],
  // Each hour has its number.
  ['on-band-work', 'band-work', TEXT],
  ['on-band-edge', 'band-edge', TEXT],
  ['on-band-edge', 'band-edge-gap', TEXT],
  ['on-band-off', 'band-off', TEXT],
  ['on-band-night', 'band-night', TEXT],
  ['control', 'canvas', SHAPE],
  ['control', 'surface', SHAPE],
  ['now', 'canvas', SHAPE],
  ['now', 'surface', SHAPE],
  // On a phone the hours have no number, and it is this line that tells them from the card.
  ['band-outline', 'surface', SHAPE],
  ['band-night-line', 'surface', SHAPE],
  // The line in the air over the first place. Its outline is what tells it from the others.
  ['ink', 'lead', TEXT],
  ['ink-soft', 'lead', TEXT],
  ['action', 'lead', SHAPE],
  ['control', 'lead', SHAPE],
  ['now', 'lead', SHAPE],
  ['band-outline', 'lead', SHAPE],
  ['band-night-line', 'lead', SHAPE],
  // The legend stands on the page itself.
  ['band-outline', 'canvas', SHAPE],
  ['band-night-line', 'canvas', SHAPE],
];

/**
 * Strict on purpose. A block that is not found, or a colour written another way,
 * would otherwise fall back to the light value and pass as a good dark one.
 */
function tokensIn(selector: string): Map<string, string> {
  const block = css.split(`${selector} {`)[1]?.split('\n}')[0];
  if (!block) throw new Error(`tokens.css has no ${selector} block`);
  return new Map(
    [...block.matchAll(/--([\w-]+): ([^;]+);/g)].map(([, name = '', value = '']) => {
      if (!/^#[\da-f]{6}$/.test(value)) throw new Error(`--${name} is not a six-digit hex`);
      return [name, value];
    }),
  );
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5]
    .map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const light = tokensIn(':root');
const dark = new Map([...light, ...tokensIn("[data-theme='dark']")]);

describe.each([
  ['light', light],
  ['dark', dark],
])('%s theme', (_name, tokens) => {
  it.each(PAIRS)('%s on %s reaches %d:1', (token, on, minimum) => {
    const [front, back] = [tokens.get(token), tokens.get(on)];
    if (!front || !back) throw new Error(`tokens.css has no --${front ? on : token}`);
    expect(contrast(front, back)).toBeGreaterThanOrEqual(minimum);
  });
});
