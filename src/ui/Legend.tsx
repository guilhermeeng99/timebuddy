import { text } from '../text/app';
import type { HourBand } from '../time/band';
import { Level } from './Level';

const BANDS: HourBand[] = ['work', 'edge', 'off', 'night'];

/** What the height and the colour of a bar mean. Screen readers hear it on each hour instead. */
export function Legend() {
  return (
    <ul
      aria-hidden
      className="board-legend mt-2 flex flex-wrap items-center gap-x-6 gap-y-2.5 px-3 font-medium text-ink-soft text-sm"
    >
      {BANDS.map((band) => (
        <li key={band} className="flex items-center gap-2">
          <Level band={band} />
          {text.board.band[band]}
        </li>
      ))}
      <li className="flex items-center gap-2">
        <span className="h-7 w-3 rounded-[4px] bg-shared-hour" />
        {text.board.shared}
      </li>
    </ul>
  );
}
