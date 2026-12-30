import { savedName } from '../board/board';
import { rowId } from './CityLabel';
import { Button } from './controls';
import { focusLater } from './focus-later';
import { usePanelText } from './panel-text';
import { useAccount, useBoard, useLanguage, useServices } from './services';

/** Cities that were only on this browser when the person signed in. */
export function Leftovers() {
  const text = usePanelText();
  const language = useLanguage();
  const { account, view } = useServices();
  const { home } = useBoard();
  const { leftovers } = useAccount();
  const [first] = leftovers;
  if (!first) return null;
  // Both answers take this box away, with the button that had the focus.
  const add = () => {
    account.addLeftovers();
    if (!account.getState().leftovers.length) return focusLater(rowId(first.key));
    view.setState({ notice: { text: text.notice.problem.full() } });
  };
  const dismiss = () => {
    account.dismissLeftovers();
    focusLater(rowId(home.key));
  };
  return (
    <div className="grid gap-3 rounded-3xl border border-line bg-surface p-5">
      <p>{text.account.leftovers(leftovers.map((city) => savedName(city, language)))}</p>
      <div className="flex flex-wrap gap-2.5">
        <Button look="solid" onClick={add}>
          {text.account.addLeftovers}
        </Button>
        <Button onClick={dismiss}>{text.account.dismissLeftovers}</Button>
      </div>
    </div>
  );
}
