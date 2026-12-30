/**
 * Moves the focus once React has drawn what an action brought. For when the button that
 * had it goes away: otherwise somebody on a keyboard starts over from the top.
 */
export const focusLater = (id: string): void => {
  requestAnimationFrame(() => {
    const element = document.getElementById(id);
    element?.focus({ preventScroll: true });
    element?.scrollIntoView({ block: 'nearest' });
  });
};
