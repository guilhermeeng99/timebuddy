import { CalendarPlus, Download } from 'lucide-react';
import { useId, useState } from 'react';
import { allCities, savedName } from '../board/board';
import { type CalendarEvent, googleCalendarUrl, icsFile } from '../share/calendar';
import { writeSharedHash } from '../share/link';
import { formatClock, formatDay } from '../time/format';
import { zones } from '../time/zone-table';
import { Button, linkButton } from './controls';
import { Dialog } from './Dialog';
import { CopyButton, inputLook, Section, Select } from './fields';
import { usePanelText } from './panel-text';
import {
  useBoard,
  useChosen,
  useInstant,
  useLanguage,
  useLocale,
  usePreferences,
  useServices,
  useToday,
} from './services';

const DURATIONS = [15, 30, 45, 60, 90, 120];

/** Three ways to pass a moment on: a link, plain text and a calendar. */
export function SharePanel() {
  const text = usePanelText();
  const { view } = useServices();
  const board = useBoard();
  const chosen = useChosen();
  const times = useTimes();
  const address = `${location.origin}${location.pathname}`;
  const link = `${address}${writeSharedHash({ board, utcInstant: chosen })}`;
  return (
    <Dialog title={text.share.title} onClose={() => view.setState({ panel: null })}>
      {chosen === null && <p className="-mt-3 text-ink-soft">{text.share.now}</p>}
      <Section title={text.share.link}>
        <p className="text-ink-soft">
          {chosen === null ? text.share.linkHintNow : text.share.linkHint}
        </p>
        <CopyButton value={link} isHidden>
          {text.share.copyLink}
        </CopyButton>
      </Section>
      <Section title={text.share.text}>
        <pre className="select-all whitespace-pre-wrap rounded-2xl bg-canvas p-4 font-sans text-[15px] tabular-nums">
          {times}
        </pre>
        <CopyButton value={times}>{text.share.copyText}</CopyButton>
      </Section>
      <CalendarSection details={times} />
    </Dialog>
  );
}

/** "Lisbon: 15:30 (Thu, 4 Mar)", one city per line. */
function useTimes(): string {
  const text = usePanelText();
  const language = useLanguage();
  const locale = useLocale();
  const instant = useInstant();
  const today = useToday();
  const { clock } = usePreferences();
  return allCities(useBoard())
    .filter(({ zoneId }) => zones.has(zoneId))
    .map((city) => {
      const local = zones.localAt(city.zoneId, instant);
      const day = formatDay(local, locale, today);
      return text.share.lineDay(savedName(city, language), formatClock(local, clock), day);
    })
    .join('\n');
}

function CalendarSection({ details }: { details: string }) {
  const text = usePanelText();
  const id = useId();
  const { clock } = useServices();
  const utcInstant = useInstant();
  const [title, setTitle] = useState(text.share.eventDefault);
  const [minutes, setMinutes] = useState(30);
  const event: CalendarEvent = {
    title: title.trim() || text.share.eventDefault,
    details,
    utcInstant,
    minutes,
  };
  return (
    <Section title={text.share.calendar}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2.5">
        <label htmlFor={`${id}-title`} className="text-ink-soft text-sm">
          {text.share.eventTitle}
        </label>
        <label htmlFor={`${id}-length`} className="text-ink-soft text-sm">
          {text.share.duration}
        </label>
        <input
          id={`${id}-title`}
          className={inputLook}
          value={title}
          onChange={(change) => setTitle(change.target.value)}
        />
        <Select
          id={`${id}-length`}
          value={minutes}
          onChange={(change) => setMinutes(Number(change.target.value))}
        >
          {DURATIONS.map((length) => (
            <option key={length} value={length}>
              {text.share.minutes(length)}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex flex-wrap gap-2.5">
        <a
          className={linkButton}
          href={googleCalendarUrl(event)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <CalendarPlus size={18} aria-hidden />
          {text.share.google}
        </a>
        <Button onClick={() => download(icsFile(event, clock.now()))}>
          <Download size={18} aria-hidden />
          {text.share.file}
        </Button>
      </div>
    </Section>
  );
}

function download(content: string): void {
  const address = URL.createObjectURL(new Blob([content], { type: 'text/calendar' }));
  const link = document.createElement('a');
  link.href = address;
  link.download = 'timebuddy.ics';
  link.click();
  // Safari reads the file after the click returns.
  setTimeout(() => URL.revokeObjectURL(address), 10_000);
}
