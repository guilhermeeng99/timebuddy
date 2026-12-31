import { ArrowDown, ArrowUp, House, Trash2 } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import {
  addCity,
  type Board,
  findCity,
  moveCity,
  removeCity,
  renameCity,
  replaceCity,
  type SavedCity,
  saveCity,
  savedCountry,
  savedName,
  savedPlace,
  setHome,
  whyNotAdd,
} from '../board/board';
import { searchCities } from '../cities/search';
import { formatClock, formatDay, formatDifference, formatOffset } from '../time/format';
import { zones } from '../time/zone-table';
import { DAY } from '../time/zones';
import { rowId } from './CityLabel';
import { Button } from './controls';
import { Dialog } from './Dialog';
import { inputLook } from './fields';
import { focusLater } from './focus-later';
import { usePanelText } from './panel-text';
import {
  useBoard,
  useGridZone,
  useInstant,
  useLanguage,
  useLocale,
  usePreferences,
  useServices,
  useToday,
  useView,
} from './services';

/** One city: what its clock does, and everything that can be done with its line. */
export function CityPanel({ cityKey }: { cityKey: string }) {
  const { view } = useServices();
  const language = useLanguage();
  const board = useBoard();
  const visitor = useView((state) => state.visitor);
  const isPreview = useView((state) => state.preview !== null);
  const saved = findCity(board, cityKey);
  const city = saved ?? (visitor?.key === cityKey ? visitor : null);
  if (!city) return null;
  const close = () => view.setState({ panel: null });
  return (
    <Dialog title={savedName(city, language)} onClose={close}>
      {zones.has(city.zoneId) ? (
        <Facts city={city} home={board.home} />
      ) : (
        !isPreview && <Replace city={city} onDone={close} />
      )}
      {saved && !isPreview && <Actions board={board} city={city} onDone={close} />}
    </Dialog>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-line border-b py-2.5 last:border-0">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="text-right font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

function Facts({ city, home }: { city: SavedCity; home: SavedCity }) {
  const text = usePanelText();
  const language = useLanguage();
  const locale = useLocale();
  const gridZone = useGridZone();
  const instant = useInstant();
  const today = useToday();
  const { clock } = usePreferences();
  const local = zones.localAt(city.zoneId, instant);
  const offset = zones.offsetAt(city.zoneId, instant);
  const difference = formatDifference(offset - zones.offsetAt(gridZone, instant));
  const day = formatDay(local, locale, today, 'long');
  return (
    <div>
      <p className="-mt-3 mb-2 text-ink-soft">
        {[savedPlace(city, language), text.city.now(formatClock(local, clock), day)]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <dl>
        {city.key !== home.key && zones.has(home.zoneId) && (
          <Fact label={text.city.difference(savedName(home, language))}>
            {difference ?? text.board.sameHour}
          </Fact>
        )}
        <Fact label={text.city.offset}>{formatOffset(offset)}</Fact>
        <Fact label={text.city.nextChange}>
          <NextChange zoneId={city.zoneId} from={instant} />
        </Fact>
      </dl>
    </div>
  );
}

function NextChange({ zoneId, from }: { zoneId: string; from: number }) {
  const text = usePanelText();
  const locale = useLocale();
  const today = useToday();
  const change = zones.changesBetween(zoneId, from + 1, from + 366 * DAY)[0];
  if (!change) return text.city.noChange;
  const date = formatDay(zones.localAt(zoneId, change.at), locale, today, 'dayMonth');
  const moved = change.after - change.before;
  return text.city.change(date, moved > 0, text.city.size(Math.abs(moved)));
}

interface ActionsProps {
  board: Board;
  city: SavedCity;
  onDone: () => void;
}

function Actions({ board, city, onDone }: ActionsProps) {
  const text = usePanelText();
  const { board: store } = useServices();
  const remove = useRemove();
  const index = board.cities.findIndex(({ key }) => key === city.key);
  const isHome = index < 0;
  const move = (to: number) => store.change((current) => moveCity(current, city.key, to));
  return (
    <div className="grid gap-4">
      <Nickname city={city} />
      {!isHome && (
        <div className="grid grid-cols-2 gap-2.5">
          <MoveButton isLast={index === 0} onClick={() => move(index - 1)}>
            <ArrowUp size={18} aria-hidden />
            {text.city.up}
          </MoveButton>
          <MoveButton isLast={index === board.cities.length - 1} onClick={() => move(index + 1)}>
            <ArrowDown size={18} aria-hidden />
            {text.city.down}
          </MoveButton>
          {zones.has(city.zoneId) && (
            <Button
              className="col-span-2"
              onClick={() => {
                store.change((current) => setHome(current, city.key));
                onDone();
              }}
            >
              <House size={18} aria-hidden />
              {text.city.makeHome}
            </Button>
          )}
          <Button
            className="col-span-2"
            onClick={() => {
              onDone();
              remove(city, index);
            }}
          >
            <Trash2 size={18} aria-hidden />
            {text.city.remove}
          </Button>
        </div>
      )}
    </div>
  );
}

interface MoveButtonProps {
  isLast: boolean;
  onClick: () => void;
  children: ReactNode;
}

/** Said to be disabled, and not made so: the browser would take the focus away. */
const MoveButton = ({ isLast, onClick, children }: MoveButtonProps) => (
  <Button aria-disabled={isLast} onClick={() => isLast || onClick()}>
    {children}
  </Button>
);

/** Takes the city off at once and offers it back, instead of asking first. */
function useRemove() {
  const { board, view } = useServices();
  const text = usePanelText();
  const language = useLanguage();
  return (city: SavedCity, index: number) => {
    board.change((current) => removeCity(current, city.key));
    const { home, cities } = board.getState().board;
    focusLater(rowId((cities[index] ?? cities.at(-1) ?? home).key));
    const offer = (said: string) =>
      view.setState({ notice: { text: said, action: { label: text.notice.undo, run: undo } } });
    const undo = () => {
      // Another tab, or the leftovers, may have taken its place since.
      const isFull = whyNotAdd(board.getState().board, city.key) === 'full';
      if (isFull) return offer(text.notice.problem.full());
      board.change((current) => addCity(current, city, index));
      const { preview } = view.getState();
      // Under a shared board the line is not there to be seen, so words say it is back.
      if (preview) view.setState({ notice: { text: text.notice.savedShared(1) } });
      focusLater(rowId((preview?.board.home ?? city).key));
    };
    offer(text.notice.removed(city.nickname ?? savedName(city, language)));
  };
}

function Nickname({ city }: { city: SavedCity }) {
  const text = usePanelText();
  const { board } = useServices();
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {text.city.nickname}
      </label>
      <input
        id={id}
        type="text"
        maxLength={40}
        autoComplete="off"
        aria-describedby={`${id}-hint`}
        className={inputLook}
        defaultValue={city.nickname ?? ''}
        onChange={(event) =>
          board.change((current) => renameCity(current, city.key, event.target.value))
        }
      />
      <p id={`${id}-hint`} className="mt-1.5 text-ink-soft text-sm">
        {text.city.nicknameHint}
      </p>
    </div>
  );
}

/** The way out for a line whose zone we do not know (rule 5). */
function Replace({ city, onDone }: { city: SavedCity; onDone: () => void }) {
  const text = usePanelText();
  const language = useLanguage();
  const { board } = useServices();
  const id = useId();
  const [query, setQuery] = useState(city.label);
  const [taken, setTaken] = useState<string | null>(null);
  const choose = (chosen: SavedCity) => {
    if (findCity(board.getState().board, chosen.key)) return setTaken(savedName(chosen, language));
    board.change((current) => replaceCity(current, city.key, chosen));
    onDone();
    // The line that opened this panel is another one now.
    focusLater(rowId(chosen.key));
  };
  const results = searchCities(query, 5);
  return (
    <div className="grid gap-2.5">
      <p>{text.city.replaceHint}</p>
      <label htmlFor={id} className="sr-only">
        {text.city.replace}
      </label>
      <input
        id={id}
        type="text"
        autoComplete="off"
        autoCorrect="off"
        className={inputLook}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setTaken(null);
        }}
      />
      <ul>
        {results.map((found) => (
          <li key={found.code}>
            <button
              type="button"
              className="min-h-11 w-full rounded-2xl px-3.5 text-left hover:bg-canvas"
              onClick={() => choose(saveCity(found))}
            >
              <span className="font-semibold">{savedName(saveCity(found), language)}</span>{' '}
              <span className="text-ink-soft">{savedCountry(saveCity(found), language)}</span>
            </button>
          </li>
        ))}
      </ul>
      <p role="status" className="text-ink-soft empty:hidden">
        {taken && text.notice.problem['already-there'](taken)}
        {query.trim() && !results.length && text.city.nothing(query.trim())}
      </p>
    </div>
  );
}
