import { allCities, type Board, findCity, type SavedCity, saveCity } from '../board/board';
import { searchCities } from '../cities/search';
import { addDays } from '../time/dates';
import { dayOf } from '../time/hours';
import type { CalendarDate, Resolution, Zones } from '../time/zones';
import type { Asked } from './read';

/** One line under the box. The first is what Enter does. */
export type Suggestion =
  /** Show this moment. `city` is whose clock was meant. */
  | { kind: 'moment'; city: SavedCity; moment: Resolution }
  | { kind: 'add'; city: SavedCity }
  /** Already on the board: take the person to its line. */
  | { kind: 'show'; city: SavedCity }
  | { kind: 'now' };

interface Context {
  zones: Zones;
  board: Board;
  /** The day on the screen, in the home city. */
  day: CalendarDate;
}

const MOST = 6;

/** Turns what was typed into things the person may have meant, best first. */
export function suggest(asked: Asked, context: Context): Suggestion[] {
  const { board } = context;
  if (asked.impossible) return [];
  const places: SavedCity[] = asked.place ? findPlaces(asked.place, board) : [];
  if (asked.time || asked.date) {
    const cities = asked.place ? places : [board.home];
    return cities.flatMap((city) => momentIn(city, asked, context)).slice(0, MOST);
  }
  if (asked.now && !asked.place) return [{ kind: 'now' }];
  return places
    .slice(0, MOST)
    .map((city) => ({ kind: findCity(board, city.key) ? 'show' : 'add', city }));
}

/** Nicknames on the board first: "Ana" is a person here before it is a place. */
function findPlaces(place: string, board: Board): SavedCity[] {
  const named = allCities(board).filter(({ nickname }) => nickname?.toLowerCase() === place);
  const found = searchCities(place, MOST).map((city) => {
    const saved = saveCity(city);
    return findCity(board, saved.key) ?? saved;
  });
  return [...named, ...found.filter((city) => !named.includes(city))];
}

function momentIn(city: SavedCity, asked: Asked, { zones, board, day }: Context): Suggestion[] {
  if (!zones.has(city.zoneId) || !zones.has(board.home.zoneId)) return [];
  const { hour, minute } = asked.time ?? { hour: 12, minute: 0 };
  const at = (date: CalendarDate) => zones.instantOf(city.zoneId, date, hour, minute);
  try {
    if (asked.date) return [{ kind: 'moment', city, moment: at(asked.date) }];
    // "15h in Tokyo" is the one inside the day on the screen, whatever its date there.
    const shown = dayOf(zones, board.home.zoneId, day);
    const candidates = [-1, 0, 1].map((days) => at(addDays(day, days)));
    const moment =
      candidates.find(({ utcInstant }) => utcInstant >= shown.from && utcInstant < shown.until) ??
      at(day);
    return [{ kind: 'moment', city, moment }];
  } catch {
    // Outside the zone table, so there is no honest answer to offer.
    return [];
  }
}
