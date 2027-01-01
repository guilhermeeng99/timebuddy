import { Check, LocateFixed, Search } from 'lucide-react';
import { useId, useState } from 'react';
import {
  allCities,
  type Board,
  findCity,
  firstBoard,
  type SavedCity,
  saveCity,
  savedName,
  savedPlace,
} from '../board/board';
import { fold } from '../cities/fold';
import { searchCities } from '../cities/search';
import { panelText } from '../text/panels';
import { deviceZone } from '../time/browser';
import { formatClock } from '../time/format';
import { zones } from '../time/zone-table';
import { Dialog } from './Dialog';
import { inputLook } from './fields';
import { useInstant, useOwnBoard, usePreferences, useServices } from './services';
import { useMakeHome } from './use-arrange';

const FOUND = 6;

/** Which of the cities is the person's own: one of the board, this device's, or any other. */
export function HomePanel() {
  const { view } = useServices();
  const { board } = useOwnBoard();
  const makeHome = useMakeHome();
  const searchId = useId();
  const [query, setQuery] = useState('');
  const here = deviceZone();
  const isHere = ({ zoneId }: SavedCity) => here !== null && zones.sameZone(zoneId, here);
  const typed = query.trim();
  const offered = typed ? findOffers(board, typed) : firstOffers(board, here);
  const close = () => view.setState({ panel: null });
  const choose = (city: SavedCity) => {
    close();
    makeHome(city);
  };
  return (
    <Dialog title={panelText.home.title} onClose={close}>
      <p className="-mt-3 text-ink-soft">{panelText.home.body}</p>
      <div className="relative">
        <Search
          size={18}
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-3.5 my-auto text-ink-soft"
        />
        <label htmlFor={searchId} className="sr-only">
          {panelText.home.search}
        </label>
        <input
          id={searchId}
          type="text"
          autoComplete="off"
          autoCorrect="off"
          placeholder={panelText.home.search}
          className={`${inputLook} pl-10 placeholder:text-ink-soft placeholder:opacity-100`}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <ul className="-mx-2 grid grid-cols-1 gap-1">
        {offered.map((city) => (
          <li key={city.key}>
            <Offer
              city={city}
              isHome={city.key === board.home.key}
              isHere={isHere(city)}
              onChoose={() => choose(city)}
            />
          </li>
        ))}
      </ul>
      <p role="status" className="text-ink-soft empty:hidden">
        {typed && !offered.length && panelText.city.nothing(typed)}
      </p>
    </Dialog>
  );
}

const linesOf = (board: Board) => allCities(board).filter(({ zoneId }) => zones.has(zoneId));

/** The lines of the board, and the city of this device for somebody who has travelled. */
function firstOffers(board: Board, here: string | null): SavedCity[] {
  const lines = linesOf(board);
  const isNew = here && zones.has(here) && !lines.some((city) => zones.sameZone(city.zoneId, here));
  return isNew ? [...lines, firstBoard(here).home] : lines;
}

/** The lines go by their nicknames too, and before the cities that are not on the board. */
function findOffers(board: Board, typed: string): SavedCity[] {
  const wanted = fold(typed);
  const lines = linesOf(board).filter((city) =>
    [city.nickname ?? '', savedName(city)].some((name) => fold(name).includes(wanted)),
  );
  const found = searchCities(typed, FOUND).map(
    (city) => findCity(board, city.code) ?? saveCity(city),
  );
  return [...new Set([...lines, ...found])].slice(0, FOUND);
}

interface OfferProps {
  city: SavedCity;
  isHome: boolean;
  isHere: boolean;
  onChoose: () => void;
}

function Offer({ city, isHome, isHere, onChoose }: OfferProps) {
  const instant = useInstant();
  const { clock } = usePreferences();
  const name = savedName(city);
  return (
    <button
      type="button"
      aria-current={isHome}
      // In px, and with the time under the name when there is no room: in large letters the
      // name would be the first to go.
      className="home-offer press-soft hover:bg-canvas aria-[current=true]:bg-brand aria-[current=true]:text-on-brand"
      onClick={onChoose}
    >
      <span className="home-offer-name">
        <span className="block truncate font-bold">{city.nickname ?? name}</span>
        <span className={`flex items-center gap-1 text-sm ${isHome ? '' : 'text-ink-soft'}`}>
          {isHere && <LocateFixed size={14} aria-hidden className="shrink-0" />}
          <span>{isHere ? panelText.home.here : city.nickname ? name : savedPlace(city)}</span>
        </span>
      </span>
      <span className="whitespace-nowrap font-bold even-figures">
        {formatClock(zones.localAt(city.zoneId, instant), clock)}
      </span>
      <span className="w-[20px]">{isHome && <Check size={20} aria-hidden />}</span>
    </button>
  );
}
