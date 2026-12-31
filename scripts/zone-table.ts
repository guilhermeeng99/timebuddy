/**
 * Builds src/time/zone-table.json from the files IANA publishes.
 *
 *   node scripts/zone-table.ts                    refresh when there is a reason to
 *   node scripts/zone-table.ts --force            build again, whatever the state
 *   node scripts/zone-table.ts --from 2010 --out x.json    a longer table, for tests
 *
 * It downloads the rules and the compiler for them, of the same release, and only
 * reads the text `zdump -i` prints. The system's own `zic` is never used: the notes
 * of release 2026b warn that versions 2023d to 2026a mishandle this data.
 *
 * .github/workflows/zone-table.yml runs it every day.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import type { ZoneTable } from '../src/time/zones.ts';

const IANA = 'https://data.iana.org/time-zones';
const OUTPUT = join(import.meta.dirname, '../src/time/zone-table.json');
const DAY = 86_400_000;
/** The app starts to doubt the table after 30 days, so weekly leaves three more tries. */
const REFRESH_DAYS = 7;
const REGIONS =
  'africa antarctica asia australasia europe northamerica southamerica etcetera backward';

const { values: options } = parseArgs({
  options: {
    force: { type: 'boolean', default: false },
    from: { type: 'string' },
    out: { type: 'string', default: OUTPUT },
  },
});

async function download(path: string): Promise<Buffer> {
  const response = await fetch(`${IANA}/${path}`, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${response.status} for ${path}`);
  return Buffer.from(await response.arrayBuffer());
}

async function compile(release: string): Promise<string> {
  const folder = mkdtempSync(join(tmpdir(), 'zone-table-'));
  const source = join(folder, 'tz');
  mkdirSync(source);
  await Promise.all(
    [`tzdata${release}.tar.gz`, `tzcode${release}.tar.gz`].map(async (name) => {
      writeFileSync(join(folder, name), await download(`releases/${name}`));
      execFileSync('tar', ['xzf', join(folder, name), '-C', source]);
    }),
  );
  const found = readFileSync(join(source, 'version'), 'utf8').trim();
  if (found !== release) throw new Error(`asked for ${release} and got ${found}`);
  execFileSync('make', ['zic', 'zdump'], { cwd: source, stdio: 'ignore' });
  execFileSync(
    join(source, 'zic'),
    ['-b', 'slim', '-d', join(folder, 'zoneinfo'), ...REGIONS.split(' ')],
    { cwd: source },
  );
  return folder;
}

function listZones(folder: string, prefix = ''): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? listZones(join(folder, entry.name), `${prefix}${entry.name}/`)
      : [prefix + entry.name],
  );
}

function seconds(offset: string): number {
  const match = offset.match(/^([+-])(\d\d)(\d\d)?(\d\d)?$/);
  if (!match) throw new Error(`cannot read the offset ${offset}`);
  const [, sign, h, m = '0', s = '0'] = match;
  return (sign === '-' ? -1 : 1) * (Number(h) * 3600 + Number(m) * 60 + Number(s));
}

/** Changes of one zone. The first line is the state at the start, hence `at: null`. */
function readChanges(folder: string, zoneId: string, from: number, to: number) {
  const text = execFileSync(
    join(folder, 'tz/zdump'),
    ['-i', '-c', `${from},${to}`, join(folder, 'zoneinfo', zoneId)],
    { encoding: 'utf8' },
  );
  return text
    .trim()
    .split('\n')
    .slice(1)
    .map((line) => {
      const [date = '', time = '', offset = ''] = line.split('\t');
      const ahead = seconds(offset);
      if (date === '-') return { at: null, ahead };
      const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
      const [hour = 0, minute = 0, second = 0] = time.split(':').map(Number);
      return {
        at: Date.UTC(year, month - 1, day, hour, minute, second) / 1000 - ahead,
        ahead,
      };
    });
}

/** `offsets|index of the offset after each change|gaps`, see ZoneTable in zones.ts. */
function pack(folder: string, zoneId: string, from: number, to: number): string {
  const offsets: number[] = [];
  const gaps: string[] = [];
  let index = '';
  let previous = Date.UTC(from, 0, 1) / 60_000;
  let last: number | null = null;
  for (const { at, ahead } of readChanges(folder, zoneId, from, to)) {
    if (ahead === last) continue; // only the abbreviation changed, not the clock
    last = ahead;
    if (ahead % 60 || (at ?? 0) % 60) throw new Error(`${zoneId} is not on a whole minute`);
    if (!offsets.includes(ahead / 60)) offsets.push(ahead / 60);
    index += offsets.indexOf(ahead / 60).toString(36);
    if (at === null) continue;
    gaps.push((at / 60 - previous).toString(36));
    previous = at / 60;
  }
  return [offsets.join(' '), index, gaps.join(' ')].join('|');
}

function readLinks(folder: string, names: Set<string>): string {
  const lines = REGIONS.split(' ').flatMap((region) =>
    readFileSync(join(folder, 'tz', region), 'utf8').split('\n'),
  );
  return lines
    .map((line) => line.match(/^L(?:ink)?\s+(\S+)\s+(\S+)/))
    .filter((match) => match !== null)
    .map(([, target = '', name = '']) => {
      if (!names.has(target) || !names.has(name)) throw new Error(`loose link ${name}`);
      return `${name}=${target}`;
    })
    .sort()
    .join(' ');
}

function build(folder: string, release: string, checked: string, from: number, to: number) {
  const byClock = new Map<string, string[]>();
  const names = listZones(join(folder, 'zoneinfo')).sort();
  for (const name of names) {
    const packed = pack(folder, name, from, to);
    byClock.set(packed, [...(byClock.get(packed) ?? []), name]);
  }
  const zones = [...byClock].map(([packed, same]) => `${same.join(' ')}|${packed}`);
  const links = readLinks(folder, new Set(names));
  return { release, checked, from, to, zones, links } satisfies ZoneTable;
}

function readCurrent(): ZoneTable | null {
  try {
    return JSON.parse(readFileSync(options.out, 'utf8'));
  } catch {
    return null;
  }
}

function assertNothingLost(before: ZoneTable, after: ZoneTable): void {
  const namesOf = (table: ZoneTable) =>
    table.zones.flatMap((row) => row.slice(0, row.indexOf('|')).split(' '));
  const kept = new Set(namesOf(after));
  const lost = namesOf(before).filter((name) => !kept.has(name));
  if (lost.length) throw new Error(`the new table lost ${lost.join(', ')}`);
}

const now = new Date();
const today = now.toISOString().slice(0, 10);
const current = readCurrent();
const release = (await download('tzdb/version')).toString().trim();
if (!/^20\d\d[a-z]+$/.test(release)) throw new Error(`strange release name: ${release}`);

const age = current ? (Date.parse(today) - Date.parse(current.checked)) / DAY : Infinity;
if (!options.force && current?.release === release && age < REFRESH_DAYS) {
  console.log(`${release} is still the newest, last checked on ${current.checked}`);
} else {
  const folder = await compile(release);
  const from = Number(options.from ?? now.getUTCFullYear() - 10);
  const table = build(folder, release, today, from, now.getUTCFullYear() + 21);
  if (current) assertNothingLost(current, table);
  // As Biome would write it, or the lint would refuse every new table.
  writeFileSync(options.out, `${JSON.stringify(table, null, 2)}\n`);
  rmSync(folder, { recursive: true });
  console.log(`${release}: ${table.zones.length} clocks, ${table.links.split(' ').length} links`);
}
