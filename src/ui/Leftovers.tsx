import { savedName } from '../board/board';
import { rowId } from './CityLabel';
import { Button } from './controls';
import { focusLater } from './focus-later';
import { usePanelText } from './panel-text';
import { useAccount, useBoard, useLanguage, useServices, useView } from './services';

/** Cities that were only on this browser when the person signed in. */
export function Leftovers() {
  const text = usePanelText();
  const language = useLanguage();
  const { account, view } = useServices();
  const { home } = useBoard();
  const { leftovers } = useAccount();
  const isPreview = useView((state) => state.preview !== null);
  const [first] = leftovers;
  if (!first) return null;
  // Both answers take this box away, with the button that had the focus.
  const say = (said: string) => {
    // The settings have this box too, and would cover the notice. Closing them also takes
    // back a question about signing out, or it would be there the next time.
    if (view.getState().panel) account.stay();
    view.setState({ panel: null, notice: { text: said } });
  };
  const add = () => {
    account.addLeftovers();
    if (account.getState().leftovers.length) return say(text.notice.problem.full());
    if (!isPreview) return focusLater(rowId(first.key));
    // Somebody else's board is on the screen, so the new lines are not there to be seen.
    say(text.notice.savedShared(leftovers.length));
    focusLater(rowId(home.key));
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
