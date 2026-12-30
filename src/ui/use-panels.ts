import { useEffect, useState } from 'react';
import { useServices, useText } from './services';

type Panels = typeof import('./panels');

/** Before anybody asks, so the first click does not wait and going offline is fine. */
const HEAD_START = 1500;

/**
 * The part of the screen that arrives after the board: nobody needs it to read the
 * hours. When it cannot arrive (no connection, or a newer version was published over
 * this one) the board stays, and the person hears what to do.
 */
export function usePanels(isNeeded: boolean): Panels | null {
  const { view } = useServices();
  const { notLoaded } = useText().notice;
  const [panels, setPanels] = useState<Panels | null>(null);
  useEffect(() => {
    if (panels) return;
    const load = async () => {
      try {
        setPanels(await import('./panels'));
      } catch {
        if (isNeeded) view.setState({ panel: null, notice: { text: notLoaded } });
      }
    };
    const timer = setTimeout(load, isNeeded ? 0 : HEAD_START);
    return () => clearTimeout(timer);
  }, [panels, isNeeded, view, notLoaded]);
  return panels;
}
