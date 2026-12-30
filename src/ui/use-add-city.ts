import { addCity, type SavedCity, savedName, whyNotAdd } from '../board/board';
import { rowId } from './CityLabel';
import { focusLater } from './focus-later';
import { useLanguage, useServices, useText } from './services';

/**
 * Adds a city and tells the person how it went. `isLeaving` is for a button that goes
 * away with the click: the focus moves on to the new line.
 */
export function useAddCity(): (city: SavedCity, isLeaving?: boolean) => void {
  const { board, view } = useServices();
  const text = useText();
  const language = useLanguage();
  return (city, isLeaving = false) => {
    const name = savedName(city, language);
    const problem = whyNotAdd(board.getState().board, city.key);
    if (!problem) board.change((current) => addCity(current, city));
    const isThere = problem !== 'full';
    if (isLeaving && isThere) focusLater(rowId(city.key));
    const isVisitor = view.getState().visitor?.key === city.key;
    view.setState({
      notice: { text: problem ? text.notice.problem[problem](name) : text.notice.added(name) },
      ...(isVisitor && isThere ? { visitor: null } : {}),
    });
  };
}
