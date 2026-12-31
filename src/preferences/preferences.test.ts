import { expect, it } from 'vitest';
import { defaultPreferences, mergePreferences, readPreferences } from './preferences';

const defaults = defaultPreferences('en-GB');

it('starts light, with the clock of the place', () => {
  expect(defaults).toMatchObject({ theme: 'light', clock: 'h24' });
  expect(defaultPreferences('en-US').clock).toBe('h12');
  // The words are in English for everyone, and the clock is still the one people read.
  expect(['pt-BR', 'de-DE'].map((locale) => defaultPreferences(locale).clock)).toEqual([
    'h24',
    'h24',
  ]);
  expect(defaultPreferences('not a locale').clock).toBe('h24');
});

it('loses only the setting that makes no sense', () => {
  const stored = { theme: 'neon', clock: 'h12', workingHours: { start: 9, end: 99 } };
  expect(readPreferences(stored, defaults)).toEqual({ ...defaults, clock: 'h12' });
  expect(readPreferences([], defaults)).toEqual(defaults);
});

it('drops the language that the first version saved', () => {
  const stored = { ...defaults, theme: 'dark', language: 'pt-BR' };
  expect(readPreferences(stored, defaults)).toEqual({ ...defaults, theme: 'dark' });
});

it('joins settings changed on two devices', () => {
  const mine = { ...defaults, theme: 'dark' as const, showSeconds: true };
  const theirs = { ...defaults, clock: 'h12' as const, showSeconds: false };
  expect(mergePreferences(defaults, mine, theirs)).toEqual({
    ...defaults,
    theme: 'dark',
    showSeconds: true,
    clock: 'h12',
  });
});
