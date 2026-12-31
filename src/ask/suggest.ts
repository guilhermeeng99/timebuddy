import { allCities, type Board, findCity, type SavedCity, saveCity } from '../board/board';
import { type City, cityByCode } from '../cities/catalog';
import { searchCities, searchNamed } from '../cities/search';
import { addDays, daysBetween } from '../time/dates';
import { dayOf } from '../time/hours';
import { type CalendarDate, MINUTE, type Resolution, type Zones } from '../time/zones';
import type { AskedDate } from './date';
import { type Asked, isMoment, type Reading } from './read';
import type { AskedTime } from './time';

/** One line under the box. The first is what Enter does. */
export type Suggestion =
  /** Show this moment. `city` is whose clock was meant. */
  | { kind: 'moment'; city: SavedCity; moment: Resolution }
  /** With `now`, they asked for the present there, whatever moment is on the screen. */
  | { kind: 'add'; city: SavedCity; now: boolean }
  /** Already on the board: take the person to its line. */
  | { kind: 'show'; city: SavedCity; now: boolean }
  | { kind: 'now' };

export interface Answers {
  options: Suggestion[];
  /** Nothing to offer, but only because the zone table does not go to that date. */
  isOutOfReach: boolean;
}

/** A moment that was understood and that the table cannot answer for. */
type OutOfReach = { kind: 'out-of-reach' };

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
export function suggest(asked: Asked, context: Context): Answers {
  const found = findAnswers(asked, context);
  const options = found.filter((item) => item.kind !== 'out-of-reach').slice(0, MOST);
  return { options, isOutOfReach: !options.length && found.length > 0 };
}

function findAnswers(asked: Asked, context: Context): (Suggestion | OutOfReach)[] {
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
  return [...named, ...answer(asked, others, context)];
}

function answer(
  reading: Reading,
  cities: SavedCity[],
  context: Context,
): (Suggestion | OutOfReach)[] {
  if (reading.impossible) return [];
  if (isMoment(reading)) return cities.flatMap((city) => momentIn(city, reading, context));
  return cities.map((city) => ({
    kind: findCity(context.board, city.key) ? 'show' : 'add',
    city,
    now: reading.now,
  }));
}

/** The cities that may have been meant, the ones of the board as they are there. */
function findCities(asked: Asked, board: Board): SavedCity[] {
  const { place } = asked;
  if (!place) return isMoment(asked) ? [board.home] : [];
  const cities = isMoment(asked) ? searchBesideTime(asked, board) : searchCities(place, MOST);
  const found = cities.map((city) => findCity(board, city.code) ?? saveCity(city));
  if (!isGathering(asked)) return found;
  return [board.home, ...found.filter((city) => city !== board.home)];
}

/** "Reunion 3pm" is a gathering before it is an island, and "3pm in Reunion" is not. */
const isGathering = (asked: Asked) =>
  asked.place === 'reunion' && !asked.isNamed && isMoment(asked);

const ENOUGH_TO_GUESS = 3;

/** "15 min" is not Minneapolis: a wrong city with a time is worse than no answer. */
function searchBesideTime({ place, isNamed }: Asked, board: Board): City[] {
  const whole = homeFirst(searchNamed(place, MOST), place, board);
  const mayGuess = !whole.length && isNamed && place.length >= ENOUGH_TO_GUESS;
  return mayGuess ? searchCities(place, MOST) : whole;
}

const LONGEST_SHORT_FORM = 3;

/** PT is Portugal for who lives there, and Los Angeles for almost everybody else. */
function homeFirst(found: City[], place: string, { home }: Board): City[] {
  if (place.length > LONGEST_SHORT_FORM) return found;
  const country = cityByCode(home.key)?.country ?? home.country;
  const isAtHome = (city: City) => Number(country !== undefined && city.country === country);
  return found.toSorted((a, b) => isAtHome(b) - isAtHome(a));
}

const NOON: AskedTime = { hour: 12, minute: 0 };

function momentIn(city: SavedCity, asked: Reading, context: Context): (Suggestion | OutOfReach)[] {
  if (!context.zones.has(city.zoneId)) return [];
  try {
    const moment = momentAt(city.zoneId, asked, context);
    return moment ? [{ kind: 'moment', city, moment }] : [];
  } catch {
    // Outside the zone table, so there is no honest answer to offer.
    return [{ kind: 'out-of-reach' }];
  }
}

/** Null for a date that contradicts itself. */
function momentAt(zoneId: string, asked: Reading, context: Context): Resolution | null {
  if (asked.ahead !== null) {
    const utcInstant = Math.floor(context.now / MINUTE + asked.ahead) * MINUTE;
    return { utcInstant, later: null, skippedMinutes: 0 };
  }
  const time = asked.time ?? NOON;
  const date = dateIn(zoneId, asked.date, time, context);
  return date && context.zones.instantOf(zoneId, date, time.hour, time.minute);
}

/** The date in that zone that the hour belongs to. */
function dateIn(zoneId: string, asked: AskedDate | null, time: AskedTime, context: Context) {
  const { zones, gridZone, day, now } = context;
  const today = zones.localAt(zoneId, now);
  const todayHere = zones.localAt(gridZone, now);
  // "Tomorrow" is the one of the city: Tokyo may be there already. With its weekday it
  // may be the one here: "tomorrow, Thursday" says which.
  if (asked) return asked(today) ?? asked(todayHere);
  if (time.hour < 24) return dateOnScreen(zoneId, time, context);
  // Midnight ends the day that it is there, or the one chosen on the screen.
  return daysBetween(day, todayHere) === 0 ? today : day;
}

/** At most 26 hours apart, so two dates to each side of the one on the screen. */
const NEARBY = [0, -1, 1, -2, 2];

/** "15h in Tokyo" is the one inside the day on the screen, whatever its date there. */
function dateOnScreen(zoneId: string, { hour, minute }: AskedTime, context: Context) {
  const { zones, gridZone, day } = context;
  const { from, until } = dayOf(zones, gridZone, day);
  const isShown = (date: CalendarDate) => {
    const { utcInstant } = zones.instantOf(zoneId, date, hour, minute);
    return utcInstant >= from && utcInstant < until;
  };
  return NEARBY.map((days) => addDays(day, days)).find(isShown) ?? day;
}
