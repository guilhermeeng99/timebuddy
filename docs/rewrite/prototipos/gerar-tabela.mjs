// Gera a tabela de fusos a partir da IANA. Lê só o texto de `zdump -i`: não há leitor de TZif nem de regra POSIX.
//
// Antes, com o tzdata e o tzcode da MESMA versão baixados em pasta/tz:
//   make zic zdump && ./zic -b slim -d ../zoneinfo africa antarctica asia australasia europe northamerica southamerica etcetera backward
// Uso:
//   node gerar-tabela.mjs pasta 2026f 2016 2047 > tabela.json          a que vai para o app
//   node gerar-tabela.mjs pasta 2026f 2010 2047 > tabela-2026f.json    a desta pasta: mais longa, porque há casos de 2011
//
// Não use o `zic` do sistema: as notas da 2026b avisam que as versões 2023d a 2026a tratam mal estes dados.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const [dir, release, from, to] = process.argv.slice(2);
const zoneinfo = `${dir}/zoneinfo`;

const walk = (d, prefix = '') => fs.readdirSync(d, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`, `${prefix}${e.name}/`) : [prefix + e.name]);

function seconds(text) {
  const m = text.match(/^([+-])(\d\d)(\d\d)?(\d\d)?$/);
  if (!m) throw new Error(`offset ilegível: ${text}`);
  return (m[1] === '-' ? -1 : 1) * (+m[2] * 3600 + +(m[3] ?? 0) * 60 + +(m[4] ?? 0));
}

/** Mudanças de uma zona: a primeira linha é o estado em `from`, por isso `utc: null`. */
function changes(id) {
  const out = execFileSync(`${dir}/tz/zdump`, ['-i', '-c', `${from},${to}`, `${zoneinfo}/${id}`]).toString();
  return out.trim().split('\n').slice(1).map(line => {
    const [date, time, offset, , dst] = line.split('\t');
    const off = seconds(offset);
    if (date === '-') return { utc: null, off, dst: dst === '1' };
    const [y, mo, d] = date.split('-').map(Number);
    const [h, mi = 0, s = 0] = time.split(':').map(Number);
    return { utc: Date.UTC(y, mo - 1, d, h, mi, s) / 1000 - off, off, dst: dst === '1' };
  });
}

function pack(id) {
  const types = [], deltas = [];
  let index = '', prev = Date.UTC(+from, 0, 1) / 60000, last = null;
  for (const c of changes(id)) {
    const type = c.off / 60 + (c.dst ? '*' : '');
    if (type === last) continue; // mudou só o nome, não o relógio
    last = type;
    if (c.off % 60 || (c.utc ?? 0) % 60) throw new Error(`fora do minuto inteiro: ${id}`);
    if (!types.includes(type)) types.push(type);
    index += types.indexOf(type).toString(36);
    if (c.utc !== null) { deltas.push((c.utc / 60 - prev).toString(36)); prev = c.utc / 60; }
  }
  return [types.join(' '), index, deltas.join(' ')].join('|');
}

const byClock = new Map();
for (const id of walk(zoneinfo).filter(n => n !== 'Factory').sort()) {
  const packed = pack(id);
  byClock.set(packed, [...(byClock.get(packed) ?? []), id]);
}
process.stdout.write(JSON.stringify({ release, from: +from, to: +to, zones: [...byClock].map(([p, ids]) => `${ids.join(' ')}|${p}`) }));
