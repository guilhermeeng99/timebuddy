import type { Language } from '../i18n/language';
import { type City, cities, countryName } from './catalog';
import { fold } from './fold';

interface Entry {
  city: City;
  names: string[];
  aliases: string[];
  countries: string[];
}

let index: Entry[] | null = null;

/** Built on the first search. Both languages are searchable whatever the screen's. */
function openIndex(): Entry[] {
  index ??= cities.map((city) => ({
    city,
    names: [city.name, ...(city.pt ? [city.pt] : [])].map(fold),
    aliases: (city.aliases ?? []).map(fold),
    countries: (['en', 'pt-BR'] satisfies Language[]).map((language) =>
      fold(countryName(city.country, language) ?? ''),
    ),
  }));
  return index;
}

/** Higher is better; 0 is no match. A better kind of match always beats weight. */
function score({ names, aliases, countries }: Entry, wanted: string): number {
  if (names.includes(wanted)) return 5;
  // Together on purpose: "la" is Los Angeles before Lagos, but "san" is not only the
  // airport of San Diego. Between them the best known city wins.
  if (aliases.includes(wanted) || names.some((name) => name.startsWith(wanted))) return 4;
  const inside = ` ${wanted}`;
  if (names.some((name) => name.includes(inside))) return 3;
  if (wanted.length < 3) return 0;
  if (countries.some((country) => country.startsWith(wanted))) return 2;
  return aliases.some((alias) => alias.startsWith(wanted) || alias.includes(inside)) ? 1 : 0;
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
  return openIndex()
    .map((entry) => ({ city: entry.city, points: score(entry, wanted) }))
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points || (b.city.weight ?? 0) - (a.city.weight ?? 0))
    .slice(0, limit)
    .map(({ city }) => city);
}
