/** Where a line of the board stands on the page, before anything moves. */
export interface Line {
  top: number;
  height: number;
}

const middle = ({ top, height }: Line) => top + height / 2;

/**
 * The place a lifted line would land on, after being dragged `dy` pixels. It takes the
 * place of a neighbour once its edge has passed the neighbour's middle, so lines of
 * different heights change places as soon as it looks right.
 *
 * ```ts
 * landing([{ top: 0, height: 60 }, { top: 60, height: 60 }], 0, 40); // 1
 * ```
 */
export function landing(lines: readonly Line[], from: number, dy: number): number {
  const lifted = lines[from];
  if (!lifted) return from;
  const top = lifted.top + dy;
  const bottom = top + lifted.height;
  const passedBelow = lines.filter((line, i) => i > from && bottom > middle(line)).length;
  const passedAbove = lines.filter((line, i) => i < from && top < middle(line)).length;
  return from + passedBelow - passedAbove;
}

/** How far line `i` steps aside to leave room for the lifted one at `to`. */
export function stepAside(lines: readonly Line[], from: number, to: number, i: number): number {
  const room = lines[from]?.height ?? 0;
  if (i > from && i <= to) return -room;
  if (i < from && i >= to) return room;
  return 0;
}

/**
 * As far as a line goes past the ends of the board, however hard it is pulled: less than
 * the margin that the board has below them, or the line would be cut.
 */
const ELASTIC = 12;

/** Inside the board the line follows the pointer. Past the ends it holds back, like rubber. */
export function resist(lines: readonly Line[], from: number, dy: number): number {
  const [first, last, lifted] = [lines[0], lines.at(-1), lines[from]];
  if (!first || !last || !lifted) return 0;
  const highest = first.top - lifted.top;
  const lowest = last.top + last.height - (lifted.top + lifted.height);
  const inside = Math.min(lowest, Math.max(highest, dy));
  const past = dy - inside;
  return inside + Math.sign(past) * ELASTIC * (1 - Math.exp(-Math.abs(past) / ELASTIC));
}
