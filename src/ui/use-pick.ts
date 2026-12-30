import type { Suggestion } from '../ask/suggest';
import { findCity, type SavedCity, savedName } from '../board/board';
import { dateLimits } from '../time/dates';
import { formatClock } from '../time/format';
import { zones } from '../time/zone-table';
import type { Resolution } from '../time/zones';
import { rowId } from './CityLabel';
import { HANDLE_ID } from './Ruler';
import {
  useBoard,
  useGridZone,
  useLanguage,
  usePreferences,
  useServices,
  useText,
  useToday,
} from './services';
import { useAddCity } from './use-add-city';

/** After React has drawn what the choice brought. */
const focusLater = (id: string) =>
  requestAnimationFrame(() => {
    const element = document.getElementById(id);
    element?.focus({ preventScroll: true });
    element?.scrollIntoView({ block: 'nearest' });
  });

/** Does what a line under the box says. */
export function usePick(): (option: Suggestion) => void {
  const { moment, view } = useServices();
  const addCity = useAddCity();
  const showMoment = useShowMoment();
  return (option) => {
    if (option.kind === 'now') return moment.choose(null);
    if (option.kind === 'moment') return showMoment(option.city, option.moment);
    if (option.kind === 'show') return focusLater(rowId(option.city.key));
    // Somebody else's board is not theirs to change, but they may still compare.
    if (view.getState().preview) return view.setState({ visitor: option.city });
    addCity(option.city);
  };
}

function useShowMoment() {
  const { moment, view } = useServices();
  const text = useText();
  const board = useBoard();
  const gridZone = useGridZone();
  const today = useToday();
  const describe = useClockChangeNotice();
  return (city: SavedCity, resolved: Resolution) => {
    const { first, last } = dateLimits(zones, today);
    const isInReach =
      resolved.utcInstant >= zones.dayBounds(gridZone, first).start &&
      resolved.utcInstant < zones.dayBounds(gridZone, last).end;
    if (!isInReach) return view.setState({ notice: { text: text.day.limit } });
    moment.choose(resolved.utcInstant);
    view.setState({
      notice: describe(city, resolved),
      visitor: findCity(board, city.key) ? null : city,
    });
    // On the handle, the arrows go on from there, and a phone puts its keyboard away.
    focusLater(HANDLE_ID);
  };
}

/** A time the clock jumped over, or went through twice, needs a word (rule 3). */
function useClockChangeNotice() {
  const { moment } = useServices();
  const text = useText();
  const language = useLanguage();
  const { clock } = usePreferences();
  return (city: SavedCity, { utcInstant, later, skippedMinutes }: Resolution) => {
    const name = savedName(city, language);
    const timeAt = (instant: number) => formatClock(zones.localAt(city.zoneId, instant), clock);
    if (later !== null) {
      const action = { label: text.board.seeSecond, run: () => moment.choose(later) };
      return { text: text.board.twice(timeAt(utcInstant), name), action };
    }
    if (!skippedMinutes) return null;
    const { hour, minute, second } = zones.localAt(city.zoneId, utcInstant);
    const minutes = hour * 60 + minute - skippedMinutes;
    const asked = { hour: Math.floor(minutes / 60), minute: ((minutes % 60) + 60) % 60, second };
    return { text: text.board.skipped(formatClock(asked, clock), name) };
  };
}
