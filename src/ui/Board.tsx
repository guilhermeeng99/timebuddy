import { useEffect, useRef } from 'react';
import { allCities, type SavedCity, savedName } from '../board/board';
import { doubtfulZones } from '../time/browser';
import { zones } from '../time/zone-table';
import { CityLabel } from './CityLabel';
import { Button } from './controls';
import { DayBar } from './DayBar';
import { followPointer } from './drag';
import { HourDots } from './HourDots';
import { STEP } from './moment';
import { Hands, RulerTrack } from './Ruler';
import {
  type ShownDay,
  useBoard,
  useGridZone,
  useLanguage,
  useServices,
  useShownDay,
  useText,
  useToday,
  useView,
} from './services';
import { useAddCity } from './use-add-city';

/** The ruler and one line per city, home first. */
export function Board() {
  const text = useText();
  const board = useBoard();
  const visitor = useView((view) => view.visitor);
  const day = useShownDay();
  const boardRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  usePointer(boardRef, scrollerRef, day);
  useMomentInSight(boardRef, scrollerRef);
  const doubtful = useDoubtfulZones(allCities(board));

  return (
    <section aria-label={text.board.label} className="board-card">
      <div ref={scrollerRef} className="board-scroll">
        <div ref={boardRef} className="board">
          <Hands />
          <div className="board-line">
            <div className="board-label">
              <DayBar />
            </div>
            <RulerTrack />
          </div>
          <ul>
            {allCities(board).map((city) => (
              <Row
                key={city.key}
                city={city}
                isHome={city === board.home}
                isDoubtful={doubtful.has(city.zoneId)}
              />
            ))}
            {visitor && <Visitor city={visitor} />}
          </ul>
        </div>
      </div>
    </section>
  );
}

interface RowProps {
  city: SavedCity;
  isHome: boolean;
  isDoubtful: boolean;
}

function Row({ city, isHome, isDoubtful }: RowProps) {
  const text = useText();
  const name = savedName(city, useLanguage());
  return (
    <li className="board-line board-row">
      <CityLabel city={city} isHome={isHome} isDoubtful={isDoubtful} />
      {zones.has(city.zoneId) ? (
        <HourDots city={city} name={name} />
      ) : (
        <p className="board-label board-unknown text-[15px] text-ink-soft">
          {text.board.unknownZone}
        </p>
      )}
    </li>
  );
}

/** A city somebody asked about, below the board until they decide to keep it. */
function Visitor({ city }: { city: SavedCity }) {
  const text = useText();
  const isPreview = useView((view) => view.preview !== null);
  const addCity = useAddCity();
  return (
    <>
      <li className="mt-3 flex items-center gap-3 border-line border-t pt-2">
        <div className="board-label flex min-h-11 items-center justify-between gap-3">
          <span className="board-label-text text-[15px] text-ink-soft">
            {isPreview ? text.board.justToCompare : text.board.visitor}
          </span>
          {!isPreview && (
            <Button onClick={() => addCity(city, true)}>{text.board.addVisitor}</Button>
          )}
        </div>
      </li>
      <Row city={city} isHome={false} isDoubtful={false} />
    </>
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

function usePointer(boardRef: Ref, scrollerRef: Ref, { from, until }: ShownDay) {
  const { moment } = useServices();
  useEffect(() => {
    const ruler = boardRef.current?.querySelector<HTMLElement>('.board-ruler-track');
    if (!boardRef.current || !scrollerRef.current || !ruler) return;
    return followPointer(boardRef.current, { ruler, scroller: scrollerRef.current }, (place) => {
      const steps = Math.round((place * (until - from)) / STEP);
      moment.choose(Math.min(from + steps * STEP, until - STEP));
    });
  }, [boardRef, scrollerRef, from, until, moment]);
}

/** On a narrow screen, opens at the present and follows a moment chosen out of sight. */
function useMomentInSight(boardRef: Ref, scrollerRef: Ref) {
  const { moment } = useServices();
  useEffect(() => {
    const scroller = scrollerRef.current;
    const board = boardRef.current;
    if (!scroller || !board) return;
    bringMomentIntoSight(scroller, board, true);
    let chosen = moment.chosen();
    return moment.subscribe(() => {
      // The minute turning is no reason to take somebody away from what they look at.
      if (chosen === moment.chosen()) return;
      chosen = moment.chosen();
      // React has not moved the handle yet.
      requestAnimationFrame(() => bringMomentIntoSight(scroller, board, false));
    });
  }, [boardRef, scrollerRef, moment]);
}

function bringMomentIntoSight(scroller: HTMLElement, board: HTMLElement, always: boolean): void {
  const handle = board.querySelector('.board-handle')?.getBoundingClientRect();
  const hands = board.querySelector('.board-hands')?.getBoundingClientRect();
  if (!handle || !hands) return;
  const { left, right } = scroller.getBoundingClientRect();
  // The city names stay put beside the hours, so the view starts after them.
  const start = left + (hands.left - board.getBoundingClientRect().left);
  const at = handle.left + handle.width / 2;
  if (always || at < start || at > right) scroller.scrollLeft += at - start - (right - start) / 3;
}
