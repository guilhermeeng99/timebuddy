import { siteText as text } from '../text/site';
import { isReachable } from '../time/band';
import { formatClock } from '../time/format';
import { sharedHours } from '../time/meeting';
import { zones } from '../time/zone-table';
import { HOUR } from '../time/zones';
import { ON_STAGE_PX, whenSeen } from './arrivals';
import {
  type BestStep,
  bestSteps,
  CLOCK,
  EXAMPLE_INSTANT,
  PICKED_SPAN,
  pickedRows,
  splitTime,
} from './drawings';
import { pointRows, setLevel } from './marks';
import { isStill, knock, moveOnce, rewriteTime } from './motion';
import { holds, quarterAt } from './pick';
import { followHours } from './pointer';

/** The drawings of "One screen is enough" act out what their sentences say. */

/** The bars of the drawing stand by then, so the string has hours to go through. */
const BARS_STAND_MS = 900;
const TRAVEL_MS = 1300;
const LETTER_MS = 38;
/** What is left free under the box by then. */
const MARGIN_PX = 16;
/** Letters of silence first, while the box comes up. */
const LEAD = 5;
/** How long each step is looked at on the way to the best hour. */
const STEP_MS = 620;

/**
 * Goes from 0 to 1, slower and slower, and tells each step. Gives back what stops it on the
 * way.
 */
function travel(told: (gone: number) => void): () => void {
  let start = 0;
  let frame = 0;
  const step = (time: number) => {
    start ||= time;
    const done = Math.min(1, (time - start) / TRAVEL_MS);
    if (done < 1) frame = requestAnimationFrame(step);
    told(1 - (1 - done) ** 3);
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

/** "Pick an hour" can be picked, and goes back to 3pm in Lisbon by itself. */
export function createPicking(box: HTMLElement): { demonstrate: () => void } {
  const rows = pickedRows(zones);
  const { spans } = sharedHours(
    rows.map(({ hours }) => hours),
    PICKED_SPAN,
  );
  let picked: number | null = null;
  let stop = () => {};

  function show(utcInstant: number | null): void {
    const at = utcInstant ?? EXAMPLE_INSTANT;
    box.classList.toggle('stirred', utcInstant !== null);
    box.dataset.hour = spans.some((span) => holds(span, at)) ? 'works' : 'picked';
    pointRows(box, { day: PICKED_SPAN, rows }, at, CLOCK);
    const times = rows.map(({ zoneId }) => formatClock(zones.localAt(zoneId, at), CLOCK));
    const knob = box.querySelector('.knob b');
    if (knob) knob.textContent = times[0] ?? '';
    for (const [i, time] of [...box.querySelectorAll('time')].entries()) {
      rewriteTime(time, splitTime(times[i] ?? ''));
    }
  }

  function pick(utcInstant: number | null, isSliding: boolean): void {
    // A tap somewhere else, which would leave the string halfway if it is going by itself.
    if (utcInstant === null && picked === null) return;
    stop();
    box.classList.toggle('sliding', isSliding);
    if (utcInstant === picked) return;
    picked = utcInstant;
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

  function goThrough(): void {
    // Somebody picks already, and does not need to be shown.
    if (picked !== null) return;
    const { from, until } = PICKED_SPAN;
    const start = from + HOUR;
    stop = travel((gone) => {
      const share = (start + gone * (EXAMPLE_INSTANT - start) - from) / (until - from);
      box.classList.toggle('sliding', gone < 1);
      show(gone < 1 ? quarterAt(share, PICKED_SPAN) : null);
      if (gone === 1) for (const knob of box.querySelectorAll('.knob b')) knock(knob);
    });
  }

  return {
    /** Goes through the hours by itself, once, so the sentence beside it is seen happening. */
    demonstrate: () => {
      if (!isStill()) whenSeen([box], () => setTimeout(goThrough, BARS_STAND_MS), ON_STAGE_PX);
    },
  };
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

/** Shows the bars, the count and the time of one hour on the way to the best one. */
function showStep(box: HTMLElement, { time, cities }: BestStep): void {
  const isReady = cities.map(({ band }) => isReachable(band));
  const ready = isReady.filter(Boolean).length;
  for (const [i, level] of [...box.querySelectorAll<HTMLElement>('.level')].entries()) {
    const { hour = '', band = 'work' } = cities[i] ?? {};
    const number = level.querySelector('b');
    if (number) number.textContent = hour;
    setLevel(level, band, i * 50);
  }
  for (const [i, piece] of [...box.querySelectorAll('.meter i')].entries()) {
    piece.classList.toggle('is-ready', isReady[i]);
  }
  const { all, some } = text.ways.best;
  const count = box.querySelector('.best-count');
  if (count) count.textContent = ready === cities.length ? all : some(ready, cities.length);
  const clock = box.querySelector('time');
  if (clock) rewriteTime(clock, splitTime(time));
  box.classList.toggle('is-all', ready === cities.length);
}

/** "Or let it choose" goes to the best hour: once in sight, and again for whoever touches it. */
export function wakeBest(tile: HTMLElement): { demonstrate: () => void } {
  const box = tile.querySelector<HTMLElement>('.best');
  const steps = bestSteps(zones, CLOCK);
  let timer: ReturnType<typeof setTimeout> | undefined;

  function play(step: number): void {
    const found = steps[step];
    if (!box || !found) return;
    showStep(box, found);
    const isLast = step === steps.length - 1;
    timer = isLast ? undefined : setTimeout(() => play(step + 1), STEP_MS);
    if (isLast) moveOnce(box, 'cheering');
  }

  const start = () => {
    if (!isStill() && timer === undefined) play(0);
  };
  tile.addEventListener('pointerdown', start);
  return {
    demonstrate: () => {
      if (box && !isStill()) whenSeen([box], start, ON_STAGE_PX);
    },
  };
}
