import { expect, it } from 'vitest';
import { defaultPreferences, mergePreferences, readPreferences } from './preferences';

const defaults = defaultPreferences('pt-BR');

it('starts light, with the clock of the place', () => {
  expect(defaults).toMatchObject({ theme: 'light', clock: 'h24', language: null });
  expect(defaultPreferences('en-US').clock).toBe('h12');
  expect(defaultPreferences('not a locale').clock).toBe('h24');
});

it('loses only the setting that makes no sense', () => {
  const stored = {
    theme: 'neon',
    clock: 'h12',
    workingHours: { start: 9, end: 99 },
    language: 'en',
  };
  expect(readPreferences(stored, defaults)).toEqual({ ...defaults, clock: 'h12', language: 'en' });
  expect(readPreferences([], defaults)).toEqual(defaults);
});

it('joins settings changed on two devices', () => {
  const mine = { ...defaults, theme: 'dark' as const, showSeconds: true };
  const theirs = {
    ...defaults,
    clock: 'h12' as const,
    showSeconds: false,
    language: 'en' as const,
  };
  expect(mergePreferences(defaults, mine, theirs)).toEqual({
    ...defaults,
    theme: 'dark',
    showSeconds: true,
    clock: 'h12',
    language: 'en',
  });
});
