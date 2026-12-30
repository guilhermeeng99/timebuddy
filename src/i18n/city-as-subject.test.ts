import { describe, expect, it } from 'vitest';
import { cities } from '../cities/catalog';
import { en } from './en';
import { ptBR } from './pt-BR';

/** Every sentence of a language that says something about one city. */
const sentencesOf = ({ notice }: typeof en) => [
  notice.added,
  notice.removed,
  notice.problem['already-there'],
  (city: string) => notice.noRoom([city]),
];

describe('a sentence whose subject is a city', () => {
  it('has its verb in the plural for the names that are, and for no other', () => {
    const names = cities.map(({ name, pt }) => pt ?? name);
    const isPluralIn = (said: string) => /\b(entraram|saíram|estão|couberam)\b/.test(said);
    // "Buenos Aires entrou": an s at the end does not make a city plural.
    const plural = [
      'Açores',
      'Bermudas',
      'Galápagos',
      'Ilhas Chatham',
      'Ilhas Cocos',
      'Ilhas Faroé',
      'Ilhas Gambier',
      'Ilhas Marquesas',
    ];
    for (const sentence of sentencesOf(ptBR)) {
      const found = names.filter((name) => isPluralIn(sentence(name)));
      expect(found.toSorted((a, b) => a.localeCompare(b, 'pt'))).toEqual(plural);
    }
    expect(ptBR.notice.added('Açores')).toBe('Açores entraram no quadro.');
    expect(ptBR.notice.removed('Lisboa')).toBe('Lisboa saiu do quadro.');
  });

  it('has no verb that could disagree in English', () => {
    const verb = /^(is|are|was|were|has|have|does|do)\b/;
    for (const { name } of cities) {
      for (const sentence of sentencesOf(en)) {
        const [, after = ''] = sentence(name).split(`${name} `);
        expect(after).not.toMatch(verb);
      }
    }
  });
});
