import type { SavedCity } from '../board/board';
import { formatClock, formatDate, formatHour } from '../time/format';
import { type LocalHour, localHours, type Span } from '../time/hours';
import { zones } from '../time/zone-table';
import { HOUR } from '../time/zones';
import { useInstant, useLocale, usePreferences, useShownDay, useText } from './services';

/** Where an instant falls on the day, as a CSS percentage. */
export const place = (utcInstant: number, { from, until }: Span): string =>
  `${((utcInstant - from) / (until - from)) * 100}%`;

export const placed = (span: Span, day: Span) => ({
  left: place(span.from, day),
  width: `${((span.until - span.from) / (day.until - day.from)) * 100}%`,
});

const isWhole = (hour: Span, day: Span) => hour.from >= day.from && hour.until <= day.until;

/** Too close to the end of the day for a date to fit after it. */
const isLate = (hour: Span, day: Span) => day.until - hour.from < 1.5 * HOUR;

/**
 * One city's hours. It draws from the day alone: neither the clock nor the chosen
 * moment is read here, so moving them never draws these dots again.
 */
export function HourDots({ city, name }: { city: SavedCity; name: string }) {
  const text = useText();
  const day = useShownDay();
  const { workingHours } = usePreferences();
  const hours = localHours(zones, city.zoneId, day, workingHours);
  return (
    <ol className="board-track board-hours" aria-label={text.board.hoursOf(name)}>
      {hours.map((hour) => (
        <Hour key={hour.from} hour={hour} day={day} zoneId={city.zoneId} />
      ))}
      <CurrentHour hours={hours} day={day} />
    </ol>
  );
}

function Hour({ hour, day, zoneId }: { hour: LocalHour; day: Span; zoneId: string }) {
  const text = useText();
  const locale = useLocale();
  const { clock } = usePreferences();
  const local = zones.localAt(zoneId, hour.from);
  const time = formatClock(local, clock);
  const date = hour.startsDay && hour.from > day.from ? local : null;
  return (
    <li
      className={`board-hour ${isWhole(hour, day) ? '' : 'board-hour-cut'}`}
      style={placed(hour, day)}
    >
      {date && (
        <span className={`board-midnight ${isLate(hour, day) ? 'board-midnight-late' : ''}`}>
          <span>{formatDate(date, locale, 'dayMonth')}</span>
        </span>
      )}
      <span aria-hidden className={`board-dot board-dot-${hour.band}`}>
        {formatHour(hour.hour, clock)}
      </span>
      <span className="sr-only">{text.board.hour(time, text.board.band[hour.band])}</span>
    </li>
  );
}

/** Opens the small dot of the moment on the screen, on top of the ones already drawn. */
function CurrentHour({ hours, day }: { hours: LocalHour[]; day: Span }) {
  const instant = useInstant();
  const { clock } = usePreferences();
  const hour = hours.find(({ from, until }) => from <= instant && instant < until);
  if (!hour || hour.band === 'work' || hour.band === 'edge' || !isWhole(hour, day)) return null;
  return (
    <li aria-hidden className="board-hour pointer-events-none" style={placed(hour, day)}>
      <span className="board-dot board-dot-open">{formatHour(hour.hour, clock)}</span>
    </li>
  );
}
