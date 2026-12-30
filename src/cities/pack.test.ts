import { expect, it } from 'vitest';
import type { City } from './catalog';
import { cities } from './catalog';
import text from './cities.json?raw';
import { pack, unpack } from './pack';

// As text: a plain import would already come packed and unpacked by the build.
const written: City[] = JSON.parse(text);

it('gives back every city as it was written', () => {
  expect(unpack(pack(written))).toEqual(written);
  expect(cities).toEqual(written);
});

it('keeps a code that is not the name', () => {
  const [city] = unpack(pack([{ code: 'old-code', zoneId: 'Europe/Kyiv', name: 'Kyiv' }]));
  expect(city).toEqual({ code: 'old-code', zoneId: 'Europe/Kyiv', name: 'Kyiv' });
});
