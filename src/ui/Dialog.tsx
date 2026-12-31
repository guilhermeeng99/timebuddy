import { X } from 'lucide-react';
import { type ReactNode, useId, useLayoutEffect, useRef } from 'react';
import { text } from '../text/app';
import { IconButton } from './controls';
import { leave } from './motion';
import { useLeaving } from './use-leaving';

/** The browser takes its backdrop away at once, so one of ours fades in its place. */
function liftTheVeil(): void {
  const veil = document.createElement('div');
  veil.className = 'veil';
  leave(veil, document.body, { style: {} }, { opacity: 0 });
}

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * The browser's own dialog: it keeps the focus inside, closes with Esc and gives the
 * focus back. On a phone it rises from the bottom.
 */
export function Dialog({ title, onClose, children }: DialogProps) {
  const titleId = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  // Before the closing below: a dialog that is closed has no place on the screen.
  useLeaving(ref, { opacity: 0, translate: '0 48px', scale: 0.95 }, liftTheVeil);

  // Before the element leaves the page, or the browser has nowhere to return the focus.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the click is on the backdrop, and Esc does the same
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="dialog"
      // React's strict mode opens it twice, and the first close arrives late.
      onClose={() => ref.current?.open || onClose()}
      // Closing is left to React, because the browser would hide it before it can be seen going.
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      // Selecting text can begin in a field and end out here, and that is no goodbye.
      onPointerDown={(event) => {
        pressedOutside.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && pressedOutside.current) onClose();
      }}
    >
      <div className="grid grid-cols-1 gap-5 px-5 pb-5 sm:px-6 sm:pb-6">
        {/* Stays in sight, so a long panel on a phone always shows the way out. */}
        <div className="sticky top-0 z-10 -mx-5 -mb-2 flex items-start justify-between gap-3 bg-surface px-5 pt-5 pb-2 sm:-mx-6 sm:px-6 sm:pt-6">
          <h2 id={titleId} className="pt-1.5 font-bold text-2xl leading-tight tracking-tight">
            {title}
          </h2>
          <IconButton label={text.close} className="-mt-1 -mr-2" onClick={onClose}>
            <X aria-hidden />
          </IconButton>
        </div>
        {children}
      </div>
    </dialog>
  );
}
