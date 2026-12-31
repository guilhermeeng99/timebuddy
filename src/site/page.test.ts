import { describe, expect, it } from 'vitest';
import { fillPage } from './page';

const page = (language: string) => fillPage(`<!--head:${language}--><!--body:${language}-->`);
/** What a person reads, with every gap as one space. */
const words = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

describe('fillPage', () => {
  it('leaves any other page as it is', () => {
    const app = '<!doctype html><!-- a comment --><div id="root"></div>';
    expect(fillPage(app)).toBe(app);
  });

  it('converts the example with the zone table, in the clock of each language', () => {
    expect(words(page('en'))).toContain('12:00 PM São Paulo 3:00 PM Lisbon 8:30 PM Mumbai');
    expect(words(page('pt-BR'))).toContain('12:00 São Paulo 15:00 Lisboa 20:30 Mumbai');
  });

  it('numbers every drawing in the clock of its language', () => {
    const numbers = (html: string) =>
      [...html.matchAll(/class="(?:dot|tick|on-)[^>]*>(\d+)/g)].map(([, number]) => Number(number));
    expect(Math.max(...numbers(page('en')))).toBe(12);
    expect(page('en')).toMatch(/class="tick[^>]*>12<small>AM<\/small>/);
    expect(Math.max(...numbers(page('pt-BR')))).toBe(23);
    expect(page('pt-BR')).not.toContain('<small>');
  });

  it.each(['en', 'pt-BR'])('does not pretend to know the hour in the %s example', (language) => {
    const board = page(language).split('data-example>')[1]?.split('</section>')[0] ?? '';
    expect(board).toContain('class="dot work"');
    expect(board).not.toMatch(/<time|class="now"|marked/);
  });

  it.each(['en', 'pt-BR'])('keeps long dashes out of the %s sentences', (language) => {
    expect(words(page(language))).not.toMatch(/[—–]/);
  });
});
