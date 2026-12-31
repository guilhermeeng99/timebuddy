import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { type ChangeEvent, type FocusEvent, useEffect, useRef, useState } from 'react';
import { text } from '../text/app';
import { addDays, dateLimits, daysBetween, fromIsoDate, toIsoDate } from '../time/dates';
import { formatDay } from '../time/format';
import { zones } from '../time/zone-table';
import type { CalendarDate } from '../time/zones';
import { IconButton } from './controls';
import { STEP } from './moment';
import { useBoard, useGridZone, useLocale, useServices, useShownDate, useToday } from './services';
import { useClockChangeNotice } from './use-clock-change-notice';

/** The date on the board: one day back, one ahead, or any other. */
export function DayBar() {
  const date = useShownDate();
  const { first, last } = dateLimits(zones, useToday());
  const show = useShowDate();
  // Said to be disabled, and not made so: the browser would take the focus away.
  const isFirst = daysBetween(first, date) <= 0;
  const isLast = daysBetween(date, last) <= 0;
  // Widths in px, as the column is: with a larger font, rem would take the room of the date.
  return (
    <fieldset className="flex h-11 min-w-0 items-center" aria-label={text.day.label}>
      <IconButton
        label={text.day.previous}
        className="press-left -ml-[12px] w-[44px]"
        aria-disabled={isFirst}
        onClick={() => isFirst || show(addDays(date, -1))}
      >
        <ChevronLeft aria-hidden />
      </IconButton>
      <DatePicker date={date} first={first} last={last} onPick={show} />
      <IconButton
        label={text.day.next}
        className="press-right w-[44px]"
        aria-disabled={isLast}
        onClick={() => isLast || show(addDays(date, 1))}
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
  return (date: CalendarDate) => {
    const missed = moment.missed();
    // The day after has the time back, unless the hours at the top are another city's now.
    const isBack = missed?.zoneId === zoneId;
    const { hour, minute } = isBack ? missed : zones.localAt(zoneId, moment.instant());
    const resolved = zones.instantOf(zoneId, date, hour, minute);
    if (!resolved.skippedMinutes) return moment.choose(resolved.utcInstant);
    // In Nuuk the jump ends at midnight, which would skip the date that was asked for.
    const at = Math.min(resolved.utcInstant, zones.dayBounds(zoneId, date).end - STEP);
    moment.choose(at, { zoneId, hour, minute });
    view.setState({ notice: describe(home, resolved, at) });
  };
}

interface DatePickerProps {
  date: CalendarDate;
  first: CalendarDate;
  last: CalendarDate;
  onPick: (date: CalendarDate) => void;
}

/** Which side a new date comes in from: the one it is on in the calendar. */
function useWay(isoDate: string): string {
  const [last, setLast] = useState({ isoDate, way: '' });
  if (last.isoDate === isoDate) return last.way;
  const way = isoDate > last.isoDate ? 'slide-next' : 'slide-previous';
  setLast({ isoDate, way });
  return way;
}

/** The browser's own date field, invisible over a date written in words. */
function DatePicker({ date, first, last, onPick }: DatePickerProps) {
  const locale = useLocale();
  const { moment, view } = useServices();
  const input = useRef<HTMLInputElement>(null);
  const isoDate = toIsoDate(date);
  const today = useToday();
  // Day, month and year are three stops of the Tab key. The written date cannot show
  // which one is being changed, so on a keyboard the browser's own field takes over.
  const [isTyping, setTyping] = useState(false);
  const way = useWay(isoDate);

  // Not a controlled field: typing the year 2027 passes through 0002, and putting the
  // old value back at that point would make it impossible to type.
  useEffect(() => {
    if (input.current && input.current.value !== isoDate) input.current.value = isoDate;
  }, [isoDate]);

  const change = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = fromIsoDate(event.target.value);
    // The year is not all there yet: 2050 passes through 0002, 0020 and 0205.
    if (!picked || picked.year < 1000) return;
    if (daysBetween(first, picked) >= 0 && daysBetween(picked, last) >= 0) return onPick(picked);
    view.setState({ notice: { text: text.day.limit, about: moment.chosen() } });
  };

  // What was typed and not taken must not pass for the date on the board.
  const leave = (event: FocusEvent<HTMLInputElement>) => {
    event.target.value = isoDate;
    setTyping(false);
  };

  return (
    <div className="relative flex min-h-11 min-w-0 flex-1 items-center justify-center gap-[8px] rounded-full px-[8px] font-semibold text-[15px] has-focus-visible:outline-3 has-focus-visible:outline-action has-focus-visible:-outline-offset-3">
      {date.year === today.year && (
        <CalendarDays size={18} className="shrink-0 text-ink-soft" aria-hidden />
      )}
      <span className="truncate" aria-live="polite">
        <span key={isoDate} className={`block truncate ${way}`}>
          {formatDay(date, locale, today)}
        </span>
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
        onBlur={leave}
        onClick={(event) => event.currentTarget.showPicker?.()}
      />
    </div>
  );
}
