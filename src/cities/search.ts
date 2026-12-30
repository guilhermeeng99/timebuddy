import type { Language } from '../i18n/language';
import { type City, cities, countryName } from './catalog';
import { COUNTRY_ALIASES } from './country-aliases';
import { fold } from './fold';

interface Entry {
  city: City;
  names: string[];
  aliases: string[];
  countries: string[];
  /** Only for the whole word: "ame" is not yet America. */
  countryAliases: string[];
  /** The best known city of its country. */
  isMain: boolean;
}

let index: Entry[] | null = null;

const weightOf = (city: City | undefined) => city?.weight ?? 0;

/** Built on the first search. Both languages are searchable whatever the screen's. */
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
    names: [city.name, ...(city.pt ? [city.pt] : [])].map(fold),
    aliases: (city.aliases ?? []).map(fold),
    countries: (['en', 'pt-BR'] satisfies Language[]).map((language) =>
      fold(countryName(city.country, language) ?? ''),
    ),
    countryAliases: COUNTRY_ALIASES[city.country ?? ''] ?? [],
    isMain: main.get(city.country) === city,
  }));
  return index;
}

/** Higher is better; 0 is no match. A better kind of match always beats weight. */
function score(entry: Entry, wanted: string): number {
  const { names, aliases, countries, isMain } = entry;
  if (names.includes(wanted)) return 6;
  const isCountry = countries.includes(wanted) || entry.countryAliases.includes(wanted);
  // Before the names that only begin like it: India is not Indianapolis. But "us" may
  // still become Ushuaia, so two letters bring one city and leave the names in sight.
  if (isCountry && (isMain || wanted.length > 2)) return 5;
  // Together on purpose: "la" is Los Angeles before Lagos, but "san" is not only the
  // airport of San Diego. Between them the best known city wins.
  if (aliases.includes(wanted) || names.some((name) => name.startsWith(wanted))) return 4;
  const inside = ` ${wanted}`;
  if (names.some((name) => name.includes(inside))) return 3;
  if (isCountry) return 2;
  if (wanted.length < 3) return 0;
  if (countries.some((country) => country.startsWith(wanted))) return 2;
  return aliases.some((alias) => alias.startsWith(wanted) || alias.includes(inside)) ? 1 : 0;
}

/** Whether the text is one or more of these names, one after the other: "SP Brasil". */
const isMadeOf = (names: string[], text: string): boolean =>
  names.some(
    (name) =>
      text === name ||
      (text.startsWith(`${name} `) && isMadeOf(names, text.slice(name.length + 1))),
  );

/**
 * "Paris, France", "São Paulo - SP": the city and then where it is. Both have to be its
 * own, or Paris in Texas would be shown with the clock of France.
 */
function isWithItsPlace(entry: Entry, wanted: string): boolean {
  const { city, names, aliases, countries, countryAliases } = entry;
  const places = [...aliases, ...countries, ...countryAliases, fold(city.country ?? '')];
  return [...names, ...aliases].some(
    (name) => wanted.startsWith(`${name} `) && isMadeOf(places, wanted.slice(name.length + 1)),
  );
}

function bestFirst(entries: Entry[], limit: number, points: (entry: Entry) => number): City[] {
  return entries
    .map((entry) => ({ city: entry.city, points: points(entry) }))
    .filter((found) => found.points > 0)
    .sort((a, b) => b.points - a.points || weightOf(b.city) - weightOf(a.city))
    .slice(0, limit)
    .map(({ city }) => city);
}

/**
 * Cities for what was typed, best first.
 *
 * ```ts
 * searchCities('londres')[0].code; // 'london'
 * ```
 */
export function searchCities(query: string, limit = 8): City[] {
  const wanted = fold(query);
  if (!wanted) return [];
  const found = bestFirst(openIndex(), limit, (entry) => score(entry, wanted));
  if (found.length) return found;
  return bestFirst(openIndex(), limit, (entry) => (isWithItsPlace(entry, wanted) ? 1 : 0));
}

/**
 * The same, but only for a whole name, alias or country. It is for the short words of a
 * sentence, where the beginning of a name proves nothing: "min" is not Minneapolis.
 *
 * ```ts
 * searchExact('rio')[0].code; // 'rio-de-janeiro'
 * searchExact('min'); // []
 * ```
 */
export function searchExact(query: string, limit = 8): City[] {
  const wanted = fold(query);
  if (!wanted) return [];
  const isWhole = ({ names, aliases, countries, countryAliases }: Entry) =>
    [names, aliases, countries, countryAliases].some((list) => list.includes(wanted));
  return bestFirst(openIndex().filter(isWhole), limit, (entry) => score(entry, wanted));
}
