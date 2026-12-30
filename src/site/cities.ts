/**
 * The cities the landing page draws, by their code in the catalog. The page keeps
 * its own short list because the whole catalog would double its JavaScript;
 * cities.test.ts checks every line of it against the catalog.
 */
export const SITE_CITIES = {
  dubai: 'Asia/Dubai',
  lisbon: 'Europe/Lisbon',
  london: 'Europe/London',
  mumbai: 'Asia/Kolkata',
  nairobi: 'Africa/Nairobi',
  'new-york': 'America/New_York',
  'sao-paulo': 'America/Sao_Paulo',
  singapore: 'Asia/Singapore',
  'st-johns': 'America/St_Johns',
  sydney: 'Australia/Sydney',
  tokyo: 'Asia/Tokyo',
} as const;

export type SiteCityCode = keyof typeof SITE_CITIES;

/** How many cities stand below the visitor's own row. */
export const COMPANY = 3;

/**
 * Who stands with the visitor on the live board. Each set has a half-hour zone and
 * covers a different part of the world, and its last city steps in when one of the
 * others reads the same clock as the visitor.
 */
export const COMPANY_SETS: readonly (readonly SiteCityCode[])[] = [
  ['lisbon', 'nairobi', 'mumbai', 'dubai'],
  ['london', 'sao-paulo', 'st-johns', 'new-york'],
  ['tokyo', 'mumbai', 'sydney', 'singapore'],
];
