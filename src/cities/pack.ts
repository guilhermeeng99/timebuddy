import type { City } from './catalog';
import { fold } from './fold';

/** One list per field instead of one object per city. 0 is a field left out. */
export type PackedCities = { [Field in keyof City]-?: (Exclude<City[Field], undefined> | 0)[] };

const usualCode = (name: string) => fold(name).replaceAll(' ', '-');

/**
 * The form in which the build sends the catalog. `cities.json` is written for people,
 * and this is a quarter smaller. A code that is only the name again is left out too.
 */
export const pack = (cities: readonly City[]): PackedCities => ({
  code: cities.map(({ code, name }) => (code === usualCode(name) ? 0 : code)),
  zoneId: cities.map(({ zoneId }) => zoneId),
  name: cities.map(({ name }) => name),
  pt: cities.map(({ pt }) => pt ?? 0),
  country: cities.map(({ country }) => country ?? 0),
  weight: cities.map(({ weight }) => weight ?? 0),
  aliases: cities.map(({ aliases }) => aliases ?? 0),
});

export const unpack = (packed: PackedCities): City[] =>
  packed.name.map((name, i) => {
    const city: City = {
      code: packed.code[i] || usualCode(name || ''),
      zoneId: packed.zoneId[i] || '',
      name: name || '',
    };
    const { pt, country, weight, aliases } = packed;
    if (pt[i]) city.pt = pt[i];
    if (country[i]) city.country = country[i];
    if (weight[i]) city.weight = weight[i];
    if (aliases[i]) city.aliases = aliases[i];
    return city;
  });
