import { TriangleAlert } from 'lucide-react';
import { type SavedCity, savedName, savedPlace } from '../board/board';
import { text } from '../text/app';
import { daysBetween } from '../time/dates';
import { formatClock, formatDate, formatDay, formatDifference } from '../time/format';
import { zones } from '../time/zone-table';
import { type CalendarDate, DAY } from '../time/zones';
import { Digits } from './Digits';
import { ZoneLevel } from './Level';
import { Grip, HomeMark, MakeHome } from './LineControls';
import {
  useChosen,
  useGridZone,
  useInstant,
  useLocale,
  usePreferences,
  useServices,
  useShownDate,
  useToday,
  useView,
} from './services';

/** How far ahead a clock change is worth a line on the board. */
const WARNING_DAYS = 14;

interface CityLabelProps {
  city: SavedCity;
  isHome: boolean;
  isDoubtful: boolean;
  /** Which line of the board it is, or null for one that cannot change places. */
  place: number | null;
}

/** Everything about a city except its hours: name, place, clock and warnings. */
export function CityLabel({ city, isHome, isDoubtful, place }: CityLabelProps) {
  const { view } = useServices();
  const isPreview = useView((state) => state.preview !== null);
  const name = savedName(city);
  const isKnown = zones.has(city.zoneId);
  const isOwn = isHome && !isPreview;
  return (
    <div className="board-label">
      {place === null ? (
        // This line cannot be lifted.
        <ZoneLevel zoneId={city.zoneId} />
      ) : (
        <Grip city={city} name={name} place={place} />
      )}
      <div className="mr-auto min-w-0">
        <button
          type="button"
          id={rowId(city.key)}
          aria-label={text.board.open(city.nickname ? `${city.nickname}, ${name}` : name)}
          // The whole label opens it, not only the letters of the name.
          className="board-name after:absolute after:inset-0 after:content-['']"
          onClick={() => view.setState({ panel: { kind: 'city', key: city.key } })}
        >
          {city.nickname ?? name}
        </button>
        {/* Nobody needs to be told the country they live in. */}
        {(!isOwn || city.nickname) && (
          <Place city={city} name={name} isHome={isHome} isKnown={isKnown} />
        )}
        {isOwn && <HomeMark name={name} />}
        {isKnown && <ClockChangeWarning zoneId={city.zoneId} />}
        {isDoubtful && <Warning>{text.board.doubtful}</Warning>}
      </div>
      {place !== null && !isHome && isKnown && <MakeHome city={city} name={name} />}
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
  const homeZone = useGridZone();
  const instant = useInstant();
  const place = savedPlace(city);
  const difference = () =>
    formatDifference(zones.offsetAt(city.zoneId, instant) - zones.offsetAt(homeZone, instant)) ??
    text.board.sameHour;
  const where = city.nickname ? name : place === name ? null : place;
  const hasDifference = !isHome && isKnown;
  return (
    <p className="board-place">
      {where && <span className="truncate">{where}</span>}
      {/* The comma is for who hears it. */}
      {where && hasDifference && <span className="sr-only">, </span>}
      {hasDifference && <span className="board-difference">{difference()}</span>}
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
  const hasSeconds = showSeconds && isLive;
  const [time = '', half] = formatClock(local, clock, hasSeconds).split(' ');
  return (
    <div className="shrink-0 text-right">
      <p className={`board-clock ${hasSeconds ? 'board-clock-long' : ''}`}>
        <Digits time={time} />
        {half && <small>{half}</small>}
      </p>
      {days !== 0 && (
        <p className="mt-[6px] font-semibold text-[13px] text-ink-soft leading-none">
          <OtherDay date={local} days={days} />
        </p>
      )}
    </div>
  );
}

/** Kiritimati is 25 hours ahead of Pago Pago, so for an hour a day it is two dates away. */
function OtherDay({ date, days }: { date: CalendarDate; days: number }) {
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
    return (
      <Warning>
        {change.at <= instant ? text.board.clockChanged : text.board.clockChange(days)}
      </Warning>
    );
  }
  const day = formatDay(date, locale, today, 'dayMonth');
  return (
    <Warning>{days === 0 ? text.board.clockChangeThatDay : text.board.clockChangeOn(day)}</Warning>
  );
}
