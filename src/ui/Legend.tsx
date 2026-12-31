import { text } from '../text/app';
import type { HourBand } from '../time/band';

const BANDS: HourBand[] = ['work', 'edge', 'off', 'night'];

/** What the size of a dot means. Screen readers hear it on each hour instead. */
export function Legend() {
  return (
    <ul
      aria-hidden
      className="board-legend flex flex-wrap items-center gap-x-6 gap-y-2 px-1 text-ink-soft text-sm"
    >
      {BANDS.map((band) => (
        <li key={band} className="flex items-center gap-2">
          <span className={`board-dot board-dot-${band}`} />
          {text.board.band[band]}
        </li>
      ))}
      <li className="flex items-center gap-2">
        <span className="h-4 w-7 rounded-md bg-shared-hour" />
        {text.board.shared}
      </li>
    </ul>
  );
}
