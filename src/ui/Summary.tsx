import { RotateCcw } from 'lucide-react';
import { allCities, type SavedCity, savedName } from '../board/board';
import type { Messages } from '../i18n/en';
import { hourBand, isReachable } from '../time/band';
import { formatClock } from '../time/format';
import { zones } from '../time/zone-table';
import { Button } from './controls';
import { focusLater } from './focus-later';
import { HANDLE_ID } from './Ruler';
import {
  useBoard,
  useChosen,
  useGridName,
  useGridZone,
  useLanguage,
  useMeeting,
  usePreferences,
  useServices,
  useText,
} from './services';

/** The answer in one sentence, and what happens at the chosen hour. */
export function Summary() {
  const { moment } = useServices();
  const text = useText();
  const chosen = useChosen();
  const isAlone = useMeeting().total < 2;
  const hasHourAnswer = chosen !== null && !isAlone;
  const backToNow = () => {
    moment.choose(null);
    focusLater(HANDLE_ID);
  };
  return (
    // Room for the longest answer and for the button from the start: choosing an hour
    // must not push the board away from under the finger that is choosing it. Only a wide
    // screen has room for both sentences.
    <div className="flex min-h-[72px] items-center justify-between gap-4 sm:min-h-[52px]">
      <div className="min-w-0 flex-1 text-[17px] leading-snug sm:text-lg">
        <p className={`text-pretty font-semibold ${hasHourAnswer ? 'max-xl:hidden' : ''}`}>
          <DayAnswer /> <NotCounted />
        </p>
        <p aria-live="polite" className="text-pretty empty:hidden max-xl:font-semibold">
          {hasHourAnswer && (
            <>
              <HourAnswer utcInstant={chosen} />{' '}
              <span className="xl:hidden">
                <NotCounted />
              </span>
            </>
          )}
        </p>
      </div>
      <Button
        look="bar"
        className={`max-sm:px-3 ${chosen === null ? 'invisible' : ''}`}
        onClick={backToNow}
      >
        <RotateCcw size={18} aria-hidden />
        <span className="max-sm:sr-only">{text.day.backToNow}</span>
      </Button>
    </div>
  );
}

function DayAnswer() {
  const text = useText();
  const gridZone = useGridZone();
  const gridName = useGridName();
  const { clock } = usePreferences();
  const { meeting, total } = useMeeting();
  const time = (utcInstant: number) => formatClock(zones.localAt(gridZone, utcInstant), clock);
  if (total < 2) return text.summary.alone;
  if (meeting.spans.length) {
    const spans = meeting.spans.map(({ from, until }) =>
      text.summary.span(time(from), time(until)),
    );
    return text.summary.shared(spans, gridName);
  }
  const { best } = meeting;
  if (!best || best.count < 2) return text.summary.noneAtAll;
  return text.summary.best(time(best.from), time(best.until), best.count, total);
}

const MOST_NAMES = 3;

const shorten = (names: string[], text: Messages) =>
  names.length <= MOST_NAMES + 1
    ? names
    : [...names.slice(0, MOST_NAMES), text.summary.moreCities(names.length - MOST_NAMES)];

/** What the person calls them, in as many names as a sentence takes. */
function useShortNames(): (cities: SavedCity[]) => string[] {
  const text = useText();
  const language = useLanguage();
  return (cities) =>
    shorten(
      cities.map((city) => city.nickname ?? savedName(city, language)),
      text,
    );
}

function HourAnswer({ utcInstant }: { utcInstant: number }) {
  const text = useText();
  const gridZone = useGridZone();
  const gridName = useGridName();
  const shortNames = useShortNames();
  const { clock, workingHours } = usePreferences();
  const time = formatClock(zones.localAt(gridZone, utcInstant), clock);
  const isAway = ({ zoneId }: SavedCity) =>
    zones.has(zoneId) &&
    !isReachable(hourBand(zones.localAt(zoneId, utcInstant).hour, workingHours));
  const away = allCities(useBoard()).filter(isAway);
  return away.length
    ? text.summary.fails(time, gridName, shortNames(away))
    : text.summary.works(time, gridName);
}

/** "Everyone" would be a lie about a city whose zone nobody knows. */
function NotCounted() {
  const text = useText();
  const shortNames = useShortNames();
  const unknown = allCities(useBoard()).filter(({ zoneId }) => !zones.has(zoneId));
  return unknown.length > 0 && text.summary.without(shortNames(unknown));
}
