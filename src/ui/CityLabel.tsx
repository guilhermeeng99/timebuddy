import { TriangleAlert } from 'lucide-react';
import { type SavedCity, savedName, savedPlace } from '../board/board';
import { daysBetween } from '../time/dates';
import { formatClock, formatDate, formatDay, formatDifference } from '../time/format';
import { zones } from '../time/zone-table';
import { type CalendarDate, DAY } from '../time/zones';
import {
  useChosen,
  useGridZone,
  useInstant,
  useLanguage,
  useLocale,
  usePreferences,
  useServices,
  useShownDate,
  useText,
  useToday,
  useView,
} from './services';

/** How far ahead a clock change is worth a line on the board. */
const WARNING_DAYS = 14;

interface CityLabelProps {
  city: SavedCity;
  isHome: boolean;
  isDoubtful: boolean;
}

/** Everything about a city except its hours: name, place, clock and warnings. */
export function CityLabel({ city, isHome, isDoubtful }: CityLabelProps) {
  const text = useText();
  const language = useLanguage();
  const { view } = useServices();
  const name = savedName(city, language);
  const isKnown = zones.has(city.zoneId);
  return (
    <div className="board-label grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-1.5">
      <div className="board-label-text">
        <button
          type="button"
          id={rowId(city.key)}
          aria-label={text.board.open(city.nickname ? `${city.nickname}, ${name}` : name)}
          // The whole label opens it, not only the letters of the name.
          // The margin is for the hours under it, when a phone scrolls to this line.
          className="block max-w-full scroll-mb-[88px] truncate text-left font-semibold text-[17px] leading-tight after:absolute after:inset-0 after:content-[''] hover:underline"
          onClick={() => view.setState({ panel: { kind: 'city', key: city.key } })}
        >
          {city.nickname ?? name}
        </button>
        <Place city={city} name={name} isHome={isHome} isKnown={isKnown} />
        {isKnown && <ClockChangeWarning zoneId={city.zoneId} />}
        {isDoubtful && <Warning>{text.board.doubtful}</Warning>}
      </div>
      {isKnown && <RowClock zoneId={city.zoneId} />}
    </div>
  );
}

export const rowId = (key: string) => `city-${key}`;

function Warning({ children }: { children: string }) {
  return (
    <p className="mt-0.5 flex items-start gap-1 text-[13px] text-ink leading-snug">
      <TriangleAlert size={14} className="mt-0.5 shrink-0" aria-hidden />
      {children}
    </p>
  );
}

interface PlaceProps {
  city: SavedCity;
  name: string;
  isHome: boolean;
  isKnown: boolean;
}

/** "Portugal, +3h". The difference belongs to the moment on the screen (rule 2). */
function Place({ city, name, isHome, isKnown }: PlaceProps) {
  const text = useText();
  const language = useLanguage();
  const homeZone = useGridZone();
  const instant = useInstant();
  const place = savedPlace(city, language);
  const difference = () =>
    formatDifference(zones.offsetAt(city.zoneId, instant) - zones.offsetAt(homeZone, instant)) ??
    text.board.sameHour;
  const isPreview = useView((view) => view.preview !== null);
  const role = isHome ? (isPreview ? null : text.board.home) : isKnown ? difference() : null;
  const parts = [city.nickname ? name : place === name ? null : place, role];
  return (
    <p className="truncate text-[13.5px] text-ink-soft leading-snug">
      {parts.filter(Boolean).join(', ')}
    </p>
  );
}

function RowClock({ zoneId }: { zoneId: string }) {
  const homeZone = useGridZone();
  const instant = useInstant();
  const { clock, showSeconds } = usePreferences();
  const local = zones.localAt(zoneId, instant);
  const days = daysBetween(zones.localAt(homeZone, instant), local);
  const isLive = useChosen() === null;
  const [time, half] = formatClock(local, clock, showSeconds && isLive).split(' ');
  return (
    <div className="board-label-text text-right">
      <p className="font-semibold text-[27px] tabular-nums leading-none tracking-tight">
        {time}
        {half && <span className="ml-1 text-[13px] tracking-normal">{half}</span>}
      </p>
      {days !== 0 && (
        <p className="mt-1 text-[13px] text-ink-soft leading-none">
          <OtherDay date={local} days={days} />
        </p>
      )}
    </div>
  );
}

/** Kiritimati is 25 hours ahead of Pago Pago, so for an hour a day it is two dates away. */
function OtherDay({ date, days }: { date: CalendarDate; days: number }) {
  const text = useText();
  const locale = useLocale();
  if (Math.abs(days) > 1) return formatDate(date, locale, 'dayMonth');
  return days < 0 ? text.day.delta.yesterday : text.day.delta.tomorrow;
}

/**
 * Speaks from the moment on the screen. From today it counts the days on the home calendar,
 * where the change may come tonight while it is already tomorrow in the city. On any other
 * date it names the day, and that is the city's own, as in its panel and in its row.
 */
function ClockChangeWarning({ zoneId }: { zoneId: string }) {
  const { board: text } = useText();
  const locale = useLocale();
  const today = useToday();
  const shown = useShownDate();
  const instant = useInstant();
  const homeZone = useGridZone();
  const isToday = daysBetween(today, shown) === 0;
  const calendar = isToday ? homeZone : zoneId;
  const { start } = zones.dayBounds(calendar, shown);
  const change = zones.changesBetween(zoneId, start, start + WARNING_DAYS * DAY)[0];
  if (!change) return null;
  const date = zones.localAt(calendar, change.at);
  const days = daysBetween(shown, date);
  if (isToday) {
    return <Warning>{change.at <= instant ? text.clockChanged : text.clockChange(days)}</Warning>;
  }
  const day = formatDay(date, locale, today, 'dayMonth');
  return <Warning>{days === 0 ? text.clockChangeThatDay : text.clockChangeOn(day)}</Warning>;
}
