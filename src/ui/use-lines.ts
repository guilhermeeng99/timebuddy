import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';
import { allCities, findCity } from '../board/board';
import { zones } from '../time/zone-table';
import { createFlip, type Flip } from './flip';
import type { Dragging, ReorderHost } from './reorder';
import { useBoard, useServices } from './services';
import { useArrange } from './use-arrange';

type Ref<T> = React.RefObject<T | null>;

/** Lets the lines be dragged, and makes them travel whenever their order changes. */
export function useLines(boardRef: Ref<HTMLElement>, listRef: Ref<HTMLElement>): void {
  const { board } = useServices();
  const flip = useRef<Flip>(null);
  const dragging = useRef<Dragging>(null);
  const arrange = useArrange();
  const drop = useEffectEvent(arrange);
  const order = allCities(useBoard())
    .map(({ key }) => key)
    .join('\n');

  useLayoutEffect(() => {
    if (!boardRef.current) return;
    const lines = createFlip(boardRef.current);
    flip.current = lines;
    // The store calls before React draws, so the lines are still where people see them.
    return board.subscribe(() => lines.look());
  }, [board, boardRef]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new order is the reason to play
  useLayoutEffect(() => {
    // It may come from another tab or from the account, with a line in the air.
    dragging.current?.putDown();
    flip.current?.settle();
  }, [order]);

  useEffect(() => {
    if (!listRef.current) return;
    return dragLater(listRef.current, dragging, {
      look: (key) => flip.current?.look(key),
      mayLead: (key) => zones.has(findCity(board.getState().board, key)?.zoneId ?? ''),
      drop: (key, place) => drop(key, place),
      settle: () => flip.current?.settle(),
    });
  }, [board, listRef]);
}

/** Time enough for the board to be on the screen, and less than it takes to reach a line. */
const HEAD_START = 700;

/**
 * Dragging comes after the board, which has to be light. If it cannot come, the arrows on
 * the grip and the buttons in the panel of the city still move the lines.
 */
function dragLater(list: HTMLElement, dragging: Ref<Dragging>, host: ReorderHost): () => void {
  let isOver = false;
  const load = async () => {
    const { followLines } = await import('./reorder');
    if (!isOver) dragging.current = followLines(list, host);
  };
  const timer = setTimeout(() => load().catch(() => {}), HEAD_START);
  return () => {
    isOver = true;
    clearTimeout(timer);
    dragging.current?.stop();
    dragging.current = null;
  };
}
