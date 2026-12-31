import type { Suggestion } from '../ask/suggest';
import { findCity, type SavedCity } from '../board/board';
import { text } from '../text/app';
import { dateLimits } from '../time/dates';
import { zones } from '../time/zone-table';
import type { Resolution } from '../time/zones';
import { rowId } from './CityLabel';
import { focusLater } from './focus-later';
import { HANDLE_ID } from './Ruler';
import { useBoard, useGridZone, useServices, useToday } from './services';
import { useAddCity } from './use-add-city';
import { useClockChangeNotice } from './use-clock-change-notice';

/** Does what a line under the box says. */
export function usePick(): (option: Suggestion) => void {
  const { moment, view } = useServices();
  const addCity = useAddCity();
  const showMoment = useShowMoment();
  return (option) => {
    if (option.kind === 'now') return moment.choose(null);
    if (option.kind === 'moment') return showMoment(option.city, option.moment);
    // "What time is it in Lisbon now", with another hour on the screen.
    if (option.now) moment.choose(null);
    if (option.kind === 'show') return focusLater(rowId(option.city.key));
    // Somebody else's board is not theirs to change, but they may still compare.
    if (view.getState().preview) {
      view.setState({ visitor: option.city });
      return focusLater(rowId(option.city.key));
    }
    addCity(option.city);
  };
}

function useShowMoment() {
  const { moment, view } = useServices();
  const board = useBoard();
  const gridZone = useGridZone();
  const today = useToday();
  const describe = useClockChangeNotice();
  return (city: SavedCity, resolved: Resolution) => {
    const { first, last } = dateLimits(zones, today);
    const isInReach =
      resolved.utcInstant >= zones.dayBounds(gridZone, first).start &&
      resolved.utcInstant < zones.dayBounds(gridZone, last).end;
    if (!isInReach) {
      return view.setState({ notice: { text: text.day.limit, about: moment.chosen() } });
    }
    moment.choose(resolved.utcInstant);
    const said = describe(city, resolved);
    view.setState({
      visitor: findCity(board, city.key) ? null : city,
      // With nothing to say, the "Undo" of a moment ago stays.
      ...(said && { notice: said }),
    });
    // On the handle, the arrows go on from there, and a phone puts its keyboard away.
    focusLater(HANDLE_ID);
  };
}
