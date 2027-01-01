import { Settings2, Share2 } from 'lucide-react';
import { text } from '../text/app';
import { formatClock } from '../time/format';
import { partOfDay, skyAt } from '../time/sky';
import { zones } from '../time/zone-table';
import { AskBox } from './AskBox';
import { BackToNow } from './BackToNow';
import { Button, IconButton } from './controls';
import { DayBar } from './DayBar';
import { Digits } from './Digits';
import { Mark } from './Mark';
import {
  useBoard,
  useChosen,
  useGridName,
  useGridZone,
  useInstant,
  usePreferences,
  useServices,
  useShownHour,
} from './services';
import { Talk } from './Talk';

/** The sky over the person's own city at the moment on the screen, and who can talk then. */
export function SkyHeader() {
  return (
    <header className="sky" data-sky={skyAt(useShownHour(useGridZone()))}>
      <TopBar />
      <div className="sky-hero">
        <div className="sky-now">
          <div className="sky-day">
            <DayBar />
            <BackToNow />
          </div>
          <Greeting />
          <HomeClock />
        </div>
        <Talk />
      </div>
    </header>
  );
}

function TopBar() {
  const { view } = useServices();
  return (
    <div className="sky-bar">
      <h1 className="flex shrink-0 items-center gap-2.5 font-display text-[19px] max-[359px]:gap-1.5 max-[359px]:text-[15px]">
        <Mark />
        TimeBuddy
      </h1>
      <AskBox />
      <div className="sky-tools">
        <Button
          look="sky"
          className="h-[48px] max-sm:w-[48px] max-sm:px-0"
          onClick={() => view.setState({ panel: { kind: 'share' } })}
        >
          <Share2 size={18} aria-hidden />
          <span className="max-sm:sr-only">{text.bar.share}</span>
        </Button>
        <IconButton
          label={text.bar.settings}
          className="h-[48px] w-[48px] bg-surface text-ink"
          onClick={() => view.setState({ panel: { kind: 'settings' } })}
        >
          <Settings2 size={20} aria-hidden />
        </IconButton>
      </div>
    </div>
  );
}

/** "Good morning, Dublin", by the clock of the moment on the screen. */
function Greeting() {
  const hour = useShownHour(useGridZone());
  const isKnown = zones.has(useBoard().home.zoneId);
  return (
    <p className="sky-greeting">
      {isKnown ? text.sky.greeting[partOfDay(hour)] : text.sky.utc}{' '}
      <span className="font-display">{useGridName()}</span>
    </p>
  );
}

function HomeClock() {
  const instant = useInstant();
  const local = zones.localAt(useGridZone(), instant);
  const { clock, showSeconds } = usePreferences();
  const isLive = useChosen() === null;
  const hasSeconds = showSeconds && isLive;
  const [time = '', half] = formatClock(local, clock, hasSeconds).split(' ');
  return (
    <p className={`sky-clock ${hasSeconds ? 'sky-clock-long' : ''}`}>
      <Digits time={time} />
      {half && <small>{half}</small>}
    </p>
  );
}
