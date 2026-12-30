import { savedName } from '../board/board';
import { Button } from './controls';
import { usePanelText } from './panel-text';
import { useAccount, useLanguage, useServices } from './services';

/** Cities that were only on this browser when the person signed in. */
export function Leftovers() {
  const text = usePanelText();
  const language = useLanguage();
  const { account, view } = useServices();
  const { leftovers } = useAccount();
  if (!leftovers.length) return null;
  const add = () => {
    account.addLeftovers();
    if (!account.getState().leftovers.length) return;
    view.setState({ notice: { text: text.notice.problem.full() } });
  };
  return (
    <div className="grid gap-3 rounded-3xl border border-line bg-surface p-5">
      <p>{text.account.leftovers(leftovers.map((city) => savedName(city, language)))}</p>
      <div className="flex flex-wrap gap-2.5">
        <Button look="solid" onClick={add}>
          {text.account.addLeftovers}
        </Button>
        <Button onClick={() => account.dismissLeftovers()}>{text.account.dismissLeftovers}</Button>
      </div>
    </div>
  );
}
