/**
 * What people call a country, by ISO code, already folded. The browser gives only the full
 * name, and sometimes one that few type: "Türkiye", "Czechia", and "China mainland" in
 * Safari. A few are the country's own name for itself, such as "Brasil".
 * England and Scotland are not here: they are aliases of their own cities. Wales and
 * Northern Ireland have no city in the catalog, so they stand for the whole kingdom.
 */
export const COUNTRY_ALIASES: Record<string, string[]> = {
  AE: ['uae', 'emirates'],
  AG: ['antigua'],
  BA: ['bosnia'],
  BF: ['burkina'],
  BR: ['brasil'],
  CD: ['congo'],
  CG: ['congo'],
  CI: ['ivory coast'],
  CN: ['china'],
  CZ: ['czech republic'],
  DO: ['republica dominicana'],
  FK: ['falkland', 'falklands', 'malvinas'],
  GB: ['uk', 'great britain', 'britain', 'wales', 'northern ireland'],
  GW: ['guine bissau'],
  IT: ['italia'],
  KR: ['korea'],
  MK: ['macedonia'],
  MM: ['burma', 'myanmar'],
  MZ: ['mocambique'],
  NL: ['holland'],
  NZ: ['nz'],
  PG: ['papua'],
  PS: ['palestine'],
  SA: ['saudi', 'arabia'],
  SJ: ['svalbard'],
  ST: ['sao tome e principe'],
  SZ: ['swaziland'],
  TL: ['timor', 'east timor'],
  TR: ['turkey'],
  TT: ['trinidad'],
  US: ['us', 'usa', 'america'],
};
