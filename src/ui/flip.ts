import { leave, play } from './motion';

interface Seen {
  row: HTMLElement;
  top: number;
  left: number;
  width: number;
}

/** A line that can change places, by its city. The one of a visitor is not part of them. */
export const LINES = '[data-line]';

const linesOf = (board: HTMLElement) => [...board.querySelectorAll<HTMLElement>(LINES)];
const keyOf = (row: HTMLElement) => row.dataset.line ?? '';

export type Flip = ReturnType<typeof createFlip>;

/**
 * Makes the lines travel to their new places, whatever moved them: a drag, another home
 * city, an undo or another device. `look` notes where they are seen before the change, and
 * `settle` plays the way once React has put them where they belong.
 */
export function createFlip(board: HTMLElement) {
  let seen: Map<string, Seen> | null = null;
  /** The line that a hand has just let go. */
  let dropped: string | null = null;

  function look(letGo?: string): void {
    dropped = letGo ?? dropped;
    const { top } = board.getBoundingClientRect();
    seen = new Map(
      linesOf(board).map((row) => [
        keyOf(row),
        {
          row,
          top: row.getBoundingClientRect().top - top,
          left: row.offsetLeft,
          width: row.offsetWidth,
        },
      ]),
    );
    // Good for the change that follows, and wrong once the page has scrolled or grown.
    requestAnimationFrame(() => (seen = null));
  }

  function settle(): void {
    const before = seen;
    const moved = dropped;
    seen = null;
    dropped = null;
    const rows = linesOf(board);
    // None of them stayed, so this is another board and not a new order.
    if (!before || !rows.some((row) => before.has(keyOf(row)))) return;
    slide(rows, before, moved);
    const now = new Set(rows.map(keyOf));
    const gone = [...before].filter(([key]) => !now.has(key));
    const [only] = gone;
    if (only && gone.length === 1) fade(board, only[1]);
  }

  return { look, settle };
}

function slide(rows: HTMLElement[], before: Map<string, Seen>, moved: string | null): void {
  const ways = rows.map((row) => {
    const was = before.get(keyOf(row));
    return { row, way: was ? was.top - row.offsetTop : null };
  });
  const longest = Math.max(...ways.map(({ way }) => Math.abs(way ?? 0)));
  for (const { row, way } of ways) {
    if (way === null) arrive(row);
    else if (Math.abs(way) >= 1) {
      travel(row, way, moved ? keyOf(row) === moved : Math.abs(way) === longest);
    }
  }
}

/** The one that was moved passes over the others. Without a hand, it is the one that goes furthest. */
function travel(row: HTMLElement, way: number, isMoved: boolean): void {
  const zIndex = isMoved ? 4 : 2;
  play(
    row,
    [
      { translate: `0 ${way}px`, zIndex },
      { translate: '0 0', zIndex },
    ],
    { curve: 'glide' },
  );
}

const arrive = (row: HTMLElement) =>
  play(row, [
    { opacity: 0, translate: '0 -18px', scale: 0.97 },
    { opacity: 1, translate: '0 0', scale: 1 },
  ]);

const fade = (board: HTMLElement, { row, top, left, width }: Seen) =>
  leave(
    row,
    board,
    { style: { position: 'absolute', top: `${top}px`, left: `${left}px`, width: `${width}px` } },
    { opacity: 0, scale: 0.94, translate: '32px 0' },
  );
