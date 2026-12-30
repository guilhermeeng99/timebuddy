// Roda o resolvedor novo contra os casos gerados pela suíte do app Flutter.
// Uso: node conferir.mjs   (Node 24 ou mais novo, que lê .ts direto)
import fs from 'node:fs';
import { createTz } from './tz.ts';

const read = name => JSON.parse(fs.readFileSync(new URL(name, import.meta.url)));
const tz = createTz(read('./tabela-2026f.json'));
const cases = read('./casos-do-app-atual.json');
const iso = ms => new Date(ms).toISOString();
const total = {}, wrong = [];
const check = (group, ok, detail) => { total[group] = (total[group] ?? 0) + 1; if (!ok) wrong.push([group, ...detail]); };

for (const c of cases.stateAt) {
  const utc = Date.parse(c.at), off = tz.offsetAt(c.zone, utc);
  check('diferença para UTC', off === c.offset, [c.zone, c.at, off, c.offset]);
  check('hora local', iso(utc + off * 60000).slice(0, 19) === c.wall, [c.zone, c.at]);
}
for (const c of cases.instantFor) {
  const [y, m, d, h, min] = c.local, r = tz.resolve(c.zone, Date.UTC(y, m - 1, d, h, min));
  const how = r.shift ? 'shiftedForward' : r.later ? 'ambiguousFirst' : 'exact';
  check('hora local para instante', iso(r.utc) === c.utc && how === c.resolution, [c.zone, c.local, iso(r.utc), c.utc]);
}
for (const c of cases.dayIn) {
  const [y, m, d] = c.date.split('-').map(Number), hours = tz.hoursOfDay(c.zone, y, m, d);
  check('horas do dia', hours.length === c.hourCount && (!hours.length || iso(hours[0]) === c.first), [c.zone, c.date, hours.length]);
}
for (const c of cases.nextTransition) {
  const from = Date.parse(c.from), next = tz.changes(c.zone, from, from + 400 * 86400000)[0];
  check('próxima mudança', (next ? iso(next.at) : null) === (c.next?.atUtc ?? null), [c.zone, c.from]);
}
for (const [alias, target] of Object.entries(cases.aliases)) {
  if (alias === 'Factory') continue;
  // O apelido do app atual está errado: Vostok não segue Urumqi.
  if (alias === 'Antarctica/Vostok') continue;
  let same = true;
  for (let t = Date.UTC(2016, 0, 1); same && t < Date.UTC(2036, 0, 1); t += 30 * 86400000) same = tz.offsetAt(alias, t) === tz.offsetAt(target, t);
  check('apelido aponta para o mesmo relógio', same, [alias, target]);
}
console.log(total);
console.log(wrong.length ? wrong : 'nenhuma diferença');
