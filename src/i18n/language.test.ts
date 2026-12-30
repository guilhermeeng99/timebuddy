import { describe, expect, it } from 'vitest';
import { pickLanguage } from './language';

describe('pickLanguage', () => {
  it.each([
    [['pt-BR', 'en-US'], 'pt-BR'],
    [['en-US', 'pt-BR'], 'en'],
    [['pt-PT'], 'pt-BR'],
    [['PT'], 'pt-BR'],
    [['fr-FR', 'pt-PT', 'en'], 'pt-BR'],
    [['fr-FR', 'de'], 'en'],
    [[], 'en'],
  ] as const)('%j becomes %s', (preferred, expected) => {
    expect(pickLanguage(preferred)).toBe(expected);
  });
});
