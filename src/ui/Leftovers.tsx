import { savedName } from '../board/board';
import { text } from '../text/app';
import { panelText } from '../text/panels';
import { rowId } from './CityLabel';
import { Button } from './controls';
import { focusLater } from './focus-later';
import { useAccount, useBoard, useServices, useView } from './services';

/** Cities that were only on this browser when the person signed in. */
export function Leftovers() {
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
    <div className="tile flex flex-wrap items-center justify-between gap-x-6 gap-y-4 p-5">
      <p className="font-semibold">
        {panelText.account.leftovers(leftovers.map((city) => savedName(city)))}
      </p>
      <div className="flex flex-wrap gap-2.5">
        <Button look="solid" onClick={add}>
          {panelText.account.addLeftovers}
        </Button>
        <Button onClick={dismiss}>{panelText.account.dismissLeftovers}</Button>
      </div>
    </div>
  );
}
