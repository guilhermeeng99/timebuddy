import { describe, expect, it } from 'vitest';
import { fillPage } from './page';

const page = fillPage('<!--head--><!--body-->');
/** What a person reads, with every gap as one space. */
const words = page.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

describe('fillPage', () => {
  it('leaves any other page as it is', () => {
    const app = '<!doctype html><!-- a comment --><div id="root"></div>';
    expect(fillPage(app)).toBe(app);
  });

  it('converts the example with the zone table', () => {
    expect(words).toContain('12:00 PM São Paulo 3:00 PM Lisbon 8:30 PM Mumbai');
  });

  it('numbers every drawing in the clock of the page', () => {
    const numbers = [...page.matchAll(/class="(?:dot|tick|on-)[^>]*>(\d+)/g)];
    expect(Math.max(...numbers.map(([, number]) => Number(number)))).toBe(12);
    expect(page).toMatch(/class="tick[^>]*>12<small>AM<\/small>/);
  });

  it('does not pretend to know the hour in the example', () => {
    const board = page.split('data-example>')[1]?.split('</section>')[0] ?? '';
    expect(board).toContain('class="dot work"');
    expect(board).not.toMatch(/<time|class="now"|marked/);
  });

  it('leaves to the script what only it can answer, and all that hides', () => {
    expect(page).not.toMatch(/type="range"|waiting|arrived|opening/);
  });

  it('keeps long dashes out of the sentences', () => {
    expect(words).not.toMatch(/[—–]/);
  });
});
