import { Search, X } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import type { Asked } from '../ask/read';
import type { Answers, Suggestion } from '../ask/suggest';
import { savedCountry, savedName } from '../board/board';
import { text } from '../text/app';
import { formatClock, formatDay, readsMonthFirst } from '../time/format';
import { zones } from '../time/zone-table';
import { IconButton } from './controls';
import { play } from './motion';
import {
  useBoard,
  useGridName,
  useGridZone,
  useLocale,
  useNow,
  usePreferences,
  useShownDate,
  useToday,
  useView,
} from './services';
import { usePick } from './use-pick';
import { type Reader, useReader } from './use-reader';

/** The text field, for whoever sends the focus to it. */
export const ASK_ID = 'ask';

const keyOf = (option: Suggestion) => (option.kind === 'now' ? 'now' : option.city.key);
const optionId = (listId: string, index: number) => `${listId}-${index}`;

/** Shakes its head at an Enter that has nothing to choose. */
const refuse = (frame: HTMLElement | null) =>
  frame &&
  play(
    frame,
    [0, -9, 8, -5, 3, 0].map((by) => ({ translate: `${by}px 0` })),
    { duration: 380, curve: 'out' },
  );

/**
 * One box for everything: a city to add, or a time to convert. It follows the ARIA
 * combobox pattern: the focus stays in the text and the arrows walk the list.
 */
export function AskBox() {
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState('');
  const [isOpen, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const { reader, load } = useReader();
  const answer = useAnswer(typed);
  const { asked, options, isOutOfReach } = answer(reader);
  const pick = usePick();
  /** The text that an Enter is waiting with, until its reader arrives. */
  const entered = useRef('');
  useSlashKey(input);

  const isShown = isOpen && asked !== null;

  const write = (value: string) => {
    entered.current = '';
    setTyped(value);
    setActive(0);
  };

  const choose = (option: Suggestion | undefined) => {
    if (!option) return;
    write('');
    setOpen(false);
    pick(option);
  };

  /** Somebody typed faster than the reader arrived. Changing the text takes the Enter back. */
  const chooseOnArrival = async () => {
    entered.current = typed;
    const arrived = await load();
    if (!typed || entered.current !== typed) return;
    entered.current = '';
    choose(answer(arrived).options[0]);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && options.length) {
      event.preventDefault();
      setOpen(true);
      setActive((active + step + options.length) % options.length);
    }
    if (event.key === 'Enter') {
      // The rest of this key press would open the line that the focus moves on to.
      event.preventDefault();
      if (reader && typed.trim() && !options.length) refuse(frame.current);
      else if (reader) choose(options[active]);
      else void chooseOnArrival();
    }
    if (event.key === 'Escape') {
      if (isShown) setOpen(false);
      else write('');
    }
  };

  return (
    <div className="ask">
      <div
        ref={frame}
        className="ask-frame flex h-13 items-center gap-2.5 rounded-[18px] bg-surface pr-1.5 pl-4 text-ink"
      >
        <Search size={20} className="shrink-0" strokeWidth={2.6} aria-hidden />
        <input
          ref={input}
          id={ASK_ID}
          type="text"
          role="combobox"
          aria-label={text.ask.label}
          aria-expanded={isShown}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={isShown && options.length ? optionId(listId, active) : undefined}
          placeholder={text.ask.placeholder}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="go"
          className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-soft placeholder:opacity-100"
          value={typed}
          onChange={(event) => {
            write(event.target.value);
            setOpen(true);
            void load();
          }}
          onFocus={() => {
            setOpen(true);
            void load();
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
        {typed && (
          <IconButton
            label={text.ask.clear}
            className="pop size-10"
            onClick={() => {
              write('');
              input.current?.focus();
            }}
          >
            <X size={18} aria-hidden />
          </IconButton>
        )}
      </div>
      <div
        className={`ask-list absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-[22px] border border-line bg-surface p-2 text-ink floating ${isShown ? '' : 'hidden'}`}
      >
        <OptionList
          id={listId}
          options={options}
          active={active}
          onPoint={setActive}
          onPick={choose}
        />
        <p role="status" className="px-3.5 py-2.5 text-[15px] text-ink-soft empty:hidden">
          {isShown && asked?.impossible && text.ask.impossible(asked.impossible)}
          {isShown &&
            !asked?.impossible &&
            !options.length &&
            (isOutOfReach ? text.day.limit : text.ask.nothing(typed.trim()))}
        </p>
      </div>
    </div>
  );
}

interface OptionListProps {
  id: string;
  options: Suggestion[];
  active: number;
  onPoint: (index: number) => void;
  onPick: (option: Suggestion) => void;
}

function OptionList({ id, options, active, onPoint, onPick }: OptionListProps) {
  return (
    <div role="listbox" id={id} aria-label={text.ask.options}>
      {options.map((option, index) => (
        // biome-ignore lint/a11y/useKeyWithClickEvents: the keys are read by the input, which keeps the focus
        <div
          key={`${option.kind}-${keyOf(option)}`}
          id={optionId(id, index)}
          role="option"
          tabIndex={-1}
          aria-selected={index === active}
          style={{ '--i': index }}
          className="ask-option cursor-pointer rounded-2xl px-3.5 py-2.5 aria-selected:bg-soft"
          onPointerMove={() => onPoint(index)}
          // Before the click, or the input would lose the focus and close the list.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onPick(option)}
        >
          <OptionText option={option} />
        </div>
      ))}
    </div>
  );
}

/** Gives the function that answers what was typed, for the reader that is there by then. */
function useAnswer(typed: string) {
  const board = useBoard();
  const gridZone = useGridZone();
  const day = useShownDate();
  const now = useNow();
  return (reader: Reader | null): { asked: Asked | null } & Answers => {
    if (!reader || !typed.trim()) return { asked: null, options: [], isOutOfReach: false };
    // By the browser's own language, and not by the one of the dates on the screen: for
    // somebody in Brazil 3/4 is 3 April.
    const asked = reader.readRequest(typed, { monthFirst: readsMonthFirst(navigator.language) });
    return { asked, ...reader.suggest(asked, { zones, board, gridZone, day, now }) };
  };
}

function OptionText({ option }: { option: Suggestion }) {
  const locale = useLocale();
  const gridZone = useGridZone();
  const gridName = useGridName();
  const today = useToday();
  const { clock } = usePreferences();
  const isPreview = useView((view) => view.preview !== null);
  if (option.kind === 'now') return <OptionLines title={text.ask.now} />;
  const { city } = option;
  const name = savedName(city);
  if (option.kind === 'add') {
    // Somebody else's board does not change, so there it only comes along.
    const title = isPreview ? text.ask.compare(name) : text.ask.add(name);
    return <OptionLines title={title} detail={savedCountry(city)} />;
  }
  if (option.kind === 'show') {
    const detail = isPreview ? text.ask.onScreen : text.ask.alreadyThere;
    return <OptionLines title={text.ask.show(name)} detail={detail} />;
  }
  const { utcInstant } = option.moment;
  const there = zones.localAt(city.zoneId, utcInstant);
  const here = zones.localAt(gridZone, utcInstant);
  const day = formatDay(here, locale, today);
  return (
    <OptionLines
      title={text.ask.moment(formatClock(there, clock), name)}
      detail={text.ask.momentHere(formatClock(here, clock), day, gridName)}
    />
  );
}

function OptionLines({ title, detail }: { title: string; detail?: string | null }) {
  return (
    <>
      <span className="block font-semibold leading-snug">{title}</span>
      {detail && <span className="block text-ink-soft text-sm leading-snug">{detail}</span>}
    </>
  );
}

/** "/" jumps to the box from anywhere that is not already taking text. */
function useSlashKey(input: React.RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    const focus = (event: globalThis.KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (target instanceof Element && target.closest('input, select, textarea, dialog')) return;
      event.preventDefault();
      input.current?.focus();
    };
    addEventListener('keydown', focus);
    return () => removeEventListener('keydown', focus);
  }, [input]);
}
