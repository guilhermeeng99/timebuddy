import { describe, expect, it } from 'vitest';
import { partOfDay, skyAt } from './sky';

describe('the sky', () => {
  it.each([
    [0, 'night'],
    [5, 'night'],
    [6, 'dusk'],
    [7, 'dusk'],
    [8, 'day'],
    [17, 'day'],
    [18, 'dusk'],
    [19, 'dusk'],
    [20, 'night'],
    [23, 'night'],
  ])('at %d is %s', (hour, sky) => expect(skyAt(hour)).toBe(sky));
});

describe('the greeting', () => {
  it.each([
    [4, 'night'],
    [5, 'morning'],
    [11, 'morning'],
    [12, 'afternoon'],
    [17, 'afternoon'],
    [18, 'evening'],
    [21, 'evening'],
    [22, 'night'],
  ])('at %d is for the %s', (hour, part) => expect(partOfDay(hour)).toBe(part));
});
