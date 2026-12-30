import { allCities, type Board, findCity, type SavedCity, saveCity } from '../board/board';
import { searchCities, searchExact } from '../cities/search';
import { addDays } from '../time/dates';
import { dayOf } from '../time/hours';
import { type CalendarDate, MINUTE, type Resolution, type Zones } from '../time/zones';
import type { Asked, Reading } from './read';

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
  // Nicknames on the board first: "Ana" is a person here before it is a place.
  const named = allCities(board).flatMap((city) => {
    const reading = city.nickname ? asked.about(city.nickname) : null;
    return reading ? answer(reading, [city], context) : [];
  });
  const isNew = ({ key }: SavedCity) =>
    !named.some((item) => 'city' in item && item.city.key === key);
  if (asked.now && !asked.place && !isMoment(asked)) return [...named, { kind: 'now' }];
  const others = findCities(asked, board).filter(isNew);
  return [...named, ...answer(asked, others, context)].slice(0, MOST);
}

const isMoment = ({ time, date, ahead }: Reading) => Boolean(time || date) || ahead !== null;

function answer(reading: Reading, cities: SavedCity[], context: Context): Suggestion[] {
  if (reading.impossible) return [];
  if (isMoment(reading)) return cities.flatMap((city) => momentIn(city, reading, context));
  return cities.map((city) => ({
    kind: findCity(context.board, city.key) ? 'show' : 'add',
    city,
    now: reading.now,
  }));
}

/** From this many letters on, the beginning of a name is enough next to a time. */
const LONG_ENOUGH = 4;

/** The cities that may have been meant, the ones of the board as they are there. */
function findCities(asked: Asked, board: Board): SavedCity[] {
  const { place, isDoubtful } = asked;
  if (!place) return isMoment(asked) ? [board.home] : [];
  // "15 min" is not Minneapolis. A wrong city with a time is worse than no answer.
  const search = isMoment(asked) && place.length < LONG_ENOUGH ? searchExact : searchCities;
  const found = search(place, MOST).map((city) => {
    const saved = saveCity(city);
    return findCity(board, saved.key) ?? saved;
  });
  if (!isDoubtful || !isMoment(asked)) return found;
  return [board.home, ...found.filter((city) => city !== board.home)];
}

/** At most 26 hours apart, so two dates to each side of the one on the screen. */
const NEARBY = [0, -1, 1, -2, 2];

function momentIn(city: SavedCity, asked: Reading, context: Context): Suggestion[] {
  const { zones, gridZone, day, now } = context;
  if (!zones.has(city.zoneId)) return [];
  const { hour, minute } = asked.time ?? { hour: 12, minute: 0 };
  const at = (date: CalendarDate, atMinute = minute) =>
    zones.instantOf(city.zoneId, date, hour, atMinute);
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
    const isShown = (date: CalendarDate) => {
      // Half past midnight goes with its midnight, which is still inside the day.
      const { utcInstant } = hour === 24 ? at(date, 0) : at(date);
      return hour === 24
        ? utcInstant > from && utcInstant <= until
        : utcInstant >= from && utcInstant < until;
    };
    return found(at(NEARBY.map((days) => addDays(day, days)).find(isShown) ?? day));
  } catch {
    // Outside the zone table, so there is no honest answer to offer.
    return [];
  }
}
