// Refaz o cities.json sem Dart, a partir das sementes já exportadas em catalogo-fontes.json.
// Uso: node gerar-catalogo.mjs [cities.json para comparar]
import fs from 'node:fs';

const src = JSON.parse(fs.readFileSync(new URL('./catalogo-fontes.json', import.meta.url)));
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0); // localeCompare mudaria a ordem
const byZone = new Map();

for (const zone of src.dbNames) {
  if (!zone.includes('/') || zone.startsWith('Etc/')) continue;
  const cc = src.countryByZone[zone] ?? src.countryByRegion[zone.split('/')[0]];
  if (!cc) continue;
  const name = zone.split('/').at(-1).split('_').map(w => (w === 'St' ? 'St.' : w)).join(' ');
  byZone.set(zone, { zone, name, cc, p: 0, aliases: [], admin1: null });
}
for (const seed of src.seeds) byZone.set(seed.zone, seed);

const rows = [...byZone.values(), ...src.extra].map(s => ({
  zoneId: src.aliases[s.zone] ?? s.zone,
  name: s.name,
  countryCode: s.cc,
  countryName: src.countryNames[s.cc],
  ...(s.admin1 ? { admin1: s.admin1 } : {}),
  prominence: s.p,
  ...(s.aliases.length ? { aliases: s.aliases } : {}),
})).sort((a, b) => compare(a.zoneId, b.zoneId) || compare(a.name, b.name) || compare(a.countryCode, b.countryCode));

const json = `{\n  "version": 1,\n  "cities": [\n${rows.map(r => `    ${JSON.stringify(r)}`).join(',\n')}\n  ]\n}\n`;
const reference = process.argv[2];
if (reference) console.log(json === fs.readFileSync(reference, 'utf8') ? 'idêntico' : 'DIFERENTE');
else process.stdout.write(json);
