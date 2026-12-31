import { type ReactNode, useId, useState } from 'react';
import { Button } from './controls';
import { usePanelText } from './panel-text';

interface QuestionProps {
  title: string;
  children: ReactNode;
  confirm: string;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

/** Asks in place, before something that cannot be undone. */
export function Question({ title, children, confirm, onConfirm, onCancel }: QuestionProps) {
  const text = usePanelText();
  const titleId = useId();
  const [isBusy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    await onConfirm();
    setBusy(false);
  };
  // Marked as disabled, and not disabled: that would take the focus away from the button.
  return (
    <fieldset
      aria-labelledby={titleId}
      className="rounded-3xl bg-canvas p-4 [&_button]:scroll-my-8"
    >
      <h4 id={titleId} className="font-bold">
        {title}
      </h4>
      <div className="mt-1 mb-3 grid gap-1">{children}</div>
      <div className="flex flex-wrap gap-2.5">
        <Button look="solid" aria-disabled={isBusy} onClick={() => !isBusy && void go()}>
          {isBusy ? text.account.working : confirm}
        </Button>
        <Button autoFocus aria-disabled={isBusy} onClick={() => !isBusy && onCancel()}>
          {text.cancel}
        </Button>
      </div>
    </fieldset>
  );
}
