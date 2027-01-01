import { siteText as text } from '../text/site';
import type { HourBand } from '../time/band';
import { type ClockFormat, formatHour } from '../time/format';
import { bandOf, DIAL_MIDDLE, hourWords } from './dial';
import { stir } from './marks';
import { rewriteTime, stretch } from './motion';
import { hourAround } from './pick';
import { swellUnder, whenChosen } from './pointer';

const BANDS: readonly HourBand[] = ['work', 'edge', 'off', 'night'];

/** What the clock shows: an hour, all the hours of one kind, or none, which is the one of now. */
type Held = number | HourBand | null;

/** The hour of the dial under a pointer. */
const hourUnder = ({ clientX, clientY }: PointerEvent, { left, top, width, height }: DOMRect) =>
  hourAround(clientX - left - width / 2, clientY - top - height * DIAL_MIDDLE);

/** Each of the four lines beside the dial tells its kind of hour when it is pointed at. */
function wakeLines(lines: readonly HTMLElement[], told: (band: HourBand) => void): void {
  for (const line of lines) {
    const band = BANDS.find((one) => one === line.dataset.band);
    const level = line.querySelector('.level');
    whenChosen(line, () => {
      if (band) told(band);
      if (level) stretch(level);
    });
  }
}

/** Writes what the middle of the dial says. */
function createMiddle(dial: HTMLElement) {
  const time = dial.querySelector('time');
  const kind = dial.querySelector<HTMLElement>('.dial-kind');
  let said = '';
  return (words: string, band: HourBand): void => {
    // The same again would cut the digits that are still rolling in.
    if (!time || !kind || words === said) return;
    said = words;
    rewriteTime(time, words);
    kind.dataset.band = band;
    kind.textContent = text.hours[band].name;
  };
}

/**
 * The clock of 24 bars answers whoever points at it: its bars grow, and the middle says the hour
 * and its kind. The words beside it wake the bars that they talk about.
 */
export function wakeDial(
  dial: HTMLElement,
  clock: ClockFormat,
): { setNow: (localHour: number) => void } {
  const bars = [...dial.querySelectorAll('.dial-bar')];
  const lines = [...document.querySelectorAll<HTMLElement>('.legend > [data-band]')];
  const say = createMiddle(dial);
  let now = 0;
  let held: Held = null;

  function wake(pointed: Held): void {
    held = pointed;
    const isKind = typeof pointed === 'string';
    stir(dial, isKind ? null : pointed);
    if (isKind) {
      dial.dataset.wake = pointed;
      const count = bars.filter((bar) => bar.matches(`.${pointed}`)).length;
      say(text.hours.count(count), pointed);
      return;
    }
    delete dial.dataset.wake;
    const shown = pointed === null ? now : Math.floor(pointed) % 24;
    say(hourWords(shown, clock), bandOf(shown));
  }

  for (const [hour, bar] of bars.entries()) {
    const number = bar.querySelector('text');
    if (number) number.textContent = formatHour(hour, clock);
  }
  // It was written as if somebody pointed at it.
  stir(dial, null);
  swellUnder(dial, hourUnder, {
    told: wake,
    together: lines,
    remember: () => {
      const before = held;
      return () => wake(before);
    },
  });
  wakeLines(lines, wake);

  return {
    /** The bar of now is apricot, as the beads of the board are. */
    setNow(localHour) {
      now = localHour;
      for (const [hour, bar] of bars.entries()) bar.classList.toggle('is-now', hour === localHour);
      if (held === null) wake(null);
    },
  };
}
