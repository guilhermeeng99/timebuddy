import { RotateCcw } from 'lucide-react';
import { useSyncExternalStore } from 'react';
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

/**
 * Room for the longest answer and for the button from the start: choosing an hour must not
 * push the board away from under the finger that is choosing it. That is four lines on the
 * narrowest phones, then three, then two.
 */
const ROOM = 'min-h-[94px] min-[390px]:min-h-[75px] md:min-h-[52px]';
/** One line more up to 1024 px, for "Not counting Olympus." */
const ROOM_WITH_UNKNOWN = 'min-h-[117px] min-[390px]:min-h-[99px] md:min-h-[75px] lg:min-h-[52px]';

/** The answer in one sentence, and what happens at the chosen hour. */
export function Summary() {
  const { moment } = useServices();
  const text = useText();
  const chosen = useChosen();
  const isAlone = useMeeting().total < 2;
  const hasUnknown = useUnknownCities().length > 0;
  // Only a wide screen has room for both sentences.
  const hasHourAnswer = chosen !== null && !isAlone;
  const backToNow = () => {
    moment.choose(null);
    focusLater(HANDLE_ID);
  };
  return (
    <div
      className={`flex items-center justify-between gap-4 ${hasUnknown ? ROOM_WITH_UNKNOWN : ROOM}`}
    >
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

/** What fits in the lines kept for the sentence. The rest is on the lines of the board. */
interface Room {
  /** Up to this many cities are all named. */
  all: number;
  /** Of a longer list, this many are, and the others counted. */
  first: number;
  letters: number;
}

const NARROW: Room = { all: 2, first: 2, letters: 16 };
// Where the fourth name fits, "and 1 more" would only hide it.
const WIDE: Room = { all: 4, first: 3, letters: 20 };
/** For what only comes along, after a sentence that has already used the lines. */
const ONE_NAME = { all: 1, first: 1 };

const narrowScreen = matchMedia('(width < 64rem)');

function followScreen(listener: () => void): () => void {
  narrowScreen.addEventListener('change', listener);
  return () => narrowScreen.removeEventListener('change', listener);
}

const useRoom = (): Room =>
  useSyncExternalStore(followScreen, () => (narrowScreen.matches ? NARROW : WIDE));

/** A nickname can have 40 letters, and three of those fill a phone. */
function cut(name: string, { letters }: Room): string {
  const all = [...name];
  if (all.length <= letters) return name;
  const kept = all.slice(0, letters - 1).join('');
  return `${kept.trimEnd()}…`;
}

const shorten = (cities: string[], room: Room, text: Messages) =>
  cities.length <= room.all
    ? cities
    : [...cities.slice(0, room.first), text.summary.moreCities(cities.length - room.first)];

/** What the person calls them, in as many names as a sentence takes. */
function useShortNames(limit: Partial<Room> = {}): (cities: SavedCity[]) => string[] {
  const text = useText();
  const language = useLanguage();
  const room = { ...useRoom(), ...limit };
  return (cities) =>
    shorten(
      cities.map((city) => cut(city.nickname ?? savedName(city, language), room)),
      room,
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

const useUnknownCities = (): SavedCity[] =>
  allCities(useBoard()).filter(({ zoneId }) => !zones.has(zoneId));

/** "Everyone" would be a lie about a city whose zone nobody knows. */
function NotCounted() {
  const text = useText();
  const shortNames = useShortNames(ONE_NAME);
  const unknown = useUnknownCities();
  return unknown.length > 0 && text.summary.without(shortNames(unknown));
}
