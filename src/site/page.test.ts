import { describe, expect, it } from 'vitest';
import { fillPage } from './page';

const page = fillPage('<!--head--><!--body-->');
/** What a person reads, with every gap as one space. */
const words = page.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

/** The kinds of hour of the bars in one drawing. */
function bandsIn(drawing: string, end = '</section>'): (string | undefined)[] {
  const html = page.split(drawing)[1]?.split(end)[0] ?? '';
  return [...html.matchAll(/class="level[^>]*data-band="(\w+)"/g)].map(([, band]) => band);
}

describe('fillPage', () => {
  it('leaves any other page as it is', () => {
    const app = '<!doctype html><!-- a comment --><div id="root"></div>';
    expect(fillPage(app)).toBe(app);
  });

  it('converts the example with the zone table', () => {
    expect(words).toContain('12:00 PM São Paulo 3:00 PM Lisbon 8:30 PM Mumbai');
  });

  it('numbers every drawing in the clock of the page', () => {
    const numbers = [...page.matchAll(/class="(?:bar|bead|tick)[^>]*>(\d+)|<text[^>]*>(\d+)/g)].map(
      ([, hour, round]) => Number(hour ?? round),
    );
    expect(numbers.length).toBeGreaterThan(200);
    expect(Math.max(...numbers)).toBe(12);
    expect(page).toMatch(/class="tick[^>]*>12<small>AM<\/small>/);
  });

  it('does not pretend to know the hour in the example', () => {
    const board = page.split('data-example>')[1]?.split('</section>')[0] ?? '';
    expect(board).toContain('class="bar work');
    expect(board).not.toMatch(/<time|class="(?:line|knob|bead)/);
    // Nor does the round clock, where the bar of now is apricot.
    expect(page).not.toContain('is-now');
  });

  it('has the round clock at the hour of the example, and not at no hour at all', () => {
    const middle = page.split('class="dial-middle"')[1]?.split('</div>')[0] ?? '';
    expect(middle).toContain('<time>3 <small>PM</small></time>');
    expect(middle).toContain('data-band="work">At work<');
  });

  it('leaves to the script what only it can answer, and all that hides', () => {
    expect(page).not.toMatch(/type="range"|waiting|arrived|opening/);
  });

  it('has a bar for each city that fits, and no two alike side by side', () => {
    const bands = bandsIn('class="crowd"');
    expect(bands).toHaveLength(21);
    expect(bands.filter((band, i) => band === bands[i - 1])).toEqual([]);
    expect(page.match(/class="level mine"/g)).toHaveLength(1);
  });

  it('ends with a whole day, which is tallest at work and lowest at night', () => {
    const bands = bandsIn('class="skyline"');
    expect(bands).toHaveLength(24);
    expect([0, 7, 8, 9, 16, 17, 18, 23].map((hour) => bands[hour])).toEqual([
      ...['night', 'off', 'edge', 'work', 'work', 'edge', 'off', 'night'],
    ]);
  });

  it('has the four cities of "Or let it choose" at the best hour, each at its own', () => {
    expect(bandsIn('class="best-bars"', '</div>')).toEqual(['edge', 'work', 'work', 'work']);
    const bars = page.split('class="best-bars"')[1]?.split('</div>')[0] ?? '';
    expect([...bars.matchAll(/<b>(\d+)</g)].map(([, hour]) => hour)).toEqual(['8', '11', '2', '4']);
  });

  it('lets the titles and the drawings speak', () => {
    const seen = page.replace(/<(p|span) class="sr-only">.*?<\/\1>/g, '');
    const lines = [...seen.matchAll(/<(p|dd|li)(?: [^>]*)?>([^<]+)<\/\1>/g)].map(
      ([, , line]) => line,
    );
    expect(lines).toContain('Your cities on one screen, hour by hour.');
    expect(lines.filter((line = '') => line.split(' ').length > 13)).toEqual([]);
    // From the second title on, which is all of the page but the live board.
    const below = seen.split('class="ways"')[1]?.replace(/<(h2|h3|dt)>.*?<\/\1>/g, '') ?? '';
    const running = [...below.matchAll(/<(p|dd|li|span)(?: [^>]*)?>([^<]+)</g)];
    const count = running.flatMap(([, , line = '']) => line.match(/[a-z]{2,}/gi) ?? []).length;
    expect(count).toBeLessThan(100);
  });

  it('tells a screen reader what the drawings that are hidden from it show', () => {
    expect(words).toContain('Pick an hour Slide along the day');
    expect(words).toContain('Or let it choose One button goes to the best hour');
  });

  it('keeps long dashes out of the sentences', () => {
    expect(words).not.toMatch(/[—–]/);
  });
});
