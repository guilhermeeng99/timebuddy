import { expect, it } from 'vitest';
import { browserOffset, doubtfulZones } from './browser';
import { createClock } from './clock';
import longTable from './fixtures/zone-table-2010.json';
import { zones } from './zone-table';
import { createZones, DAY } from './zones';

const now = Date.UTC(2026, 11, 30, 12);

it('reads the browser, and nothing for a zone it lacks', () => {
  expect(browserOffset('Asia/Kathmandu', now)).toBe(345);
  expect(browserOffset('Mars/Olympus', now)).toBeNull();
});

it('marks a city the browser disagrees with, once the table is old', () => {
  // The same table, with São Paulo broken on purpose and last checked long ago.
  const broken = createZones({
    ...longTable,
    checked: '2026-10-01',
    zones: longTable.zones.map((row) =>
      row.split('|')[0]?.split(' ').includes('America/Sao_Paulo')
        ? row.replace('-180', '-240')
        : row,
    ),
  });
  const board = ['America/Sao_Paulo', 'Asia/Tokyo', 'Mars/Olympus'];
  const read = (zoneId: string) => (zoneId === 'Asia/Tokyo' ? 540 : -180);
  expect([...doubtfulZones(broken, board, now, read)]).toEqual(['America/Sao_Paulo']);
});

it('trusts a recent table over the browser', () => {
  const checked = Date.parse(zones.checked);
  expect(doubtfulZones(zones, ['Asia/Tokyo'], checked + DAY, () => 0).size).toBe(0);
  expect(doubtfulZones(zones, ['Asia/Tokyo'], checked + 31 * DAY, () => 0).size).toBe(1);
});

it('cuts the clock to the minute, or to the second when asked', () => {
  const clock = createClock(() => now + 42_300);
  expect(clock.now()).toBe(now);
  clock.setSeconds(true);
  expect(clock.now()).toBe(now + 42_000);
});
