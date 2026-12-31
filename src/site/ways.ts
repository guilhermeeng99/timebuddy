import { formatClock } from '../time/format';
import { zones } from '../time/zone-table';
import { HOUR } from '../time/zones';
import { ON_STAGE_PX, whenSeen } from './arrivals';
import { CLOCK, EXAMPLE_INSTANT, PICKED_SPAN } from './drawings';
import { place } from './live-board';
import { isStill, knock, moveOnce } from './motion';
import { quarterAt } from './pick';
import { followHours, stir } from './pointer';
import { hoursInto } from './track';

/** The drawings of "One screen is enough" act out what their sentences say. */

/** The dots of the drawing are open by then, so the line has hours to go through. */
const DOTS_OPEN_MS = 760;
const TRAVEL_MS = 900;
const LETTER_MS = 38;
/** What is left free under the box by then. */
const MARGIN_PX = 16;
/** Letters of silence first, while the box comes up. */
const LEAD = 5;

/** "Pick an hour" can be picked, and goes back to 3pm in Lisbon by itself. */
export function wakePicking(box: HTMLElement): { demonstrate: () => void } {
  let frame = 0;
  let picked: number | null = null;

  function show(utcInstant: number | null): void {
    stir(box, utcInstant === null ? null : hoursInto(PICKED_SPAN, utcInstant));
    const local = zones.localAt(place('lisbon').zoneId, utcInstant ?? EXAMPLE_INSTANT);
    for (const flag of box.querySelectorAll('.flag')) flag.textContent = formatClock(local, CLOCK);
  }

  function pick(utcInstant: number | null, isSliding: boolean): void {
    cancelAnimationFrame(frame);
    picked = utcInstant;
    box.classList.toggle('sliding', isSliding);
    show(picked);
  }

  followHours(
    box,
    (share, how) => {
      if (share === null) pick(null, false);
      else pick(quarterAt(share, PICKED_SPAN), how === 'slide');
    },
    () => {
      const before = picked;
      return () => pick(before, false);
    },
  );

  /** Goes through the hours by itself, once, so the sentence beside it is seen happening. */
  function demonstrate(): void {
    if (isStill()) return;
    whenSeen([box], () => setTimeout(travel, DOTS_OPEN_MS), ON_STAGE_PX);
  }

  function travel(): void {
    // Somebody picks already, and does not need to be shown.
    if (box.classList.contains('stirred')) return;
    const from = PICKED_SPAN.from + HOUR;
    let start = 0;
    const step = (time: number) => {
      start ||= time;
      const done = Math.min(1, (time - start) / TRAVEL_MS);
      const gone = 1 - (1 - done) ** 3;
      const at = from + gone * (EXAMPLE_INSTANT - from);
      const share = (at - PICKED_SPAN.from) / (PICKED_SPAN.until - PICKED_SPAN.from);
      box.classList.toggle('sliding', done < 1);
      show(done < 1 ? quarterAt(share, PICKED_SPAN) : null);
      if (done < 1) frame = requestAnimationFrame(step);
      else for (const flag of box.querySelectorAll('.flag')) knock(flag);
    };
    frame = requestAnimationFrame(step);
  }

  return { demonstrate };
}

/** Empties the question, and types it once the whole box is in sight. */
export function letType(box: HTMLElement): void {
  const words = box.textContent ?? '';
  if (isStill() || !words) return;
  // It keeps its height, so nothing below moves.
  box.style.minHeight = `${box.offsetHeight}px`;
  box.textContent = '';
  box.classList.add('typing');
  // Paper gets the page as it is.
  addEventListener('beforeprint', () => {
    box.textContent = words;
  });
  whenSeen([box], () => typeOut(box, words), box.offsetHeight + MARGIN_PX);
}

/** Letter by letter. The clocks that answer wait for the last one. */
function typeOut(box: HTMLElement, words: string): void {
  let typed = -LEAD;
  const timer = setInterval(() => {
    typed += 1;
    box.textContent = words.slice(0, Math.max(0, typed));
    if (typed < words.length) return;
    clearInterval(timer);
    box.classList.remove('typing');
    box.style.minHeight = '';
    moveOnce(box, 'written');
  }, LETTER_MS);
}
