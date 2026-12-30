// Everything the app needs to know about time zones. Input: tz.json built from IANA.
export type TzData = { release: string; from: number; to: number; zones: string[] };
export type Change = { at: number; before: number; after: number };           // at = UTC ms, offsets in minutes
type Zone = { at: number[]; off: number[]; dst: boolean[]; all: number[]; canonical: string };
const MIN = 60_000;

export function createTz(data: TzData) {
  const min = Date.UTC(data.from, 0, 1), max = Date.UTC(data.to, 0, 1);
  const packed = new Map<string, string>(), zones = new Map<string, Zone>();
  for (const row of data.zones) for (const name of row.slice(0, row.indexOf('|')).split(' ')) packed.set(name, row);

  function zone(id: string): Zone {
    const hit = zones.get(id); if (hit) return hit;
    const row = packed.get(id); if (!row) throw new RangeError(`unknown zone ${id}`);
    const [names, types, index, deltas] = row.split('|');
    const parsed = types.split(' ').map(t => ({ off: parseInt(t, 10), dst: t.endsWith('*') }));
    const steps = [...index].map(c => parsed[parseInt(c, 36)]);
    let t = min / MIN;
    const z = { at: deltas ? deltas.split(' ').map(d => (t += parseInt(d, 36)) * MIN) : [], off: steps.map(s => s.off),
      dst: steps.map(s => s.dst), all: [...new Set(steps.map(s => s.off))], canonical: names.split(' ')[0] };
    zones.set(id, z); return z;
  }
  function segment(z: Zone, utc: number): number {                          // number of changes at or before utc
    if (!(utc >= min && utc < max)) throw new RangeError(`outside tz table ${data.from}-${data.to}`);
    let lo = 0, hi = z.at.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (z.at[mid] <= utc) lo = mid + 1; else hi = mid; }
    return lo;
  }
  const offsetAt = (id: string, utc: number) => { const z = zone(id); return z.off[segment(z, utc)]; };
  const isDst = (id: string, utc: number) => { const z = zone(id); return z.dst[segment(z, utc)]; };

  /** Every instant whose wall clock in `id` reads `wall` (fields packed with Date.UTC): 0 in a gap, 2 in an overlap. */
  const instantsFor = (id: string, wall: number): number[] => zone(id).all.map(o => ({ o, utc: wall - o * MIN }))
    .filter(c => offsetAt(id, c.utc) === c.o).map(c => c.utc).sort((a, b) => a - b);

  /** Changes of the clock (not of the name) with start <= at < end. */
  function changes(id: string, start: number, end: number): Change[] {
    const z = zone(id);
    return z.at.map((at, i) => ({ at, before: z.off[i], after: z.off[i + 1] })).filter(c => c.at >= start && c.at < end && c.before !== c.after);
  }
  /** One answer plus how it was reached: a gap shifts forward by its own width, an overlap takes the first. */
  function resolve(id: string, wall: number) {
    const hits = instantsFor(id, wall);
    if (hits.length) return { utc: hits[0], later: hits[1] ?? null, shift: 0 };
    const gap = changes(id, wall - 2880 * MIN, wall + 2880 * MIN).find(c => wall >= c.at + c.before * MIN && wall < c.at + c.after * MIN)!;
    return { utc: wall - gap.before * MIN, later: null, shift: gap.after - gap.before };
  }
  /** Real hours of one local calendar day; [] for a date the zone skipped. */
  function hoursOfDay(id: string, y: number, m: number, d: number): number[] {
    const start = resolve(id, Date.UTC(y, m - 1, d)).utc, end = resolve(id, Date.UTC(y, m - 1, d + 1)).utc, out: number[] = [];
    for (let t = start; t < end; t += 60 * MIN) out.push(t);
    return out;
  }
  return { release: data.release, has: (id: string) => packed.has(id), canonical: (id: string) => zone(id).canonical,
    offsetAt, isDst, instantsFor, resolve, changes, hoursOfDay };
}
