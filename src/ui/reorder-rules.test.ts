import { describe, expect, it } from 'vitest';
import { landing, resist, stepAside } from './reorder-rules';

/** Three lines of 60 px, and a taller one with a warning in it. */
const lines = [
  { top: 0, height: 60 },
  { top: 60, height: 60 },
  { top: 120, height: 100 },
  { top: 220, height: 60 },
];

describe('landing', () => {
  it('stays until the middle of a neighbour is passed', () => {
    expect(landing(lines, 0, 0)).toBe(0);
    expect(landing(lines, 0, 30)).toBe(0);
    expect(landing(lines, 0, 31)).toBe(1);
  });

  it('goes up as well as down, over as many lines as it was dragged', () => {
    expect(landing(lines, 3, -51)).toBe(2);
    expect(landing(lines, 3, -400)).toBe(0);
    expect(landing(lines, 0, 400)).toBe(3);
  });

  it('measures a taller line by its own middle', () => {
    expect(landing(lines, 1, 50)).toBe(1);
    expect(landing(lines, 1, 51)).toBe(2);
  });
});

describe('stepAside', () => {
  const shifts = (from: number, to: number) => lines.map((_, i) => stepAside(lines, from, to, i));

  it('moves only the lines between the two places, by the height that was lifted', () => {
    expect(shifts(0, 2)).toEqual([0, -60, -60, 0]);
    expect(shifts(2, 0)).toEqual([100, 100, 0, 0]);
    expect(shifts(1, 1)).toEqual([0, 0, 0, 0]);
  });
});

describe('resist', () => {
  it('follows the pointer inside the board', () => {
    expect(resist(lines, 1, 40)).toBe(40);
    expect(resist(lines, 1, -60)).toBe(-60);
  });

  it('holds back past the ends, and never goes far', () => {
    const past = resist(lines, 1, -100);
    expect(past).toBeLessThan(-60);
    expect(past).toBeGreaterThan(-88);
    expect(resist(lines, 0, 5000)).toBeLessThan(220 + 13);
  });
});
