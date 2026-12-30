import {
  allCities,
  type Board,
  type SavedCity,
  saveCity,
  saveZone,
  tidyBoard,
} from '../board/board';
import { cityByCode } from '../cities/catalog';
import type { Zones } from '../time/zones';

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

function writeCity({ key, zoneId, label }: SavedCity): string {
  if (cityByCode(key)) return key;
  return `${LOOSE}${encodeURIComponent(zoneId)}${LOOSE}${encodeURIComponent(label)}`.replaceAll(
    SEPARATOR,
    '%2E',
  );
}

function readCity(text: string): SavedCity | null {
  const known = cityByCode(text);
  if (known) return saveCity(known);
  const [empty, zoneId, label] = text.split(LOOSE).map(decodeURIComponent);
  return empty === '' && zoneId
    ? saveZone(zoneId.slice(0, 60), (label || zoneId).slice(0, 60))
    : null;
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
  try {
    const cities = cityPart
      .split(SEPARATOR)
      .map(readCity)
      .filter((city) => city !== null);
    const [home, ...rest] = cities;
    if (!home) return null;
    const time = others.find((part) => part.startsWith('t='))?.slice(2) ?? '';
    return { board: tidyBoard(home, rest), utcInstant: readMoment(time, zones) };
  } catch {
    return null; // a broken %-escape, from a link cut in half
  }
}

function readMoment(text: string, zones: Zones): number | null {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/.test(decodeURIComponent(text))) return null;
  const utcInstant = Date.parse(decodeURIComponent(text));
  const inTable = utcInstant >= zones.firstInstant && utcInstant < zones.endInstant;
  return inTable ? utcInstant : null;
}
