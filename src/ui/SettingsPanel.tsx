import { useEffect, useId } from 'react';
import type { Preferences } from '../preferences/preferences';
import { areWorkingHoursValid, type WorkingHours, workingHoursLength } from '../time/band';
import { isTableOld } from '../time/browser';
import { fromIsoDate } from '../time/dates';
import { formatClock, formatDate } from '../time/format';
import { zones } from '../time/zone-table';
import { AccountSection } from './AccountSection';
import { Dialog } from './Dialog';
import { Choice, Section, Select } from './fields';
import { usePanelText } from './panel-text';
import { useLocale, useNow, usePreferences, useServices } from './services';

export function SettingsPanel() {
  const text = usePanelText();
  const { view, account, preferences } = useServices();
  const current = usePreferences();
  const change = (changes: Partial<Preferences>) => preferences.change(changes);

  // Google's window only opens if nothing slow happens between the click and it.
  useEffect(() => {
    account.prepare();
  }, [account]);

  /** What was asked or went wrong is not waiting there the next time. */
  const close = () => {
    account.stay();
    account.clearProblem();
    view.setState({ panel: null });
  };

  return (
    <Dialog title={text.settings.title} onClose={close}>
      <Choice
        name="theme"
        label={text.settings.theme}
        value={current.theme}
        options={text.settings.themes}
        onChange={(theme) => change({ theme })}
      />
      <Choice
        name="language"
        label={text.settings.language}
        value={current.language ?? 'system'}
        options={text.settings.languages}
        onChange={(language) => change({ language: language === 'system' ? null : language })}
      />
      <Choice
        name="clock"
        label={text.settings.clock}
        value={current.clock}
        options={text.settings.clocks}
        onChange={(clock) => change({ clock })}
      />
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 font-semibold">
        {text.settings.seconds}
        <input
          type="checkbox"
          className="size-6 accent-action"
          checked={current.showSeconds}
          onChange={(event) => change({ showSeconds: event.target.checked })}
        />
      </label>
      <WorkingHoursFields value={current.workingHours} onChange={change} />
      <AccountSection />
      <About />
    </Dialog>
  );
}

const STARTS = Array.from({ length: 24 }, (_, hour) => hour);

/** The ends that make a possible workday from `start`, in the order they come. */
const endsAfter = (start: number): number[] =>
  Array.from({ length: 24 }, (_, i) => ((start + i) % 24) + 1).filter((end) =>
    areWorkingHoursValid({ start, end }),
  );

interface WorkingHoursProps {
  value: WorkingHours;
  onChange: (changes: Partial<Preferences>) => void;
}

function WorkingHoursFields({ value, onChange }: WorkingHoursProps) {
  const text = usePanelText();
  const hintId = useId();
  /** Moves the end together with the start, so the day keeps its length. */
  const moveStart = (start: number) => {
    const end = ((start + workingHoursLength(value) - 1) % 24) + 1;
    onChange({ workingHours: { start, end } });
  };
  return (
    <fieldset aria-describedby={hintId}>
      <legend className="mb-1.5 font-semibold">{text.settings.working}</legend>
      <div className="grid gap-2.5 min-[400px]:grid-cols-2">
        <HourField
          label={text.settings.from}
          value={value.start}
          hours={STARTS}
          onChange={moveStart}
        />
        <HourField
          label={text.settings.until}
          value={value.end}
          hours={endsAfter(value.start)}
          onChange={(end) => onChange({ workingHours: { ...value, end } })}
        />
      </div>
      <p id={hintId} className="mt-1.5 text-ink-soft text-sm">
        {text.settings.workingHint}
      </p>
    </fieldset>
  );
}

interface HourFieldProps {
  label: string;
  value: number;
  hours: number[];
  onChange: (hour: number) => void;
}

function HourField({ label, value, hours, onChange }: HourFieldProps) {
  const id = useId();
  const { clock } = usePreferences();
  const show = (hour: number) => formatClock({ hour: hour % 24, minute: 0, second: 0 }, clock);
  return (
    <div className="flex items-center gap-2.5">
      <label htmlFor={id} className="min-w-9 text-ink-soft min-[400px]:min-w-0">
        {label}
      </label>
      <Select id={id} value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {hours.map((hour) => (
          <option key={hour} value={hour}>
            {show(hour)}
          </option>
        ))}
      </Select>
    </div>
  );
}

function About() {
  const text = usePanelText();
  const locale = useLocale();
  const now = useNow();
  const checked = fromIsoDate(zones.checked);
  return (
    <Section title={text.settings.about}>
      <p className="text-ink-soft">
        {checked && text.settings.zones(zones.release, formatDate(checked, locale, 'full'))}{' '}
        {isTableOld(zones, now) && text.settings.zonesOld}
      </p>
    </Section>
  );
}
