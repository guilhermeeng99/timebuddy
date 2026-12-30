import { type SavedCity, savedName } from '../board/board';
import { formatClock } from '../time/format';
import { zones } from '../time/zone-table';
import type { Resolution } from '../time/zones';
import { focusLater } from './focus-later';
import { HANDLE_ID } from './Ruler';
import { useLanguage, usePreferences, useServices, useText } from './services';
import type { Notice } from './view';

const MINUTES_IN_DAY = 24 * 60;

type Describe = (city: SavedCity, resolved: Resolution, shown?: number) => Notice | null;

/**
 * A time the clock jumped over, or went through twice, needs a word (rule 3). `shown` is
 * for when the screen stops at another instant than the one it resolved to.
 */
export function useClockChangeNotice(): Describe {
  const { moment } = useServices();
  const text = useText();
  const language = useLanguage();
  const { clock } = usePreferences();
  return (city, { utcInstant, later, skippedMinutes }, shown = utcInstant) => {
    const name = savedName(city, language);
    const timeAt = (instant: number) => formatClock(zones.localAt(city.zoneId, instant), clock);
    if (later !== null) {
      const run = () => {
        moment.choose(later);
        focusLater(HANDLE_ID);
      };
      const action = { label: text.board.seeSecond, run };
      return { text: text.board.twice(timeAt(utcInstant), name), action, about: shown };
    }
    if (!skippedMinutes) return null;
    const { hour, minute } = zones.localAt(city.zoneId, utcInstant);
    // In Nuuk the jump ends at midnight, so 23:30 comes out as 00:30.
    const minutes = (hour * 60 + minute - skippedMinutes + MINUTES_IN_DAY) % MINUTES_IN_DAY;
    const asked = { hour: Math.floor(minutes / 60), minute: minutes % 60, second: 0 };
    const said = text.board.skipped(formatClock(asked, clock), name);
    const isAfter = shown === utcInstant;
    return { text: isAfter ? `${said} ${text.board.hourAfter}` : said, about: shown };
  };
}
