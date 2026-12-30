/**
 * Moves the focus once React has drawn what an action brought. For when the button that
 * had it goes away: otherwise somebody on a keyboard starts over from the top.
 * `isFollowed` is false when the page should stay where it is.
 */
export const focusLater = (id: string, isFollowed = true): void => {
  requestAnimationFrame(() => {
    const element = document.getElementById(id);
    element?.focus({ preventScroll: true });
    if (isFollowed) element?.scrollIntoView({ block: 'nearest' });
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
