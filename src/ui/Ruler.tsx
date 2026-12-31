import { type KeyboardEvent, useEffect, useRef } from 'react';
import { text } from '../text/app';
import { dateLimits } from '../time/dates';
import { formatClock, formatHour, halfOfDay } from '../time/format';
import { localHours, type Span } from '../time/hours';
import { zones } from '../time/zone-table';
import { HOUR, MINUTE } from '../time/zones';
import { burst } from './burst';
import { place, placed } from './HourDots';
import { STEP } from './moment';
import { play, tick } from './motion';
import {
  useChosen,
  useGridName,
  useGridZone,
  useInstant,
  useMeeting,
  useNow,
  usePreferences,
  useServices,
  useShownDay,
  useToday,
} from './services';

export const HANDLE_ID = 'moment';

/** The hours of the home city, in yellow where everybody can talk. */
export function RulerTrack() {
  const day = useShownDay();
  const { meeting, total } = useMeeting();
  const { clock } = usePreferences();
  // One city always agrees with itself, which is no news.
  const shared = total > 1 ? meeting.spans : [];
  return (
    <div className={`board-track board-ruler-track ${clock === 'h12' ? 'board-ruler-halves' : ''}`}>
      <div aria-hidden>
        <Numbers day={day} />
        {shared.map((span) => (
          <SharedSpan key={span.from} span={span} day={day} />
        ))}
      </div>
      <Handle day={day} shared={shared} />
    </div>
  );
}

function Numbers({ day }: { day: Span }) {
  const { clock, workingHours } = usePreferences();
  const hours = localHours(zones, useGridZone(), day, workingHours);
  return hours.map((hour) => (
    <span key={hour.from} className="board-ruler-number" style={placed(hour, day)}>
      {formatHour(hour.hour, clock)}
      {clock === 'h12' && <small>{halfOfDay(hour.hour)}</small>}
    </span>
  ));
}

/** Carries its own copy of the numbers, so one half covered in yellow stays readable. */
function SharedSpan({ span, day }: { span: Span; day: Span }) {
  const whole = {
    left: `${(-(span.from - day.from) / (span.until - span.from)) * 100}%`,
    width: `${((day.until - day.from) / (span.until - span.from)) * 100}%`,
  };
  return (
    <span className="board-shared" style={placed(span, day)}>
      <span className="absolute inset-y-0" style={whole}>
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

/** The chosen moment. While nobody chose one it is the red dot, sitting on now. */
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
  // A chosen hour is written in it, and has to fit inside the day. The dot is small, and
  // touches its line even at midnight. The column of the names would cut it at the start,
  // and at the end it would make the board scroll.
  const [before, after] = chosen === null ? ['9px', '3px'] : ['29px', '29px'];
  // What the red dot and the yellow say to who sees them.
  const isShared = shared.some(({ from, until }) => from <= instant && instant < until);
  const said = [chosen === null && text.board.now, time, isShared && text.board.shared];
  const isGood = chosen !== null && isShared;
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
      className={`board-handle ${chosen === null ? 'board-handle-now' : looks}`}
      style={{ left: `clamp(${before}, ${at}, calc(100% - ${after}))` }}
      onKeyDown={move}
    >
      <span>{chosen !== null && time}</span>
    </div>
  );
}

/** By then a handle on its way is close enough to where it goes. */
const ALMOST_THERE = 240;

/** Yellow flies out as the handle comes into an hour that works for everyone. */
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

/** The two vertical lines. They pass under the dots, so they never cross out a number. */
export function Hands() {
  const day = useShownDay();
  const now = useNow();
  const chosen = useChosen();
  const instant = useInstant();
  const isToday = now >= day.from && now < day.until;
  return (
    <div className="board-hands" aria-hidden>
      {isToday && <div className="board-hand board-hand-now" style={{ left: place(now, day) }} />}
      {/* Waits unseen on the present, so it sets out from there and does not just appear. */}
      <div
        className={`board-hand board-hand-chosen ${chosen === null ? 'board-hand-idle' : ''}`}
        style={{ left: place(instant, day) }}
      />
    </div>
  );
}
