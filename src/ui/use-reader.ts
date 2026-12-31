import { useEffect, useState } from 'react';
import { useServices, useText } from './services';

export type Reader = typeof import('../ask/answer');

/** Before anybody goes to the box, so the first letter does not wait. */
const HEAD_START = 1500;

/**
 * What understands the text in the box. Nobody needs it to read the hours, so it comes
 * after the board on its own, or with `load` as soon as somebody goes to the box. When it
 * cannot come the person hears what to do, and the next `load` tries again.
 */
export function useReader() {
  const { view } = useServices();
  const { notLoaded } = useText().notice;
  const [reader, setReader] = useState<Reader | null>(null);

  useEffect(() => {
    const fetchEarly = () => import('../ask/answer').then(setReader, () => {});
    const timer = setTimeout(fetchEarly, HEAD_START);
    return () => clearTimeout(timer);
  }, []);

  const load = async (): Promise<Reader | null> => {
    if (reader) return reader;
    try {
      const arrived = await import('../ask/answer');
      setReader(arrived);
      return arrived;
    } catch {
      view.setState({ notice: { text: notLoaded } });
      return null;
    }
  };
  return { reader, load };
}
