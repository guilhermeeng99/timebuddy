import { expect, it } from 'vitest';
import { zones } from '../time/zone-table';
import { buildBoard, place } from './live-board';
import { barsHtml } from './track';

const { day, rows } = buildBoard(
  zones,
  [place('london'), place('mumbai')],
  Date.UTC(2026, 11, 30, 15, 37),
);
const barsOf = (row: number) => {
  const html = barsHtml(rows[row]?.hours ?? [], day, 'h24');
  return [...html.matchAll(/class="bar ([^"]*)" style="([^"]*)">(\d+)/g)].map(
    ([, name, style, hour]) => ({ name, style, hour }),
  );
};

it('joins the hours of one kind, round only where they begin and end', () => {
  const names = barsOf(0).map(({ name }) => name);
  expect(names.slice(7, 11)).toEqual(['off first last', 'edge first last', 'work first', 'work']);
  expect(names.slice(16, 18)).toEqual(['work last', 'edge first last']);
});

it('cuts a half-hour zone at both ends of the day, and nothing else of it', () => {
  const bars = barsOf(1);
  expect(bars).toHaveLength(25);
  expect(bars.at(0)).toMatchObject({ name: 'night first cut', hour: '05' });
  expect(bars.at(0)?.style).toContain('--from:0;--span:0.5;');
  expect(bars.at(-1)).toMatchObject({ name: 'night last cut', hour: '05' });
  expect(bars.at(-1)?.style).toContain('--from:23.5;--span:0.5;');
  expect(bars.filter(({ name }) => name?.includes('cut'))).toHaveLength(2);
});

it('says in every bar where the ribbon it is part of begins and ends, inside the day', () => {
  const runs = (row: number) =>
    barsOf(row).map(({ style }) => style?.match(/--run-from:([\d.]+);--run-until:([\d.]+)/));
  const work = runs(0).slice(9, 17);
  for (const run of work) expect(run?.slice(1)).toEqual(['9', '17']);
  expect(runs(1).at(0)?.slice(1)).toEqual(['0', '1.5']);
  expect(runs(1).at(-1)?.[2]).toBe('24');
});
