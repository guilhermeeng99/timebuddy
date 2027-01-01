import { useLayoutEffect, useRef } from 'react';
import type { SavedCity } from '../board/board';
import { text } from '../text/app';
import { formatClock, formatDate, formatHour } from '../time/format';
import { type LocalHour, localHours, type Span } from '../time/hours';
import { zones } from '../time/zone-table';
import { HOUR } from '../time/zones';
import { play } from './motion';
import { useInstant, useLocale, usePreferences, useShownDay } from './services';

/** Where an instant falls on the day, as a CSS percentage. */
export const place = (utcInstant: number, { from, until }: Span): string =>
  `${((utcInstant - from) / (until - from)) * 100}%`;

export const placed = (span: Span, day: Span) => ({
  left: place(span.from, day),
  width: `${((span.until - span.from) / (day.until - day.from)) * 100}%`,
});

/** What is left of an hour inside the day: the ones of Mumbai begin in the day before. */
const inside = (hour: Span, day: Span): Span => ({
  from: Math.max(hour.from, day.from),
  until: Math.min(hour.until, day.until),
});

const isWhole = (hour: Span, day: Span) => hour.from >= day.from && hour.until <= day.until;

/** Too close to the end of the day for a date to fit after it. */
const isLate = (hour: Span, day: Span) => day.until - hour.from < 1.5 * HOUR;

const APART_MS = 14;

/** Raises the bars of a line one after the other, on the first day it shows and on each new one. */
function useBloom(dayStart: number) {
  const line = useRef<HTMLOListElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new day is the reason to rise again
  useLayoutEffect(() => {
    for (const [i, hour] of [...(line.current?.children ?? [])].entries()) {
      const bar = hour.querySelector('.board-bar:not(.board-bead)');
      const rise = [{ scale: '1 0.15' }, { scale: '1 1' }];
      if (bar) play(bar, rise, { duration: 520, delay: i * APART_MS });
    }
  }, [dayStart]);
  return line;
}

/**
 * One city's hours. It draws from the day alone: neither the clock nor the chosen
 * moment is read here, so moving them never draws these bars again.
 */
export function HourBars({ city, name }: { city: SavedCity; name: string }) {
  const day = useShownDay();
  const { workingHours } = usePreferences();
  const hours = localHours(zones, city.zoneId, day, workingHours);
  const line = useBloom(day.from);
  return (
    <ol ref={line} className="board-track board-hours" aria-label={text.board.hoursOf(name)}>
      {hours.map((hour, i) => (
        <Hour
          key={hour.from}
          hour={hour}
          day={day}
          zoneId={city.zoneId}
          ends={endsOf(hour, hours[i - 1], hours[i + 1])}
        />
      ))}
      <CurrentHour hours={hours} day={day} />
    </ol>
  );
}

/** Hours of the same kind are one bar, which is round only where it begins and ends. */
const endsOf = (hour: LocalHour, before?: LocalHour, after?: LocalHour): string =>
  `${before?.band === hour.band ? '' : 'board-hour-first'} ${after?.band === hour.band ? '' : 'board-hour-last'}`;

interface HourProps {
  hour: LocalHour;
  day: Span;
  zoneId: string;
  ends: string;
}

function Hour({ hour, day, zoneId, ends }: HourProps) {
  const locale = useLocale();
  const { clock } = usePreferences();
  const local = zones.localAt(zoneId, hour.from);
  const time = formatClock(local, clock);
  const date = hour.startsDay && hour.from > day.from ? local : null;
  return (
    <li
      className={`board-hour ${ends} ${isWhole(hour, day) ? '' : 'board-hour-cut'}`}
      style={placed(inside(hour, day), day)}
    >
      {date && (
        <span className={`board-midnight ${isLate(hour, day) ? 'board-midnight-late' : ''}`}>
          <span>{formatDate(date, locale, 'dayMonth')}</span>
        </span>
      )}
      <span aria-hidden className={`board-bar board-bar-${hour.band}`}>
        {formatHour(hour.hour, clock)}
      </span>
      <span className="sr-only">{text.board.hour(time, text.board.band[hour.band])}</span>
    </li>
  );
}

/** The bead of this line on the string of the moment, over the hour it is in. */
function CurrentHour({ hours, day }: { hours: LocalHour[]; day: Span }) {
  const instant = useInstant();
  const { clock } = usePreferences();
  const hour = hours.find(({ from, until }) => from <= instant && instant < until);
  if (!hour) return null;
  return (
    <li
      aria-hidden
      className={`board-hour ${isWhole(hour, day) ? '' : 'board-hour-cut'}`}
      style={placed(inside(hour, day), day)}
    >
      <span className="board-bar board-bead">{formatHour(hour.hour, clock)}</span>
    </li>
  );
}
