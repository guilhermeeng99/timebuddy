import { flushSync } from 'react-dom';

/**
 * Moves the focus once React has drawn what an action brought. For when the button that
 * had it goes away: otherwise somebody on a keyboard starts over from the top.
 * `isFollowed` is false when the page should stay where it is.
 */
export const focusLater = (id: string, isFollowed = true): void => {
  // Right after the click and not in the next frame: by then somebody may be typing in the
  // box, and the key would go to whatever took the focus from it.
  queueMicrotask(() => {
    flushSync(() => undefined);
    const element = document.getElementById(id);
    element?.focus({ preventScroll: true });
    // This one waits its turn: the board first brings a chosen hour well into sight.
    if (isFollowed) requestAnimationFrame(() => element?.scrollIntoView({ block: 'nearest' }));
  });
};

/**
 * The same, for what goes away without a click. It moves nothing for somebody who is
 * already somewhere else, and never scrolls.
 */
export const focusIfLost = (id: string): void => {
  requestAnimationFrame(() => {
    if (document.activeElement !== document.body) return;
    document.getElementById(id)?.focus({ preventScroll: true });
  });
};
