/**
 * What people call a country, by ISO code. The browser gives only the full name, and
 * sometimes one that few type: "Türkiye", "Czechia". Both languages, already folded.
 * England and Scotland are not here: they are aliases of their own cities. Wales and
 * Northern Ireland have no city in the catalog, so they stand for the whole kingdom.
 */
export const COUNTRY_ALIASES: Record<string, string[]> = {
  AE: ['uae', 'eau', 'emirates'],
  CI: ['ivory coast'],
  CZ: ['czech republic', 'republica tcheca', 'republica checa'],
  FK: ['falklands', 'malvinas'],
  GB: [
    'uk',
    'great britain',
    'britain',
    'gra bretanha',
    'wales',
    'pais de gales',
    'northern ireland',
    'irlanda do norte',
  ],
  KR: ['korea', 'coreia'],
  MM: ['burma', 'birmania'],
  NL: ['holland', 'holanda'],
  NZ: ['nz'],
  PS: ['palestine', 'palestina'],
  SZ: ['swaziland', 'suazilandia'],
  TL: ['east timor'],
  TR: ['turkey'],
  US: ['us', 'usa', 'eua', 'america'],
};
