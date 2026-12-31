const EDGE = 40;
const EDGE_SCROLL = 12;

interface DragTargets {
  /** The element whose width is the whole day. */
  ruler: HTMLElement;
  /** What scrolls sideways on a narrow screen. */
  scroller: HTMLElement;
}

/**
 * Turns the pointer into a place on the day, from 0 to 1. A mouse may drag anywhere
 * over the hours. A finger drags the ruler and only taps the hours, because sliding
 * over them has to scroll. The keyboard does the same through the handle's arrows.
 */
export function followPointer(
  board: HTMLElement,
  { ruler, scroller }: DragTargets,
  pick: (place: number) => void,
): () => void {
  const listening = new AbortController();
  const { signal } = listening;
  /** The pointer that is choosing. Another finger may be holding a line of the board. */
  let leader: number | null = null;

  const within = (event: Event, selector: string) =>
    event.target instanceof Element && event.target.closest(selector) !== null;

  function follow(clientX: number): void {
    const { left, width } = ruler.getBoundingClientRect();
    pick(Math.min(1, Math.max(0, (clientX - left) / width)));
  }

  function stop(event: PointerEvent): void {
    if (event.pointerId !== leader) return;
    leader = null;
    board.classList.remove('is-choosing');
  }

  function scrollAtTheEdge(clientX: number): void {
    const { left, right } = scroller.getBoundingClientRect();
    if (clientX > right - EDGE) scroller.scrollLeft += EDGE_SCROLL;
    if (clientX < left + EDGE) scroller.scrollLeft -= EDGE_SCROLL;
  }

  board.addEventListener(
    'pointerdown',
    (event) => {
      const isFinger = event.pointerType === 'touch';
      if (event.button !== 0 || !within(event, isFinger ? '.board-ruler-track' : '.board-track')) {
        return;
      }
      leader = event.pointerId;
      board.setPointerCapture(event.pointerId);
      follow(event.clientX);
    },
    { signal },
  );
  board.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerId !== leader) return;
      // From here on the hands keep up with the pointer. A click alone lets them glide.
      board.classList.add('is-choosing');
      scrollAtTheEdge(event.clientX);
      follow(event.clientX);
    },
    { signal },
  );
  board.addEventListener('pointerup', stop, { signal });
  board.addEventListener('pointercancel', stop, { signal });
  board.addEventListener(
    'click',
    (event) => {
      if (within(event, '.board-hours')) follow(event.clientX);
    },
    { signal },
  );
  return () => listening.abort();
}
