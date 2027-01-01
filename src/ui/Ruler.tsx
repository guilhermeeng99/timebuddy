import { type KeyboardEvent, useEffect, useRef } from 'react';
import { text } from '../text/app';
import { dateLimits } from '../time/dates';
import { formatClock, formatHour, halfOfDay } from '../time/format';
import { localHours, type Span } from '../time/hours';
import { zones } from '../time/zone-table';
import { HOUR, MINUTE } from '../time/zones';
import { burst } from './burst';
import { place, placed } from './HourBars';
import { STEP } from './moment';
import { play, tick } from './motion';
import {
  useChosen,
  useGridName,
  useGridZone,
  useInstant,
  useNow,
  usePreferences,
  useServices,
  useShared,
  useShownDay,
  useToday,
} from './services';

export const HANDLE_ID = 'moment';

/** The hours of the home city, in green where everybody can talk. */
export function RulerTrack() {
  const day = useShownDay();
  const shared = useSharedSpans();
  return (
    <div className="board-track board-ruler-track">
      <div aria-hidden>
        <span className="board-ruler-numbers">
          <Numbers day={day} />
        </span>
        {shared.map((span) => (
          <SharedSpan key={span.from} span={span} day={day} />
        ))}
      </div>
      <Handle day={day} shared={shared} />
    </div>
  );
}

/** Where everybody can talk. One city always agrees with itself, which is no news. */
function useSharedSpans(): Span[] {
  const { spans, total } = useShared();
  return total > 1 ? spans : [];
}

function Numbers({ day }: { day: Span }) {
  const { clock, workingHours } = usePreferences();
  const hours = localHours(zones, useGridZone(), day, workingHours);
  return hours.map((hour) => (
    <span
      key={hour.from}
      className={`board-ruler-number ${hour.hour % 3 ? 'board-ruler-minor' : ''}`}
      style={{ ...placed(hour, day), '--middle': middleOf(hour, day) }}
    >
      {formatHour(hour.hour, clock)}
      {clock === 'h12' && <small>{halfOfDay(hour.hour)}</small>}
    </span>
  ));
}

/** In hundredths of the day, for the number to know when the knob is over it. */
const middleOf = ({ from, until }: Span, day: Span): number =>
  (((from + until) / 2 - day.from) / (day.until - day.from)) * 100;

/** Carries its own copy of the numbers, so one half covered in green stays readable. */
function SharedSpan({ span, day }: { span: Span; day: Span }) {
  const whole = {
    left: `${(-(span.from - day.from) / (span.until - span.from)) * 100}%`,
    width: `${((day.until - day.from) / (span.until - span.from)) * 100}%`,
  };
  return (
    <span className="board-shared" style={placed(span, day)}>
      <span className="board-ruler-numbers" style={whole}>
        <Numbers day={day} />
      </span>
    </span>
  );
}

const KEYS: Record<string, number> = {
  ArrowLeft: -STEP,
  ArrowDown: -STEP,
  ArrowRight: STEP,
  ArrowUp: STEP,
  PageDown: -HOUR,
  PageUp: HOUR,
};

/** The knob of the string: the chosen moment, or now while nobody chose one. */
function Handle({ day, shared }: { day: Span; shared: Span[] }) {
  const gridName = useGridName();
  const { clock } = usePreferences();
  const { moment } = useServices();
  const today = useToday();
  const gridZone = useGridZone();
  const instant = useInstant();
  const chosen = useChosen();
  const time = formatClock(zones.localAt(gridZone, instant), clock);
  const at = place(instant, day);
  // What its colour says to who sees it.
  const isShared = shared.some(({ from, until }) => from <= instant && instant < until);
  const isNow = chosen === null;
  const said = [isNow && text.board.now, time, isShared && text.board.shared];
  const isGood = !isNow && isShared;
  const looks = isGood ? 'board-handle-chosen board-handle-good' : 'board-handle-chosen';
  const handle = useCheer(isGood);

  const move = (event: KeyboardEvent) => {
    // Alt or Cmd with an arrow is the browser's way back, and no hour.
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape') return moment.choose(null);
    const target = targetOf(event.key, instant, day);
    if (target === null) return;
    event.preventDefault();
    const { first, last } = dateLimits(zones, today);
    const start = zones.dayBounds(gridZone, first).start;
    const end = zones.dayBounds(gridZone, last).end;
    moment.choose(Math.min(end - STEP, Math.max(start, target)));
  };

  return (
    <>
      <div
        ref={handle}
        role="slider"
        id={HANDLE_ID}
        tabIndex={0}
        aria-label={text.board.ruler(gridName)}
        aria-valuemin={0}
        aria-valuemax={(day.until - day.from) / MINUTE}
        aria-valuenow={Math.round((instant - day.from) / MINUTE)}
        aria-valuetext={said.filter(Boolean).join(', ')}
        className={`board-handle ${isNow ? 'board-handle-now' : looks}`}
        // Inside the page, also at midnight.
        style={{ left: `clamp(var(--inset), ${at}, calc(100% - var(--inset)))` }}
        onKeyDown={move}
      >
        <span>{isNow ? text.board.now : time}</span>
      </div>
      {/* Ties it to the string. At midnight that one is beside the middle of the knob. */}
      <i className="board-stem" style={{ left: at }} />
    </>
  );
}

/** By then a handle on its way is close enough to where it goes. */
const ALMOST_THERE = 240;

/** Green flies out as the handle comes into an hour that works for everyone. */
function useCheer(isGood: boolean) {
  const handle = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isGood) return;
    const cheer = () => {
      const pill = handle.current?.firstElementChild;
      if (!pill) return;
      play(pill, [{}, { scale: 1.3, offset: 0.3 }, {}], { curve: 'out' });
      burst(pill, '--shared-hour');
      tick(18);
    };
    // A click sends it from afar, and under a finger it is already there.
    const isOnItsWay = (handle.current?.getAnimations().length ?? 0) > 0;
    const timer = setTimeout(cheer, isOnItsWay ? ALMOST_THERE : 0);
    return () => clearTimeout(timer);
  }, [isGood]);
  return handle;
}

/** Arrows land on the quarter hours and cross midnight into the next day. */
function targetOf(key: string, instant: number, day: Span): number | null {
  if (key === 'Home') return day.from;
  if (key === 'End') return day.until - STEP;
  const step = KEYS[key];
  if (step === undefined) return null;
  const round = step > 0 ? Math.floor : Math.ceil;
  return round(instant / STEP) * STEP + step;
}

/**
 * What crosses all the lines: the green lanes of the hours that work for everyone, the present,
 * and the string of the moment. They pass under the bars, so they never cross out a number.
 */
export function Hands() {
  const day = useShownDay();
  const now = useNow();
  const chosen = useChosen();
  const instant = useInstant();
  const isToday = now >= day.from && now < day.until;
  return (
    <div className="board-hands" aria-hidden>
      {useSharedSpans().map((span) => (
        <div key={span.from} className="board-lane" style={placed(span, day)} />
      ))}
      {isToday && <div className="board-hand board-hand-now" style={{ left: place(now, day) }} />}
      {/* Waits unseen on the present, so it sets out from there and does not just appear. */}
      <div
        className={`board-hand board-hand-chosen ${chosen === null ? 'board-hand-idle' : ''}`}
        style={{ left: place(instant, day) }}
      />
    </div>
  );
}
