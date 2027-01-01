import { ChevronDown, GripVertical, House } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import type { SavedCity } from '../board/board';
import { text } from '../text/app';
import { LINES } from './flip';
import { ZoneLevel } from './Level';
import { isStill } from './motion';
import { useServices } from './services';
import { HOME_MARK, useArrange, useMakeHome } from './use-arrange';

interface LineProps {
  city: SavedCity;
  name: string;
}

const STEPS: Record<string, number> = { ArrowUp: -1, ArrowDown: 1 };

/**
 * How good the hour is in a city, and what its line is lifted by. reorder.ts follows the drag, and the
 * arrows do the same one place at a time. A plain click opens the city, which has buttons for it too.
 */
export function Grip({ city, name, place }: LineProps & { place: number }) {
  const { view } = useServices();
  const arrange = useArrange();
  const step = (event: KeyboardEvent<HTMLElement>) => {
    const by = STEPS[event.key];
    if (!by || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (place + by < 0 || !arrange(city.key, place + by)) return;
    const line = event.currentTarget.closest<HTMLElement>(LINES);
    // While the key is held there is no time to glide: the line would run ahead of the page.
    if (line) requestAnimationFrame(() => keepInSight(line, event.repeat || isStill()));
  };
  return (
    <button
      type="button"
      className="board-grip"
      aria-label={text.board.move(name)}
      onKeyDown={step}
      onClick={() => view.setState({ panel: { kind: 'city', key: city.key } })}
    >
      <GripVertical size={16} aria-hidden />
      <ZoneLevel zoneId={city.zoneId} />
    </button>
  );
}

/** What the page leaves free around a line, for the notice at its foot too. */
const AROUND = 80;

/** Scrolls the page along with a line. It is still travelling, so its place counts and not where it is seen. */
function keepInSight(line: HTMLElement, isAtOnce: boolean): void {
  const top = (line.offsetParent?.getBoundingClientRect().top ?? 0) + line.offsetTop;
  const over = Math.min(0, top - AROUND);
  const under = Math.max(0, top + line.offsetHeight + AROUND - innerHeight);
  if (over || under) scrollBy({ top: over || under, behavior: isAtOnce ? 'instant' : 'smooth' });
}

/** Says which line is the person's own city, and is where another one is chosen. */
export function HomeMark({ name }: { name: string }) {
  const { view } = useServices();
  return (
    <button
      type="button"
      id={HOME_MARK}
      className="home-mark press"
      aria-label={text.board.changeHome(name)}
      onClick={() => view.setState({ panel: { kind: 'home' } })}
    >
      {text.board.home}
      <ChevronDown size={13} strokeWidth={2.6} aria-hidden />
    </button>
  );
}

/** Makes this the person's own city in one click. A finger finds it in the panel instead. */
export function MakeHome({ city, name }: LineProps) {
  const makeHome = useMakeHome();
  return (
    <button
      type="button"
      className="make-home press"
      aria-label={text.board.makeHome(name)}
      title={text.board.makeHome(name)}
      // By the second click of a double one, another line and its house are under the mouse.
      onClick={({ detail }) => detail > 1 || makeHome(city)}
    >
      <House size={17} aria-hidden />
    </button>
  );
}
