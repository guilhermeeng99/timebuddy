import { describe, expect, it } from 'vitest';
import { allCities, firstBoard, saveZone } from '../board/board';
import { cities } from '../cities/catalog';
import { dayOf } from '../time/hours';
import { zones } from '../time/zone-table';
import { DAY } from '../time/zones';
import { googleCalendarUrl, icsFile } from './calendar';
import { readSharedHash, writeSharedHash } from './link';

const utcInstant = Date.UTC(2027, 2, 4, 15, 30);
const olympus = saveZone('Mars/Olympus.1', 'Olympus Mons, lado ~ B');
const board = { ...firstBoard('America/Sao_Paulo'), cities: [{ ...olympus, nickname: 'Rover' }] };

describe('a shared link', () => {
  it('opens as the same cities and the same moment, without nicknames', () => {
    const hash = writeSharedHash({ board, utcInstant });
    expect(hash).toContain('#c=sao-paulo.');
    expect(hash).toContain('&t=2027-03-04T15:30Z');
    expect(hash).not.toContain('Rover');
    const back = readSharedHash(hash, zones);
    expect(back?.utcInstant).toBe(utcInstant);
    expect(back && allCities(back.board).map(({ zoneId }) => zoneId)).toEqual([
      'America/Sao_Paulo',
      'Mars/Olympus.1',
    ]);
  });

  it('may carry no moment', () => {
    const hash = writeSharedHash({ board, utcInstant: null });
    expect(readSharedHash(hash, zones)?.utcInstant).toBeNull();
  });

  it.each(['', '#', '#/settings', '#c=', '#c=nowhere', '#c=~%E0%A4%A'])('ignores "%s"', (hash) => {
    expect(readSharedHash(hash, zones)).toBeNull();
  });

  it('skips a city it does not know and a moment outside the table', () => {
    const shared = readSharedHash('#c=nowhere.lisbon.lisbon.tokyo&t=2200-01-01T00:00Z', zones);
    expect(shared && allCities(shared.board).map(({ key }) => key)).toEqual(['lisbon', 'tokyo']);
    expect(shared?.utcInstant).toBeNull();
  });

  it('skips a moment whose whole day is not in the table', () => {
    const momentIn = (text: string) => readSharedHash(`#c=lisbon&t=${text}`, zones)?.utcInstant;
    const last = new Date(zones.endInstant - 1).toISOString().slice(0, 10);
    const first = new Date(zones.firstInstant).toISOString().slice(0, 10);
    expect(momentIn(`${last}T12:00Z`)).toBeNull();
    expect(momentIn(`${first}T12:00Z`)).toBeNull();
    // Every zone can draw the day of what is left, at both ends.
    for (const utcInstant of [zones.firstInstant + DAY, zones.endInstant - DAY - 60_000]) {
      expect(momentIn(`${new Date(utcInstant).toISOString().slice(0, 16)}Z`)).toBe(utcInstant);
      for (const { zoneId } of cities) {
        const day = dayOf(zones, zoneId, zones.localAt(zoneId, utcInstant));
        expect(day.until).toBeGreaterThan(utcInstant);
      }
    }
  });

  it('loses only the part that arrived broken', () => {
    const cut = readSharedHash('#c=lisbon.tokyo.~Mars%2~x&t=2027-03-04T15%3', zones);
    expect(cut && allCities(cut.board).map(({ key }) => key)).toEqual(['lisbon', 'tokyo']);
    expect(cut?.utcInstant).toBeNull();
  });

  it('can be shared again after a long name with an emoji', () => {
    const name = `${'a'.repeat(59)}${encodeURIComponent('🌎')}and more`;
    const shared = readSharedHash(`#c=lisbon.~UTC~${name}`, zones);
    if (!shared) throw new Error('nothing was read');
    expect(shared.board.cities[0]?.label).toBe(`${'a'.repeat(59)}🌎`);
    expect(readSharedHash(writeSharedHash(shared), zones)).toEqual(shared);
  });
});

describe('calendars', () => {
  const event = {
    title: 'Call; Ana, Ken',
    details: `São Paulo: 12:30\nLisboa: 15:30\n${'ã'.repeat(60)}`,
    utcInstant,
    minutes: 45,
  };

  it('get the moment in UTC', () => {
    const url = new URL(googleCalendarUrl(event));
    expect(url.searchParams.get('dates')).toBe('20270304T153000Z/20270304T161500Z');
    expect(url.searchParams.get('text')).toBe(event.title);
  });

  it('get a file with escaped text and short lines', () => {
    const file = icsFile(event, Date.UTC(2026, 11, 30));
    expect(file).toContain('DTSTART:20270304T153000Z\r\nDTEND:20270304T161500Z\r\n');
    expect(file).toContain('SUMMARY:Call\\; Ana\\, Ken\r\n');
    const lines = file.split('\r\n').map((line) => new TextEncoder().encode(line).length);
    expect(Math.max(...lines)).toBeLessThanOrEqual(75);
    expect(file.replaceAll('\r\n ', '')).toContain('12:30\\nLisboa: 15:30\\n');
  });
});
