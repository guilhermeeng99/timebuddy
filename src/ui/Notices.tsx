import { X } from 'lucide-react';
import {
  type MouseEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { addCity, allCities, type Board, findCity, savedName } from '../board/board';
import { text } from '../text/app';
import { rowId } from './CityLabel';
import { Button, IconButton } from './controls';
import { focusLater } from './focus-later';
import { play } from './motion';
import { HANDLE_ID } from './Ruler';
import { useOwnBoard, useServices, useView } from './services';
import { useLeaving } from './use-leaving';
import type { Notice } from './view';

const LASTS = 8000;

/** Everything below the bar: a place for the focus where every key is left to the page. */
export const CONTENT_ID = 'content';

/** What just happened, with the way back when there is one. */
export function NoticeBar() {
  const { moment, view } = useServices();
  const notice = useView((state) => state.notice);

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
      {notice && <NoticeCard notice={notice} />}
    </div>
  );
}

function NoticeCard({ notice }: { notice: Notice }) {
  const { view } = useServices();
  const box = useRef<HTMLDivElement>(null);
  const hold = useHold(notice, box);
  useLeaving(box, { opacity: 0, translate: '0 36px', scale: 0.94 });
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
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: it only holds the timer while somebody reads
    <div
      ref={box}
      // The border is only seen in forced colours, which have no background to show.
      // On a phone, a text that does not fit beside its button takes the whole width.
      className={`pointer-events-auto flex max-w-xl items-center rounded-3xl border border-transparent bg-ink py-1.5 pr-1.5 pl-5 text-canvas shadow-ink/25 shadow-lg ${notice.action ? 'gap-x-4 max-[480px]:flex-wrap' : 'gap-x-2'}`}
      onPointerEnter={() => hold(true)}
      onPointerLeave={() => hold(false)}
      onFocus={() => hold(true)}
      onBlur={() => hold(false)}
    >
      <p className="wrap-anywhere min-w-0 flex-auto py-2">{notice.text}</p>
      {/* Together, or the X alone would fall to a row of its own. */}
      <div className="flex shrink-0 grow items-center">
        {notice.action && (
          <button
            type="button"
            className="press -ml-3 min-h-11 rounded-full px-3 font-bold underline underline-offset-4 focus-visible:outline-canvas"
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
  );
}

/**
 * Takes a notice away after its time, unless somebody is reading it or has the focus on its
 * button. Gives what holds it and lets it go.
 */
function useHold(notice: Notice, box: RefObject<HTMLElement | null>) {
  const { view } = useServices();
  // Which one, and not only "yes": the next notice may come under the same pointer.
  const [held, setHeld] = useState<Notice | null>(null);
  const isHeld = held === notice;

  useLayoutEffect(() => {
    if (!box.current) return;
    // "Undo" may answer with another notice under the same button, which keeps the focus.
    if (box.current.contains(document.activeElement)) setHeld(notice);
    play(box.current, [{ opacity: 0, translate: '0 44px', scale: 0.9 }, {}]);
  }, [notice, box]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: each notice has the whole time to itself
  useEffect(() => {
    if (isHeld) return;
    const timer = setTimeout(() => view.setState({ notice: null }), LASTS);
    return () => clearTimeout(timer);
  }, [notice, isHeld, view]);

  return (isOn: boolean) => setHeld(isOn ? notice : null);
}

/** Lasts while the browser refuses to save: losing a board in silence is the worst case. */
export function UnsavedWarning() {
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
  return (shared: Board): boolean => {
    const before = board.getState().board;
    const missing = allCities(shared).filter(({ key }) => !findCity(before, key));
    board.change((current) => missing.reduce((grown, city) => addCity(grown, city), current));
    const after = board.getState().board;
    const left = missing.filter(({ key }) => !findCity(after, key));
    const count = missing.length - left.length;
    const said = [
      count > 0 && text.notice.savedShared(count),
      left.length > 0 && text.notice.noRoom(left.map((city) => savedName(city))),
      !missing.length && text.notice.nothingNew,
    ];
    view.setState({ notice: { text: said.filter(Boolean).join(' ') } });
    return !left.length;
  };
}
