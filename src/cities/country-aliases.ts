/**
 * What people call a country, by ISO code. The browser gives only the full name, and
 * sometimes one that few type: "Türkiye", "Czechia", and "China continental" in Safari.
 * Both languages, already folded.
 * England and Scotland are not here: they are aliases of their own cities. Wales and
 * Northern Ireland have no city in the catalog, so they stand for the whole kingdom.
 */
export const COUNTRY_ALIASES: Record<string, string[]> = {
  AE: ['uae', 'eau', 'emirates', 'emirados'],
  AG: ['antigua'],
  BA: ['bosnia'],
  BF: ['burkina', 'burquina'],
  CD: ['congo'],
  CG: ['congo'],
  CI: ['ivory coast', 'costa do marfim'],
  CN: ['china'],
  CZ: ['czech republic', 'republica tcheca', 'republica checa'],
  FK: ['falkland', 'falklands', 'malvinas'],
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
  MK: ['macedonia'],
  MM: ['burma', 'birmania', 'myanmar', 'mianmar'],
  NL: ['holland', 'holanda'],
  NZ: ['nz'],
  PG: ['papua'],
  PS: ['palestine', 'palestina'],
  SA: ['saudi', 'arabia'],
  SJ: ['svalbard'],
  SZ: ['swaziland', 'suazilandia'],
  TL: ['timor', 'east timor'],
  TR: ['turkey'],
  TT: ['trinidad'],
  US: ['us', 'usa', 'eua', 'america'],
};
