import type { City } from './catalog';
import { fold } from './fold';

/** One text per field instead of one object per city, with a `|` between the cities. */
export type PackedCities = Record<keyof City, string>;

const usualCode = (name: string) => fold(name).replaceAll(' ', '-');
const inZone = (name: string) => name.replaceAll(' ', '_');

/** London only needs "Europe/". Manchester needs the whole "Europe/London". */
const packZone = ({ zoneId, name }: City) =>
  zoneId.endsWith(`/${inZone(name)}`) ? zoneId.slice(0, -name.length) : zoneId;

const unpackZone = (packed: string, name: string) =>
  packed.endsWith('/') ? packed + inZone(name) : packed;

/**
 * The form in which the build sends the catalog. `cities.json` is written for people,
 * and this is a third smaller once compressed. What only repeats the name is left out.
 */
export function pack(cities: readonly City[]): PackedCities {
  const join = (field: (city: City) => string | number | undefined) =>
    cities.map((city) => field(city) ?? '').join('|');
  return {
    code: join(({ code, name }) => (code === usualCode(name) ? '' : code)),
    zoneId: join(packZone),
    name: join(({ name }) => name),
    pt: join(({ pt }) => pt),
    country: join(({ country }) => country),
    weight: join(({ weight }) => weight),
    aliases: join(({ aliases }) => aliases?.join()),
  };
}

export function unpack(packed: PackedCities): City[] {
  const split = (field: keyof City) => packed[field].split('|');
  const codes = split('code');
  const zoneIds = split('zoneId');
  const pts = split('pt');
  const countries = split('country');
  const weights = split('weight');
  const aliases = split('aliases');
  return split('name').map((name, i) => {
    const city: City = {
      code: codes[i] || usualCode(name),
      zoneId: unpackZone(zoneIds[i] ?? '', name),
      name,
    };
    if (pts[i]) city.pt = pts[i];
    if (countries[i]) city.country = countries[i];
    if (weights[i]) city.weight = Number(weights[i]);
    if (aliases[i]) city.aliases = aliases[i].split(',');
    return city;
  });
}
