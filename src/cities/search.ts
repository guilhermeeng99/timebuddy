import { type City, cities, countryName } from './catalog';
import { COUNTRY_ALIASES } from './country-aliases';
import { fold } from './fold';

interface Entry {
  city: City;
  /** All of these are folded. The country is empty for UTC. */
  name: string;
  aliases: string[];
  country: string;
  /** Only for the whole word: "ame" is not yet America. */
  countryAliases: string[];
  /** The best known city of its country. */
  isMain: boolean;
}

let index: Entry[] | null = null;

const weightOf = (city: City | undefined) => city?.weight ?? 0;

/** Built on the first search. */
function openIndex(): Entry[] {
  if (index) return index;
  const main = new Map<string | undefined, City>();
  for (const city of cities) {
    if (!main.has(city.country) || weightOf(city) > weightOf(main.get(city.country))) {
      main.set(city.country, city);
    }
  }
  index = cities.map((city) => ({
    city,
    name: fold(city.name),
    aliases: (city.aliases ?? []).map(fold),
    country: fold(countryName(city.country) ?? ''),
    countryAliases: COUNTRY_ALIASES[city.country ?? ''] ?? [],
    isMain: main.get(city.country) === city,
  }));
  return index;
}

/** Higher is better; 0 is no match. A better kind of match always beats weight. */
function score(entry: Entry, wanted: string): number {
  const { name, aliases, country, isMain } = entry;
  if (name === wanted) return 6;
  const isCountry = country === wanted || entry.countryAliases.includes(wanted);
  // Before the names that only begin like it: India is not Indianapolis. But "us" may
  // still become Ushuaia, so two letters bring one city and leave the names in sight.
  if (isCountry && (isMain || wanted.length > 2)) return 5;
  // Together on purpose: "la" is Los Angeles before Lagos, but "san" is not only the
  // airport of San Diego. Between them the best known city wins.
  if (aliases.includes(wanted) || name.startsWith(wanted)) return 4;
  const inside = ` ${wanted}`;
  if (name.includes(inside)) return 3;
  if (isCountry) return 2;
  if (wanted.length < 3) return 0;
  if (country.startsWith(wanted)) return 2;
  return aliases.some((alias) => alias.startsWith(wanted) || alias.includes(inside)) ? 1 : 0;
}

/** Whether the text is one or more of these names, one after the other: "SP Brasil". */
function isMadeOf(names: string[], text: string): boolean {
  // What is still to be explained. A set, because "PT" is both an alias of Lisbon and its
  // country, and would double the work each time it is repeated.
  const rests = new Set([text]);
  for (const rest of rests) {
    for (const name of names) {
      if (rest === name) return true;
      if (rest.startsWith(`${name} `)) rests.add(rest.slice(name.length + 1));
    }
  }
  return false;
}

/** They may stand between a city and its place: "Paris in France", "Santiago de Chile". */
const LINKS = ['in', 'of', 'the', 'de', 'do'];

/**
 * "Paris, France", "São Paulo - SP": the city and then where it is. Both have to be its
 * own, or Paris in Texas would be shown with the clock of France.
 */
function isWithItsPlace(entry: Entry, wanted: string): number {
  const { city, name, aliases, country, countryAliases } = entry;
  const countryCode = fold(city.country ?? '');
  const places = [...aliases, country, ...countryAliases, countryCode, ...LINKS];
  const isIt = [name, ...aliases].some(
    (own) => wanted.startsWith(`${own} `) && isMadeOf(places, wanted.slice(own.length + 1)),
  );
  return isIt ? 1 : 0;
}

function bestFirst(entries: Entry[], limit: number, points: (entry: Entry) => number): City[] {
  return entries
    .map((entry) => ({ city: entry.city, points: points(entry) }))
    .filter((found) => found.points > 0)
    .sort((a, b) => b.points - a.points || weightOf(b.city) - weightOf(a.city))
    .slice(0, limit)
    .map(({ city }) => city);
}

type Points = (entry: Entry, wanted: string) => number;

/** What the first of these ways finds. The next ones only count when it finds nothing. */
function search(query: string, limit: number, ways: Points[]): City[] {
  const wanted = fold(query);
  if (!wanted) return [];
  for (const points of ways) {
    const found = bestFirst(openIndex(), limit, (entry) => points(entry, wanted));
    if (found.length) return found;
  }
  return [];
}

/**
 * Cities for what was typed, best first.
 *
 * ```ts
 * searchCities('lisboa')[0].code; // 'lisbon'
 * ```
 */
export const searchCities = (query: string, limit = 8): City[] =>
  search(query, limit, [score, isWithItsPlace]);

const isWhole = ({ name, aliases, country, countryAliases }: Entry, wanted: string) =>
  [name, ...aliases, country, ...countryAliases].includes(wanted);

/** Most everyday words are shorter: "case" begins Casey, and "chat" the Chatham Islands. */
const LONG_ENOUGH = 5;

/** "Lisbo" is Lisbon, but "central" is not the Central African Republic. */
const isAlmostWhole = ({ name, aliases, country }: Entry, wanted: string) =>
  wanted.length >= LONG_ENOUGH &&
  [name, ...aliases, country].some(
    (whole) => whole.startsWith(wanted) && wanted.length * 3 >= whole.length * 2,
  );

/**
 * The same, but only for a name, alias or country that is whole or almost. It is for the
 * words of a sentence, where the beginning of a name proves little: "min" is not
 * Minneapolis.
 *
 * ```ts
 * searchNamed('rio')[0].code; // 'rio-de-janeiro'
 * searchNamed('case'); // []
 * ```
 */
export const searchNamed = (query: string, limit = 8): City[] =>
  search(query, limit, [
    (entry, wanted) => (isWhole(entry, wanted) ? score(entry, wanted) : 0),
    isWithItsPlace,
    (entry, wanted) => (isAlmostWhole(entry, wanted) ? score(entry, wanted) : 0),
  ]);
