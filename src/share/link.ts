import {
  allCities,
  type Board,
  type SavedCity,
  saveCity,
  saveZone,
  tidyBoard,
} from '../board/board';
import { cityByCode } from '../cities/catalog';
import { DAY, type Zones } from '../time/zones';

/**
 * A shared board lives in the part of the address after `#`, which never reaches a
 * server: `#c=sao-paulo.lisbon.tokyo&t=2027-03-04T15:00Z`. Nicknames stay out of it,
 * because a link travels further than the person who made it expects.
 */
export interface SharedBoard {
  board: Board;
  /** The chosen moment, or null for "now, whenever you open it". */
  utcInstant: number | null;
}

const SEPARATOR = '.';
/** Marks a city that is not in the catalog, written as `~zone~label`. */
const LOOSE = '~';
const LONGEST_NAME = 60;

function writeCity({ key, zoneId, label }: SavedCity): string {
  if (cityByCode(key)) return key;
  return `${LOOSE}${encodeURIComponent(zoneId)}${LOOSE}${encodeURIComponent(label)}`.replaceAll(
    SEPARATOR,
    '%2E',
  );
}

/** Null for a broken %-escape, from a link cut in half. */
function decode(text: string): string | null {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
}

/** Whole characters only: half an emoji cannot be written in an address again. */
const shorten = (text: string) => [...text].slice(0, LONGEST_NAME).join('');

function readCity(text: string): SavedCity | null {
  const known = cityByCode(text);
  if (known) return saveCity(known);
  const [empty, zoneId, label] = text.split(LOOSE).map(decode);
  return empty === '' && zoneId ? saveZone(shorten(zoneId), shorten(label || zoneId)) : null;
}

export function writeSharedHash({ board, utcInstant }: SharedBoard): string {
  const cities = allCities(board).map(writeCity).join(SEPARATOR);
  const moment =
    utcInstant === null ? '' : `&t=${new Date(utcInstant).toISOString().slice(0, 16)}Z`;
  return `#c=${cities}${moment}`;
}

/** Null when the address carries no board, or carries one that cannot be read. */
export function readSharedHash(hash: string, zones: Zones): SharedBoard | null {
  if (!hash.startsWith('#c=')) return null;
  const [cityPart = '', ...others] = hash.slice(3).split('&');
  const cities = cityPart
    .split(SEPARATOR)
    .map(readCity)
    .filter((city) => city !== null);
  const [home, ...rest] = cities;
  if (!home) return null;
  const time = others.find((part) => part.startsWith('t='))?.slice(2) ?? '';
  return { board: tidyBoard(home, rest), utcInstant: readMoment(decode(time) ?? '', zones) };
}

function readMoment(text: string, zones: Zones): number | null {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/.test(text)) return null;
  const utcInstant = Date.parse(text);
  // The board draws the whole day around it, in any zone, so the table must have it all.
  const hasItsDay = utcInstant >= zones.firstInstant + DAY && utcInstant < zones.endInstant - DAY;
  return hasItsDay ? utcInstant : null;
}
