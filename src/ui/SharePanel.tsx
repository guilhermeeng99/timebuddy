import { CalendarPlus, Download } from 'lucide-react';
import { useId, useState } from 'react';
import { allCities, savedName } from '../board/board';
import { type CalendarEvent, googleCalendarUrl, icsFile } from '../share/calendar';
import { writeSharedHash } from '../share/link';
import { panelText } from '../text/panels';
import { formatClock, formatDay } from '../time/format';
import { zones } from '../time/zone-table';
import { Button, linkButton } from './controls';
import { Dialog } from './Dialog';
import { CopyButton, inputLook, Section, Select } from './fields';
import {
  useBoard,
  useChosen,
  useInstant,
  useLocale,
  usePreferences,
  useServices,
  useToday,
} from './services';

const DURATIONS = [15, 30, 45, 60, 90, 120];

/** Three ways to pass a moment on: a link, plain text and a calendar. */
export function SharePanel() {
  const { view } = useServices();
  const board = useBoard();
  const chosen = useChosen();
  const times = useTimes();
  const address = `${location.origin}${location.pathname}`;
  const link = `${address}${writeSharedHash({ board, utcInstant: chosen })}`;
  return (
    <Dialog title={panelText.share.title} onClose={() => view.setState({ panel: null })}>
      {chosen === null && <p className="-mt-3 text-ink-soft">{panelText.share.now}</p>}
      <Section title={panelText.share.link}>
        <p className="text-ink-soft">
          {chosen === null ? panelText.share.linkHintNow : panelText.share.linkHint}
        </p>
        <CopyButton value={link} isHidden>
          {panelText.share.copyLink}
        </CopyButton>
      </Section>
      <Section title={panelText.share.text}>
        <pre className="select-all whitespace-pre-wrap rounded-2xl bg-canvas p-4 font-sans text-[15px] tabular-nums">
          {times}
        </pre>
        <CopyButton value={times}>{panelText.share.copyText}</CopyButton>
      </Section>
      <CalendarSection details={times} />
    </Dialog>
  );
}

/** "Lisbon: 15:30 (Thu, 4 Mar)", one city per line. */
function useTimes(): string {
  const locale = useLocale();
  const instant = useInstant();
  const today = useToday();
  const { clock } = usePreferences();
  return allCities(useBoard())
    .filter(({ zoneId }) => zones.has(zoneId))
    .map((city) => {
      const local = zones.localAt(city.zoneId, instant);
      const day = formatDay(local, locale, today);
      return panelText.share.lineDay(savedName(city), formatClock(local, clock), day);
    })
    .join('\n');
}

function CalendarSection({ details }: { details: string }) {
  const id = useId();
  const { clock } = useServices();
  const utcInstant = useInstant();
  const [title, setTitle] = useState(panelText.share.eventDefault);
  const [minutes, setMinutes] = useState(30);
  const event: CalendarEvent = {
    title: title.trim() || panelText.share.eventDefault,
    details,
    utcInstant,
    minutes,
  };
  return (
    <Section title={panelText.share.calendar}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2.5">
        <label htmlFor={`${id}-title`} className="text-ink-soft text-sm">
          {panelText.share.eventTitle}
        </label>
        <label htmlFor={`${id}-length`} className="text-ink-soft text-sm">
          {panelText.share.duration}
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
              {panelText.share.minutes(length)}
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
          {panelText.share.google}
        </a>
        <Button onClick={() => download(icsFile(event, clock.now()))}>
          <Download size={18} aria-hidden />
          {panelText.share.file}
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
