/** A finger moves this far before it is clear whether it slides along the hours or down the page. */
const AIM = 8;

/**
 * Turns the pointer into a place on the day, from 0 to 1, and says how wide the day is drawn.
 * A mouse may drag anywhere over the hours, and so may a finger that goes sideways: up and down
 * it scrolls the page. Only the knob is its own from the first touch. The keyboard does the same
 * through the knob's arrows.
 */
export function followPointer(
  board: HTMLElement,
  ruler: HTMLElement,
  pick: (place: number, width: number) => void,
): () => void {
  const listening = new AbortController();
  const { signal } = listening;
  /** The pointer that is choosing. Another finger may be holding a line of the board. */
  let leader: number | null = null;
  /** A finger on the hours that has not gone anywhere yet. */
  let waiting: PointerEvent | null = null;

  const within = (event: Event, selector: string) =>
    event.target instanceof Element && event.target.closest(selector) !== null;

  function follow(clientX: number): void {
    const { left, width } = ruler.getBoundingClientRect();
    pick(Math.min(1, Math.max(0, (clientX - left) / width)), width);
  }

  function lead(event: PointerEvent): void {
    waiting = null;
    leader = event.pointerId;
    board.setPointerCapture(event.pointerId);
  }

  function down(event: PointerEvent): void {
    if (event.button !== 0 || leader !== null || !within(event, '.board-track')) return;
    if (event.pointerType === 'touch' && !within(event, '.board-handle')) {
      waiting = event;
      return;
    }
    lead(event);
    follow(event.clientX);
  }

  function move(event: PointerEvent): void {
    if (waiting?.pointerId === event.pointerId && leader === null) {
      const [dx, dy] = [event.clientX - waiting.clientX, event.clientY - waiting.clientY];
      if (Math.abs(dx) >= AIM && Math.abs(dx) > Math.abs(dy)) lead(event);
    }
    if (event.pointerId !== leader) return;
    // From here on the hands keep up with the pointer. A click alone lets them glide.
    board.classList.add('is-choosing');
    follow(event.clientX);
  }

  function stop(event: PointerEvent): void {
    if (waiting?.pointerId === event.pointerId) waiting = null;
    if (event.pointerId !== leader) return;
    leader = null;
    board.classList.remove('is-choosing');
  }

  board.addEventListener('pointerdown', down, { signal });
  board.addEventListener('pointermove', move, { signal });
  board.addEventListener('pointerup', stop, { signal });
  board.addEventListener('pointercancel', stop, { signal });
  board.addEventListener(
    'click',
    (event) => {
      if (within(event, '.board-track')) follow(event.clientX);
    },
    { signal },
  );
  return () => listening.abort();
}
