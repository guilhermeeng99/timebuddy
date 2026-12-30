import { RotateCcw } from 'lucide-react';
import { allCities, savedName } from '../board/board';
import type { Messages } from '../i18n/en';
import { hourBand, isReachable } from '../time/band';
import { formatClock } from '../time/format';
import { zones } from '../time/zone-table';
import { Button } from './controls';
import {
  useBoard,
  useChosen,
  useGridZone,
  useLanguage,
  useMeeting,
  usePreferences,
  useServices,
  useShownDay,
  useText,
} from './services';

/** The answer in one sentence, and what happens at the chosen hour. */
export function Summary() {
  const { moment } = useServices();
  const text = useText();
  const chosen = useChosen();
  const isAlone = useBoard().cities.length === 0;
  return (
    // Room for two lines from the start, so choosing an hour does not push the board down.
    <div className="flex min-h-[52px] items-center justify-between gap-4">
      <div className="min-w-0 flex-1 text-[17px] leading-snug sm:text-lg">
        <p className={`text-pretty font-semibold ${chosen === null ? '' : 'max-sm:hidden'}`}>
          <DayAnswer />
        </p>
        <p aria-live="polite" className="text-pretty empty:hidden max-sm:font-semibold">
          {chosen !== null && !isAlone && <HourAnswer utcInstant={chosen} />}
        </p>
      </div>
      {chosen !== null && (
        <Button look="bar" className="max-sm:px-3" onClick={() => moment.choose(null)}>
          <RotateCcw size={18} aria-hidden />
          <span className="max-sm:sr-only">{text.day.backToNow}</span>
        </Button>
      )}
    </div>
  );
}

function DayAnswer() {
  const text = useText();
  const language = useLanguage();
  const gridZone = useGridZone();
  const { clock } = usePreferences();
  const { home } = useBoard();
  const day = useShownDay();
  const { meeting, total } = useMeeting();
  const time = (utcInstant: number) => formatClock(zones.localAt(gridZone, utcInstant), clock);
  if (total < 2) return text.summary.alone;
  if (meeting.spans.length) {
    const isWholeDay = (from: number, until: number) => from === day.from && until === day.until;
    const spans = meeting.spans.map(({ from, until }) =>
      isWholeDay(from, until) ? text.summary.wholeDay : text.summary.span(time(from), time(until)),
    );
    return text.summary.shared(spans, savedName(home, language));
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

function HourAnswer({ utcInstant }: { utcInstant: number }) {
  const text = useText();
  const language = useLanguage();
  const board = useBoard();
  const gridZone = useGridZone();
  const { clock, workingHours } = usePreferences();
  const time = formatClock(zones.localAt(gridZone, utcInstant), clock);
  const home = savedName(board.home, language);
  const isAway = (zoneId: string) =>
    zones.has(zoneId) &&
    !isReachable(hourBand(zones.localAt(zoneId, utcInstant).hour, workingHours));
  const away = allCities(board)
    .filter(({ zoneId }) => isAway(zoneId))
    .map((city) => city.nickname ?? savedName(city, language));
  return away.length
    ? text.summary.fails(time, home, shorten(away, text))
    : text.summary.works(time, home);
}
