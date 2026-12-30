import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { addDays, dateLimits, daysBetween, fromIsoDate, toIsoDate } from '../time/dates';
import { formatDay } from '../time/format';
import { zones } from '../time/zone-table';
import type { CalendarDate } from '../time/zones';
import { IconButton } from './controls';
import { STEP } from './moment';
import {
  useBoard,
  useGridZone,
  useLocale,
  useServices,
  useShownDate,
  useText,
  useToday,
} from './services';
import { useClockChangeNotice } from './use-clock-change-notice';

/** The date on the board: one day back, one ahead, or any other. */
export function DayBar() {
  const text = useText();
  const date = useShownDate();
  const { first, last } = dateLimits(zones, useToday());
  const show = useShowDate();
  return (
    <fieldset className="flex h-11 min-w-0 items-center" aria-label={text.day.label}>
      <IconButton
        label={text.day.previous}
        className="-ml-3"
        disabled={daysBetween(first, date) <= 0}
        onClick={() => show(addDays(date, -1))}
      >
        <ChevronLeft aria-hidden />
      </IconButton>
      <DatePicker date={date} first={first} last={last} onPick={show} />
      <IconButton
        label={text.day.next}
        disabled={daysBetween(date, last) <= 0}
        onClick={() => show(addDays(date, 1))}
      >
        <ChevronRight aria-hidden />
      </IconButton>
    </fieldset>
  );
}

/** Changes the date and keeps the time of day, by the calendar and not by adding 24 h (rule 3). */
function useShowDate() {
  const { moment, view } = useServices();
  const zoneId = useGridZone();
  const { home } = useBoard();
  const describe = useClockChangeNotice();
  // A time that a clock change took away for one day only. The day after has it back.
  const missed = useRef<{ at: number; hour: number; minute: number } | null>(null);
  return (date: CalendarDate) => {
    const shown = moment.instant();
    const kept = missed.current?.at === shown ? missed.current : zones.localAt(zoneId, shown);
    const { hour, minute } = kept;
    const resolved = zones.instantOf(zoneId, date, hour, minute);
    // In Nuuk the jump ends at midnight, which would skip the date that was asked for.
    const { end } = zones.dayBounds(zoneId, date);
    const at = Math.min(resolved.utcInstant, end - STEP);
    missed.current = resolved.skippedMinutes ? { at, hour, minute } : null;
    moment.choose(at);
    if (resolved.skippedMinutes) view.setState({ notice: describe(home, resolved, at) });
  };
}

interface DatePickerProps {
  date: CalendarDate;
  first: CalendarDate;
  last: CalendarDate;
  onPick: (date: CalendarDate) => void;
}

/** The browser's own date field, invisible over a date written in words. */
function DatePicker({ date, first, last, onPick }: DatePickerProps) {
  const text = useText();
  const locale = useLocale();
  const input = useRef<HTMLInputElement>(null);
  const isoDate = toIsoDate(date);
  const today = useToday();
  // Day, month and year are three stops of the Tab key. The written date cannot show
  // which one is being changed, so on a keyboard the browser's own field takes over.
  const [isTyping, setTyping] = useState(false);

  // Not a controlled field: typing the year 2027 passes through 0002, and putting the
  // old value back at that point would make it impossible to type.
  useEffect(() => {
    if (input.current && input.current.value !== isoDate) input.current.value = isoDate;
  }, [isoDate]);

  const change = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = fromIsoDate(event.target.value);
    if (picked && daysBetween(first, picked) >= 0 && daysBetween(picked, last) >= 0) onPick(picked);
  };

  return (
    <div className="relative flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full px-2 font-semibold text-[15px] has-focus-visible:outline-3 has-focus-visible:outline-action has-focus-visible:-outline-offset-3">
      {date.year === today.year && (
        <CalendarDays size={18} className="shrink-0 text-ink-soft" aria-hidden />
      )}
      <span className="truncate first-letter:uppercase" aria-live="polite">
        {formatDay(date, locale, today)}
      </span>
      <input
        ref={input}
        type="date"
        aria-label={text.day.pick}
        className={`absolute inset-0 size-full cursor-pointer rounded-full bg-surface px-3 outline-none ${isTyping ? '' : 'opacity-0'}`}
        defaultValue={isoDate}
        min={toIsoDate(first)}
        max={toIsoDate(last)}
        onChange={change}
        onKeyUp={() => setTyping(true)}
        onPointerDown={() => setTyping(false)}
        onBlur={() => setTyping(false)}
        onClick={(event) => event.currentTarget.showPicker?.()}
      />
    </div>
  );
}
