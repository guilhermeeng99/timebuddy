import {
  addCity,
  allCities,
  arrange,
  type Board,
  findCity,
  putBack,
  removeCity,
  type SavedCity,
  savedName,
  undoHome,
  whyNotAdd,
} from '../board/board';
import { text } from '../text/app';
import { burst } from './burst';
import { rowId } from './CityLabel';
import { focusLater } from './focus-later';
import { useServices } from './services';

/** The mark on the line of the person's own city. */
export const HOME_MARK = 'home-mark';
/** By then the line has reached the top. */
const ARRIVED = 380;

const nameOf = (city: SavedCity) => city.nickname ?? savedName(city);

/** Puts the focus on a line, or on the first one while a shared board hides it. */
function useFocusLine(): (key: string) => void {
  const { view } = useServices();
  return (key) => focusLater(rowId(view.getState().preview?.board.home.key ?? key));
}

/** Says that another city leads the board, with the way back, and makes something of it. */
function useNewHome() {
  const { board, view } = useServices();
  const focusLine = useFocusLine();
  return (home: SavedCity, back: (current: Board) => Board): void => {
    const undo = () => {
      board.change(back);
      focusLine(board.getState().board.home.key);
    };
    view.setState({
      notice: {
        text: text.notice.newHome(nameOf(home)),
        action: { label: text.notice.undo, run: undo },
      },
    });
    setTimeout(() => {
      const mark = document.getElementById(HOME_MARK);
      if (mark) burst(mark, '--action');
    }, ARRIVED);
  };
}

/**
 * Moves a line to another place, 0 being the first. What lands there becomes the person's
 * own city. False when nothing changed.
 */
export function useArrange(): (key: string, place: number) => boolean {
  const { board, view } = useServices();
  const sayNewHome = useNewHome();
  return (key, place) => {
    const before = board.getState().board;
    const after = arrange(before, key, place);
    if (after === before) {
      const wanted = putBack(before, key, place).home;
      if (wanted !== before.home) {
        view.setState({ notice: { text: text.notice.cannotLead(nameOf(wanted)) } });
      }
      return false;
    }
    board.change((current) => arrange(current, key, place));
    if (after.home.key !== before.home.key) {
      const from = allCities(before).findIndex((city) => city.key === key);
      sayNewHome(after.home, (current) => undoHome(current, before.home.key, key, from));
    } else view.setState(({ heard }) => ({ heard: tellPlace(after, key, heard) }));
    return true;
  };
}

/** "Tokyo: line 4 of 5." The same words twice in a row would not be read again. */
function tellPlace(board: Board, key: string, last: string): string {
  const lines = allCities(board);
  const at = lines.findIndex((city) => city.key === key);
  const said = text.board.moved(nameOf(lines[at] ?? board.home), at + 1, lines.length);
  return said === last ? `${said}\u00a0` : said;
}

/** Makes a city the person's own, whether or not it is on the board yet, and goes to it. */
export function useMakeHome(): (city: SavedCity) => void {
  const { board, view } = useServices();
  const sayNewHome = useNewHome();
  const focusLine = useFocusLine();
  return (city) => {
    const before = board.getState().board;
    if (before.home.key === city.key) return;
    const line = findCity(before, city.key);
    // The old home stays on the board, so a new city takes one more place.
    if (whyNotAdd(before, city.key) === 'full') {
      return view.setState({ notice: { text: text.notice.problem.full() } });
    }
    const from = allCities(before).findIndex(({ key }) => key === city.key);
    board.change((current) => arrange(addCity(current, city, 0), city.key, 0));
    sayNewHome(line ?? city, (current) =>
      line
        ? undoHome(current, before.home.key, city.key, from)
        : removeCity(putBack(current, before.home.key, 0), city.key),
    );
    focusLine(city.key);
  };
}
