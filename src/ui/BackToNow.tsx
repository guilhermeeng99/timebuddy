import { RotateCcw } from 'lucide-react';
import { useRef } from 'react';
import { text } from '../text/app';
import { Button } from './controls';
import { focusLater } from './focus-later';
import { HANDLE_ID } from './Ruler';
import { useChosen, useServices } from './services';
import { useLeaving } from './use-leaving';

/** The way out of a chosen hour. While the board follows the present it is not there. */
export const BackToNow = () => useChosen() !== null && <WayBack />;

function WayBack() {
  const { moment } = useServices();
  const button = useRef<HTMLButtonElement>(null);
  useLeaving(button, { opacity: 0, scale: 0.5 });
  const goBack = () => {
    moment.choose(null);
    // The button goes away with the click.
    focusLater(HANDLE_ID);
  };
  return (
    <Button
      ref={button}
      look="sky"
      id="back-to-now"
      className="pop shrink-0 whitespace-nowrap max-sm:w-[44px] max-sm:px-0"
      onClick={goBack}
    >
      <RotateCcw size={18} aria-hidden />
      <span className="max-sm:sr-only">{text.day.backToNow}</span>
    </Button>
  );
}
