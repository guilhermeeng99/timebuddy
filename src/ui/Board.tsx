import { Plus } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { allCities, findCity, type SavedCity, savedName } from '../board/board';
import { text } from '../text/app';
import { doubtfulZones } from '../time/browser';
import { zones } from '../time/zone-table';
import { HOUR } from '../time/zones';
import { ASK_ID } from './AskBox';
import { CityLabel, rowId } from './CityLabel';
import { Button } from './controls';
import { followPointer } from './drag';
import { focusIfLost, focusLater } from './focus-later';
import { HourBars } from './HourBars';
import { STEP } from './moment';
import { Hands, RulerTrack } from './Ruler';
import {
  type ShownDay,
  useBoard,
  useGridZone,
  useServices,
  useShownDay,
  useToday,
  useView,
} from './services';
import { useAddCity } from './use-add-city';
import { useLines } from './use-lines';
import { useRipple } from './use-ripple';

/** The ruler and one line per city, home first. */
export function Board() {
  const board = useBoard();
  const visitor = useView((view) => view.visitor);
  const day = useShownDay();
  const boardRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const isPreview = useView((view) => view.preview !== null);
  usePointer(boardRef, day);
  usePlace(boardRef, day);
  useLines(boardRef, listRef);
  useRipple(boardRef, day);
  useVisitorUntilAdded();
  const lines = allCities(board);
  const doubtful = useDoubtfulZones(lines);
  // Alone it has nowhere to go, and a shared board is not the person's to change.
  const canMove = lines.length > 1 && !isPreview;
  const label = isPreview ? text.board.sharedLabel : text.board.label;

  return (
    <section aria-label={label} className="board-card">
      <div ref={boardRef} className="board">
        <Hands />
        <div className="board-line board-top">
          <h2 className="board-title">{label}</h2>
          <RulerTrack />
        </div>
        <ul ref={listRef}>
          {lines.map((city, i) => (
            <Row
              key={city.key}
              city={city}
              isHome={city === board.home}
              isDoubtful={doubtful.has(city.zoneId)}
              place={canMove ? i : null}
            />
          ))}
          {visitor && <Visitor city={visitor} />}
        </ul>
      </div>
      {canMove && <AddCity />}
      <Heard />
    </section>
  );
}

/** The box does the adding, and this is where people look for it: after the last city. */
const AddCity = () => (
  <button type="button" className="board-add press-soft" onClick={() => focusLater(ASK_ID)}>
    <Plus size={20} strokeWidth={2.6} aria-hidden />
    {text.board.addCity}
  </button>
);

/** Not a `status`, which here is always a notice that everybody sees. */
const Heard = () => (
  <p className="sr-only" aria-live="polite">
    {useView((view) => view.heard)}
  </p>
);

interface RowProps {
  city: SavedCity;
  isHome: boolean;
  isDoubtful: boolean;
  place: number | null;
}

function Row({ city, isHome, isDoubtful, place }: RowProps) {
  const name = savedName(city);
  return (
    <li
      className={`board-line board-row ${isHome ? 'board-row-home' : ''}`}
      data-line={place === null ? undefined : city.key}
    >
      <CityLabel city={city} isHome={isHome} isDoubtful={isDoubtful} place={place} />
      {zones.has(city.zoneId) ? (
        <HourBars city={city} name={name} />
      ) : (
        <p className="board-unknown text-[15px] text-ink-soft">{text.board.unknownZone}</p>
      )}
    </li>
  );
}

/** A city somebody asked about, below the board until they decide to keep it. */
function Visitor({ city }: { city: SavedCity }) {
  const isPreview = useView((view) => view.preview !== null);
  const addCity = useAddCity();
  return (
    <>
      <li className="board-visitor">
        <span className="font-semibold text-[15px] text-ink-soft">
          {isPreview ? text.board.justToCompare : text.board.visitor}
        </span>
        {!isPreview && (
          <Button look="solid" onClick={() => addCity(city, true)}>
            <Plus size={18} aria-hidden />
            {text.board.addVisitor}
          </Button>
        )}
      </li>
      <Row city={city} isHome={false} isDoubtful={false} place={null} />
    </>
  );
}

/** It may join the board from the button here, from another tab or from the account. */
function useVisitorUntilAdded() {
  const { board, view } = useServices();
  useEffect(
    () =>
      board.subscribe((state) => {
        const { visitor, preview } = view.getState();
        if (!visitor || preview || !findCity(state.board, visitor.key)) return;
        view.setState({ visitor: null });
        // Its button may have had the focus.
        focusIfLost(rowId(visitor.key));
      }),
    [board, view],
  );
}

function useDoubtfulZones(cities: SavedCity[]): Set<string> {
  const { start } = zones.dayBounds(useGridZone(), useToday());
  return doubtfulZones(
    zones,
    cities.map(({ zoneId }) => zoneId),
    start,
  );
}

type Ref = React.RefObject<HTMLDivElement | null>;

/** Narrower than this, a quarter of an hour is less than a finger can aim at. */
const FINE_HOUR = 20;

function usePointer(boardRef: Ref, { from, until }: ShownDay) {
  const { moment } = useServices();
  useEffect(() => {
    const ruler = boardRef.current?.querySelector<HTMLElement>('.board-ruler-track');
    if (!boardRef.current || !ruler) return;
    return followPointer(boardRef.current, ruler, (place, width) => {
      const isFine = (width * HOUR) / (until - from) >= FINE_HOUR;
      const step = isFine ? STEP : 2 * STEP;
      const steps = Math.round((place * (until - from)) / step);
      moment.choose(Math.min(from + steps * step, until - step));
    });
  }, [boardRef, from, until, moment]);
}

/**
 * Tells the stylesheet where the moment is, from 0 at the left to 1 at the right, so that the
 * numbers of the ruler make room for it. Not through React, which would draw the board again.
 */
function usePlace(boardRef: Ref, { from, until }: ShownDay) {
  const { moment } = useServices();
  useLayoutEffect(() => {
    const tell = () => {
      const share = (moment.instant() - from) / (until - from);
      boardRef.current?.style.setProperty('--place', `${share}`);
    };
    tell();
    return moment.subscribe(tell);
  }, [boardRef, from, until, moment]);
}
