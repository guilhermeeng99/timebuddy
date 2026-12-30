import { Search, X } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { readRequest } from '../ask/read';
import { type Suggestion, suggest } from '../ask/suggest';
import { savedCountry, savedName } from '../board/board';
import { formatClock, formatDate, readsMonthFirst } from '../time/format';
import { zones } from '../time/zone-table';
import { IconButton } from './controls';
import {
  useBoard,
  useGridZone,
  useLanguage,
  useLocale,
  usePreferences,
  useShownDate,
  useText,
  useToday,
} from './services';
import { usePick } from './use-pick';

const keyOf = (option: Suggestion) => (option.kind === 'now' ? 'now' : option.city.key);

/**
 * One box for everything: a city to add, or a time to convert. It follows the ARIA
 * combobox pattern: the focus stays in the text and the arrows walk the list.
 */
export function AskBox() {
  const text = useText();
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState('');
  const [isOpen, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const { asked, options } = useOptions(typed);
  const pick = usePick();
  useSlashKey(input);

  const isShown = isOpen && asked !== null;
  const optionId = (index: number) => `${listId}-${index}`;

  const choose = (option: Suggestion | undefined) => {
    if (!option) return;
    setTyped('');
    setActive(0);
    setOpen(false);
    pick(option);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && options.length) {
      event.preventDefault();
      setOpen(true);
      setActive((active + step + options.length) % options.length);
    }
    if (event.key === 'Enter') choose(options[active]);
    if (event.key === 'Escape') {
      if (isShown) setOpen(false);
      else setTyped('');
    }
  };

  return (
    <div className="relative flex-1">
      <div className="flex h-12 items-center gap-2.5 rounded-full border-[1.5px] border-control bg-surface pr-1 pl-4 text-ink focus-within:border-action focus-within:ring-2 focus-within:ring-action">
        <Search size={20} className="shrink-0 text-ink-soft" aria-hidden />
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-label={text.ask.label}
          aria-expanded={isShown}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={isShown && options.length ? optionId(active) : undefined}
          placeholder={text.ask.placeholder}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="go"
          className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-soft placeholder:opacity-100"
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
        {typed && (
          <IconButton
            label={text.ask.clear}
            className="size-10"
            onClick={() => {
              setTyped('');
              input.current?.focus();
            }}
          >
            <X size={18} aria-hidden />
          </IconButton>
        )}
      </div>
      <div
        className={`absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-3xl border border-line bg-surface p-1.5 text-ink shadow-xl shadow-ink/15 ${isShown ? '' : 'hidden'}`}
      >
        <div role="listbox" id={listId} aria-label={text.ask.options}>
          {options.map((option, index) => (
            // biome-ignore lint/a11y/useKeyWithClickEvents: the keys are read by the input, which keeps the focus
            <div
              key={`${option.kind}-${keyOf(option)}`}
              id={optionId(index)}
              role="option"
              tabIndex={-1}
              aria-selected={index === active}
              className="cursor-pointer rounded-2xl px-3.5 py-2.5 aria-selected:bg-canvas"
              onPointerMove={() => setActive(index)}
              // Before the click, or the input would lose the focus and close the list.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(option)}
            >
              <OptionText option={option} />
            </div>
          ))}
        </div>
        <p role="status" className="px-3.5 py-2.5 text-[15px] text-ink-soft empty:hidden">
          {isShown && asked?.impossible && text.ask.impossible(asked.impossible)}
          {isShown && !asked?.impossible && !options.length && text.ask.nothing(typed.trim())}
        </p>
      </div>
    </div>
  );
}

function useOptions(typed: string) {
  const locale = useLocale();
  const today = useToday();
  const board = useBoard();
  const day = useShownDate();
  if (!typed.trim()) return { asked: null, options: [] };
  const asked = readRequest(typed, { monthFirst: readsMonthFirst(locale), today });
  return { asked, options: suggest(asked, { zones, board, day }) };
}

function OptionText({ option }: { option: Suggestion }) {
  const text = useText();
  const language = useLanguage();
  const locale = useLocale();
  const gridZone = useGridZone();
  const { home } = useBoard();
  const { clock } = usePreferences();
  if (option.kind === 'now') return <OptionLines title={text.ask.now} />;
  const { city } = option;
  const name = savedName(city, language);
  if (option.kind === 'add') {
    return <OptionLines title={text.ask.add(name)} detail={savedCountry(city, language)} />;
  }
  if (option.kind === 'show') {
    return <OptionLines title={text.ask.show(name)} detail={text.ask.alreadyThere} />;
  }
  const { utcInstant } = option.moment;
  const there = zones.localAt(city.zoneId, utcInstant);
  const here = zones.localAt(gridZone, utcInstant);
  const day = formatDate(here, locale, 'short');
  return (
    <OptionLines
      title={text.ask.moment(formatClock(there, clock), name)}
      detail={text.ask.momentHere(formatClock(here, clock), day, savedName(home, language))}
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
