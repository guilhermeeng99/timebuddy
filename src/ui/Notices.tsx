import { X } from 'lucide-react';
import { type MouseEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { addCity, allCities, type Board, findCity, savedName } from '../board/board';
import { rowId } from './CityLabel';
import { Button, IconButton } from './controls';
import { focusLater } from './focus-later';
import { HANDLE_ID } from './Ruler';
import { useLanguage, useOwnBoard, useServices, useText, useView } from './services';
import type { Notice } from './view';

const LASTS = 8000;

/** Everything below the bar: a place for the focus where every key is left to the page. */
export const CONTENT_ID = 'content';

/** What just happened, with the way back when there is one. */
export function NoticeBar() {
  const text = useText();
  const { moment, view } = useServices();
  const notice = useView((state) => state.notice);
  // Which one, and not only "yes": a notice closed by a click goes away from under the
  // pointer, which then never leaves it, and the next one would stay for good.
  const [held, setHeld] = useState<Notice | null>(null);
  const isHeld = held === notice;
  const box = useRef<HTMLDivElement>(null);
  const close = () => view.setState({ notice: null });
  const closeByHand = ({ currentTarget, detail }: MouseEvent) => {
    close();
    // The button leaves with the notice, and the focus should not go with it.
    if (currentTarget !== document.activeElement) return;
    // The handle takes the arrows and Page Down to choose another hour. Somebody who clicked,
    // which is what a `detail` tells, would press them to scroll.
    if (detail === 0) focusLater(HANDLE_ID);
    else focusLater(CONTENT_ID, false);
  };

  // "Undo" may answer with another notice under the same button, which keeps the focus.
  useLayoutEffect(() => {
    if (notice && box.current?.contains(document.activeElement)) setHeld(notice);
  }, [notice]);

  // It waits while somebody is reading it or has the focus on its button.
  useEffect(() => {
    if (!notice || isHeld) return;
    const timer = setTimeout(() => view.setState({ notice: null }), LASTS);
    return () => clearTimeout(timer);
  }, [notice, isHeld, view]);

  useEffect(
    () =>
      moment.subscribe(() => {
        const about = view.getState().notice?.about;
        if (about !== undefined && about !== moment.chosen()) view.setState({ notice: null });
      }),
    [moment, view],
  );

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center p-4 max-[480px]:p-3"
    >
      {notice && (
        // biome-ignore lint/a11y/noStaticElementInteractions: it only holds the timer while somebody reads
        <div
          ref={box}
          // The border is only seen in forced colours, which have no background to show.
          // On a phone, a text that does not fit beside its button takes the whole width.
          className={`pointer-events-auto flex max-w-xl items-center rounded-3xl border border-transparent bg-ink py-1.5 pr-1.5 pl-5 text-canvas shadow-ink/25 shadow-lg ${notice.action ? 'gap-x-4 max-[480px]:flex-wrap' : 'gap-x-2'}`}
          onPointerEnter={() => setHeld(notice)}
          onPointerLeave={() => setHeld(null)}
          onFocus={() => setHeld(notice)}
          onBlur={() => setHeld(null)}
        >
          <p className="wrap-anywhere min-w-0 flex-auto py-2">{notice.text}</p>
          {/* Together, or the X alone would fall to a row of its own. */}
          <div className="flex shrink-0 grow items-center">
            {notice.action && (
              <button
                type="button"
                className="-ml-3 min-h-11 rounded-full px-3 font-bold underline underline-offset-4 focus-visible:outline-canvas"
                onClick={() => {
                  close();
                  notice.action?.run();
                }}
              >
                {notice.action.label}
              </button>
            )}
            <IconButton
              label={text.close}
              className="ml-auto focus-visible:outline-canvas"
              onClick={closeByHand}
            >
              <X size={18} aria-hidden />
            </IconButton>
          </div>
        </div>
      )}
    </div>
  );
}

/** Lasts while the browser refuses to save: losing a board in silence is the worst case. */
export function UnsavedWarning() {
  const text = useText();
  const { board } = useServices();
  const { unsaved, untouched } = useOwnBoard();
  if (!unsaved && (untouched || !board.isTemporary)) return null;
  return (
    <p role="alert" className="rounded-3xl border-[1.5px] border-control bg-surface px-5 py-3">
      {text.notice.unsaved}
    </p>
  );
}

/** Says whose board this is, and that the person's own is safe. */
export function PreviewBanner() {
  const text = useText();
  const { board, view } = useServices();
  const preview = useView((state) => state.preview);
  const save = useSavePreview();
  const leave = () => {
    view.setState({ preview: null, visitor: null });
    focusLater(rowId(board.getState().board.home.key));
  };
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
            if (save(preview.board)) leave();
          }}
        >
          {text.preview.save}
        </Button>
        <Button onClick={leave}>{text.preview.leave}</Button>
      </div>
    </section>
  );
}

/**
 * Adds the shared cities that are missing. The person's own home stays home. The answer
 * is false when some did not fit: the preview then stays, or they would be gone.
 */
function useSavePreview() {
  const { board, view } = useServices();
  const text = useText();
  const language = useLanguage();
  return (shared: Board): boolean => {
    const before = board.getState().board;
    const missing = allCities(shared).filter(({ key }) => !findCity(before, key));
    board.change((current) => missing.reduce((grown, city) => addCity(grown, city), current));
    const after = board.getState().board;
    const left = missing.filter(({ key }) => !findCity(after, key));
    const count = missing.length - left.length;
    const said = [
      count > 0 && text.notice.savedShared(count),
      left.length > 0 && text.notice.noRoom(left.map((city) => savedName(city, language))),
      !missing.length && text.notice.nothingNew,
    ];
    view.setState({ notice: { text: said.filter(Boolean).join(' ') } });
    return !left.length;
  };
}
