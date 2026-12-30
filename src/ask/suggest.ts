import { allCities, type Board, findCity, type SavedCity, saveCity } from '../board/board';
import { fold } from '../cities/fold';
import { searchCities } from '../cities/search';
import { addDays } from '../time/dates';
import { dayOf } from '../time/hours';
import { type CalendarDate, MINUTE, type Resolution, type Zones } from '../time/zones';
import type { Asked } from './read';

/** One line under the box. The first is what Enter does. */
export type Suggestion =
  /** Show this moment. `city` is whose clock was meant. */
  | { kind: 'moment'; city: SavedCity; moment: Resolution }
  /** With `now`, they asked for the present there, whatever moment is on the screen. */
  | { kind: 'add'; city: SavedCity; now: boolean }
  /** Already on the board: take the person to its line. */
  | { kind: 'show'; city: SavedCity; now: boolean }
  | { kind: 'now' };

interface Context {
  zones: Zones;
  board: Board;
  /** The zone of the hours at the top: home, or UTC when its zone is unknown. */
  gridZone: string;
  /** The day on the screen, in that zone. */
  day: CalendarDate;
  /** The present. */
  now: number;
}

const MOST = 6;

/** Turns what was typed into things the person may have meant, best first. */
export function suggest(asked: Asked, context: Context): Suggestion[] {
  const { board } = context;
  if (asked.impossible) return [];
  const places: SavedCity[] = asked.place ? findPlaces(asked.place, board) : [];
  if (asked.time || asked.date || asked.ahead !== null) {
    const cities = asked.place ? places : [board.home];
    return cities.flatMap((city) => momentIn(city, asked, context)).slice(0, MOST);
  }
  if (asked.now && !asked.place) return [{ kind: 'now' }];
  return places
    .slice(0, MOST)
    .map((city) => ({ kind: findCity(board, city.key) ? 'show' : 'add', city, now: asked.now }));
}

/** Nicknames on the board first: "Ana" is a person here before it is a place. */
function findPlaces(place: string, board: Board): SavedCity[] {
  const isNamed = ({ nickname }: SavedCity) => nickname && fold(nickname) === fold(place);
  const named = allCities(board).filter(isNamed);
  const found = searchCities(place, MOST).map((city) => {
    const saved = saveCity(city);
    return findCity(board, saved.key) ?? saved;
  });
  return [...named, ...found.filter((city) => !named.includes(city))];
}

/** At most 26 hours apart, so two dates to each side of the one on the screen. */
const NEARBY = [0, -1, 1, -2, 2];

function momentIn(city: SavedCity, asked: Asked, context: Context): Suggestion[] {
  const { zones, gridZone, day, now } = context;
  if (!zones.has(city.zoneId)) return [];
  const { hour, minute } = asked.time ?? { hour: 12, minute: 0 };
  const at = (date: CalendarDate) => zones.instantOf(city.zoneId, date, hour, minute);
  const found = (moment: Resolution): Suggestion[] => [{ kind: 'moment', city, moment }];
  try {
    if (asked.ahead !== null) {
      const utcInstant = Math.floor(now / MINUTE + asked.ahead) * MINUTE;
      return found({ utcInstant, later: null, skippedMinutes: 0 });
    }
    // "Tomorrow" is the one of the city: Tokyo may be there already.
    if (asked.date) return found(at(asked.date(zones.localAt(city.zoneId, now))));
    // "15h in Tokyo" is the one inside the day on the screen, whatever its date there.
    const { from, until } = dayOf(zones, gridZone, day);
    const isShown = ({ utcInstant }: Resolution) =>
      hour === 24
        ? utcInstant > from && utcInstant <= until
        : utcInstant >= from && utcInstant < until;
    return found(NEARBY.map((days) => at(addDays(day, days))).find(isShown) ?? at(day));
  } catch {
    // Outside the zone table, so there is no honest answer to offer.
    return [];
  }
}
