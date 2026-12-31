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
  ['ink-soft', 'canvas', TEXT],
  ['ink-soft', 'surface', TEXT],
  ['on-bar', 'bar', TEXT],
  // The mark of the person's own city.
  ['on-brand', 'brand', TEXT],
  // The notice at the foot of the screen, and the handle on the ruler.
  ['canvas', 'ink', TEXT],
  ['action', 'canvas', TEXT],
  ['action', 'surface', TEXT],
  ['on-action', 'action', TEXT],
  ['on-shared-hour', 'shared-hour', TEXT],
  ['on-band-work', 'band-work', TEXT],
  ['on-band-edge', 'band-edge', TEXT],
  ['control', 'canvas', SHAPE],
  ['control', 'surface', SHAPE],
  ['now', 'canvas', SHAPE],
  ['now', 'surface', SHAPE],
  // On a phone the hours sit on the canvas, on a computer on the surface.
  ['band-off', 'canvas', SHAPE],
  ['band-off', 'surface', SHAPE],
  ['band-night', 'canvas', SHAPE],
  ['band-night', 'surface', SHAPE],
  // The line in the air over the first place. Its outline is what tells it from the others.
  ['ink-soft', 'lead', TEXT],
  ['action', 'lead', SHAPE],
  ['control', 'lead', SHAPE],
  ['now', 'lead', SHAPE],
  ['band-off', 'lead', SHAPE],
  ['band-night', 'lead', SHAPE],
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
