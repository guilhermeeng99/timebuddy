import type { KeyboardEvent } from 'react';
import { dateLimits } from '../time/dates';
import { formatClock, formatHour, halfOfDay } from '../time/format';
import { localHours, type Span } from '../time/hours';
import { zones } from '../time/zone-table';
import { HOUR, MINUTE } from '../time/zones';
import { place, placed } from './HourDots';
import { STEP } from './moment';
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
  useText,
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
      <Handle day={day} />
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
function Handle({ day }: { day: Span }) {
  const text = useText();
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
      role="slider"
      id={HANDLE_ID}
      tabIndex={0}
      aria-label={text.board.ruler(gridName)}
      aria-valuemin={0}
      aria-valuemax={(day.until - day.from) / MINUTE}
      aria-valuenow={Math.round((instant - day.from) / MINUTE)}
      aria-valuetext={chosen === null ? `${text.board.now}, ${time}` : time}
      className={`board-handle ${chosen === null ? 'board-handle-now' : 'board-handle-chosen'}`}
      style={{ left: `clamp(${before}, ${at}, calc(100% - ${after}))` }}
      onKeyDown={move}
    >
      <span>{chosen !== null && time}</span>
    </div>
  );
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
  const isToday = now >= day.from && now < day.until;
  return (
    <div className="board-hands" aria-hidden>
      {isToday && <div className="board-hand board-hand-now" style={{ left: place(now, day) }} />}
      {chosen !== null && (
        <div className="board-hand board-hand-chosen" style={{ left: place(chosen, day) }} />
      )}
    </div>
  );
}
