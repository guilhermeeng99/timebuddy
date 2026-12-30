import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { addCity, allCities, type Board, findCity } from '../board/board';
import { Button, IconButton } from './controls';
import { useOwnBoard, useServices, useText, useView } from './services';

const LASTS = 8000;

/** What just happened, with the way back when there is one. */
export function NoticeBar() {
  const text = useText();
  const { view } = useServices();
  const notice = useView((state) => state.notice);
  const [isHeld, setHeld] = useState(false);
  const close = () => view.setState({ notice: null });

  // It waits while somebody is reading it or has the focus on its button.
  useEffect(() => {
    if (!notice || isHeld) return;
    const timer = setTimeout(() => view.setState({ notice: null }), LASTS);
    return () => clearTimeout(timer);
  }, [notice, isHeld, view]);

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center p-4"
    >
      {notice && (
        // biome-ignore lint/a11y/noStaticElementInteractions: it only holds the timer while somebody reads
        <div
          className="pointer-events-auto flex max-w-xl items-center gap-2 rounded-3xl bg-ink py-1.5 pr-1.5 pl-5 text-canvas shadow-ink/25 shadow-lg"
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
        >
          <p className="py-2">{notice.text}</p>
          {notice.action && (
            <button
              type="button"
              className="min-h-11 shrink-0 rounded-full px-3 font-bold underline underline-offset-4 focus-visible:outline-canvas"
              onClick={() => {
                close();
                notice.action?.run();
              }}
            >
              {notice.action.label}
            </button>
          )}
          <IconButton label={text.close} className="focus-visible:outline-canvas" onClick={close}>
            <X size={18} aria-hidden />
          </IconButton>
        </div>
      )}
    </div>
  );
}

/** Lasts while the browser refuses to save: losing a board in silence is the worst case. */
export function UnsavedWarning() {
  const text = useText();
  if (!useOwnBoard().unsaved) return null;
  return (
    <p role="alert" className="rounded-3xl border-[1.5px] border-control bg-surface px-5 py-3">
      {text.notice.unsaved}
    </p>
  );
}

/** Says whose board this is, and that the person's own is safe. */
export function PreviewBanner() {
  const text = useText();
  const { view } = useServices();
  const preview = useView((state) => state.preview);
  const save = useSavePreview();
  const leave = () => view.setState({ preview: null, visitor: null });
  if (!preview) return null;
  return (
    <section
      aria-label={text.preview.title}
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-3xl border border-line bg-surface p-5"
    >
      <div>
        <h2 className="font-bold text-lg leading-snug">{text.preview.title}</h2>
        <p className="text-ink-soft">{text.preview.body}</p>
      </div>
      <div className="flex flex-wrap gap-2.5">
        <Button
          look="solid"
          onClick={() => {
            save(preview.board);
            leave();
          }}
        >
          {text.preview.save}
        </Button>
        <Button onClick={leave}>{text.preview.leave}</Button>
      </div>
    </section>
  );
}

/** Adds the shared cities that are missing. The person's own home stays home. */
function useSavePreview() {
  const { board, view } = useServices();
  const text = useText();
  return (shared: Board) => {
    const before = board.getState().board;
    const missing = allCities(shared).filter(({ key }) => !findCity(before, key));
    board.change((current) => missing.reduce((grown, city) => addCity(grown, city), current));
    const count = board.getState().board.cities.length - before.cities.length;
    const isFull = count < missing.length;
    const said = count ? text.notice.savedShared(count) : text.notice.nothingNew;
    view.setState({ notice: { text: isFull ? text.notice.problem.full() : said } });
  };
}
