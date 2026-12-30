import { describe, expect, it } from 'vitest';
import { cityByCode, cityName } from '../cities/catalog';
import { siteEn } from '../i18n/site.en';
import { sitePtBR } from '../i18n/site.pt-BR';
import { zones } from '../time/zone-table';
import { HOUR } from '../time/zones';
import { COMPANY_SETS, SITE_CITIES, type SiteCityCode } from './cities';
import { boardFor, buildBoard, longestSpan, place, workSpans } from './live-board';

const codes = Object.keys(SITE_CITIES) as SiteCityCode[];
const winter = Date.UTC(2026, 11, 30, 15, 37);
const summer = Date.UTC(2026, 6, 15, 15, 37);
const visitor = (zoneId: string) => ({ code: null, zoneId });

describe('the cities of the page', () => {
  it.each(codes)('says the same as the catalog about %s', (code) => {
    const city = cityByCode(code);
    if (!city) throw new Error(`the catalog has no ${code}`);
    expect(city.zoneId).toBe(SITE_CITIES[code]);
    expect(siteEn.cities[code]).toBe(cityName(city, 'en'));
    expect(sitePtBR.cities[code]).toBe(cityName(city, 'pt-BR'));
  });

  it.each(COMPANY_SETS)('has a half-hour zone in every set', (...set) => {
    expect(set.slice(0, 3).some((code) => zones.offsetAt(SITE_CITIES[code], winter) % 60)).toBe(
      true,
    );
  });
});

describe('boardFor', () => {
  it.each([
    ['America/Sao_Paulo', ['lisbon', 'nairobi', 'mumbai']],
    ['America/New_York', ['london', 'sao-paulo', 'st-johns']],
    ['Australia/Sydney', ['tokyo', 'mumbai', 'singapore']],
    // Lisbon reads the same clock as London, so Dubai steps in.
    ['Europe/London', ['nairobi', 'mumbai', 'dubai']],
    ['Asia/Calcutta', ['lisbon', 'nairobi', 'dubai']],
  ])('gives %s company it can talk to', (zoneId, expected) => {
    const { rows } = boardFor(zones, visitor(zoneId), winter);
    expect(rows.map(({ code }) => code)).toEqual([null, ...expected]);
  });

  it.each([
    ['winter', winter],
    ['summer', summer],
  ])('finds an hour for everyone from every inhabited offset, in the %s', (_name, now) => {
    const homes = ['Pacific/Honolulu', 'America/Los_Angeles', 'America/Chicago', 'Asia/Shanghai'];
    for (const zoneId of [...homes, 'Asia/Tokyo', 'Pacific/Auckland', 'Asia/Kathmandu']) {
      const span = longestSpan(boardFor(zones, visitor(zoneId), now).meeting);
      expect(span && span.until - span.from, zoneId).toBeGreaterThanOrEqual(HOUR);
    }
  });

  it('draws the 25 hours of the day Lisbon turns its clock back', () => {
    const { day, rows } = boardFor(zones, visitor('Europe/Lisbon'), Date.UTC(2026, 9, 25, 12));
    expect((day.until - day.from) / HOUR).toBe(25);
    expect(rows[0]?.hours.filter(({ hour }) => hour === 1)).toHaveLength(2);
  });
});

describe('workSpans', () => {
  const read = (zoneId: string, home: string) => {
    const board = buildBoard(zones, [visitor(home), visitor(zoneId)], winter);
    const row = board.rows[1];
    if (!row) throw new Error('no second row');
    return workSpans(row, board.day).map((span) =>
      [span.from, span.until].map((at) => (at - board.day.from) / HOUR),
    );
  };

  it('keeps the half hour', () => {
    expect(read('Asia/Kolkata', 'America/Sao_Paulo')).toEqual([[0.5, 8.5]]);
  });

  it('cuts at midnight a working day that is split between two', () => {
    expect(read('Asia/Tokyo', 'America/Los_Angeles')).toEqual([[16, 24]]);
    expect(read('Asia/Tokyo', 'America/New_York')).toEqual([
      [0, 3],
      [19, 24],
    ]);
  });
});

it('keeps the places in the order asked', () => {
  const { rows } = buildBoard(zones, [place('mumbai'), place('lisbon')], winter);
  expect(rows.map(({ code }) => code)).toEqual(['mumbai', 'lisbon']);
});
