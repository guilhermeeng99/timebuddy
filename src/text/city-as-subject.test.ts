import { expect, it } from 'vitest';
import { cities } from '../cities/catalog';
import { text } from './app';
import { panelText } from './panels';

const sentences = [
  text.notice.added,
  text.notice.removed,
  text.notice.problem['already-there'],
  (city: string) => text.notice.noRoom([city]),
  (city: string) => panelText.account.leftovers([city]),
];

// "Azores is" and "Azores are" both sound wrong, and a new city could be the next one.
it('says nothing about a city with a verb that could disagree with its name', () => {
  const verb = /^(is|are|was|were|has|have|does|do)\b/;
  for (const { name } of cities) {
    for (const sentence of sentences) {
      const [, after = ''] = sentence(name).split(`${name} `);
      expect(after).not.toMatch(verb);
    }
  }
});
