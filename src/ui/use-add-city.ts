import { addCity, type SavedCity, savedName, whyNotAdd } from '../board/board';
import { useLanguage, useServices, useText } from './services';

/** Adds a city and tells the person how it went. */
export function useAddCity(): (city: SavedCity) => void {
  const { board, view } = useServices();
  const text = useText();
  const language = useLanguage();
  return (city) => {
    const name = savedName(city, language);
    const problem = whyNotAdd(board.getState().board, city.key);
    if (!problem) board.change((current) => addCity(current, city));
    const isVisitor = view.getState().visitor?.key === city.key;
    view.setState({
      notice: { text: problem ? text.notice.problem[problem](name) : text.notice.added(name) },
      ...(isVisitor && problem !== 'full' ? { visitor: null } : {}),
    });
  };
}
