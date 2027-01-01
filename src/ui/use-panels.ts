import { useEffect, useState } from 'react';
import { text } from '../text/app';
import { useServices } from './services';
import type { Panel } from './view';

type Panels = typeof import('./panels');

/** Before anybody asks, so the first click does not wait and going offline is fine. */
const HEAD_START = 1500;

/**
 * The part of the screen that arrives after the board: nobody needs it to read the
 * hours. When it cannot arrive (no connection, or a newer version was published over
 * this one) the board stays, the person hears what to do, and every panel they open
 * tries again. `hasPlace` is for what shows on the page without being asked for.
 */
export function usePanels(panel: Panel | null, hasPlace: boolean): Panels | null {
  const { view } = useServices();
  const [panels, setPanels] = useState<Panels | null>(null);
  const [hasFailed, setFailed] = useState(false);
  // What has its place on the page waits on its own, and once is enough to hear that it cannot come.
  const isAwaited = panel !== null || (hasPlace && !hasFailed);
  // biome-ignore lint/correctness/useExhaustiveDependencies: each panel is a new object, so opening one again, while it is still missing, runs this again
  useEffect(() => {
    if (panels) return;
    const load = async () => {
      try {
        setPanels(await import('./panels'));
      } catch {
        if (!isAwaited) return;
        setFailed(true);
        view.setState({ panel: null, notice: { text: text.notice.notLoaded } });
      }
    };
    const timer = setTimeout(load, isAwaited ? 0 : HEAD_START);
    return () => clearTimeout(timer);
  }, [panels, panel, isAwaited, view]);
  return panels;
}
