import { Check, ChevronDown, Copy } from 'lucide-react';
import { type ComponentProps, type ReactNode, useState } from 'react';
import { panelText } from '../text/panels';
import { Button } from './controls';

interface ChoiceProps<T extends string> {
  name: string;
  label: string;
  value: T;
  options: Record<T, string>;
  /** With the option on the screen, for a change that sets out from it. */
  onChange: (value: T, from: Element) => void;
}

/** A few options side by side: real radio buttons, so the arrows work by themselves. */
export function Choice<T extends string>({
  name,
  label,
  value,
  options,
  onChange,
}: ChoiceProps<T>) {
  const entries = Object.entries(options) as [T, string][];
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold">{label}</legend>
      <div className="flex gap-1 rounded-2xl bg-canvas p-1">
        {entries.map(([option, title]) => (
          <label
            key={option}
            className="choice press flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-xl px-2 text-center text-[15px] text-ink-soft has-checked:bg-surface has-checked:font-semibold has-checked:text-ink has-checked:ring-[1.5px] has-checked:ring-ink has-focus-visible:outline-3 has-focus-visible:outline-action"
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={option === value}
              onChange={({ target }) => onChange(option, target.parentElement ?? target)}
            />
            {title}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface SectionProps {
  title: string;
  /** For a title that receives the focus when a button inside goes away. */
  titleId?: string;
  children: ReactNode;
}

export function Section({ title, titleId, children }: SectionProps) {
  return (
    <section className="grid gap-3 border-line border-t pt-5">
      <h3 id={titleId} tabIndex={titleId ? -1 : undefined} className="font-bold text-lg">
        {title}
      </h3>
      {children}
    </section>
  );
}

export const inputLook =
  'min-h-11 w-full rounded-2xl border-[1.5px] border-control bg-surface px-3.5 text-base text-ink';

/** The browser's own list, with an arrow that keeps its distance from the edge. */
export function Select({ children, ...props }: ComponentProps<'select'>) {
  return (
    <span className="relative block min-w-0 flex-1">
      <select className={`${inputLook} appearance-none pr-10`} {...props}>
        {children}
      </select>
      <ChevronDown
        size={18}
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-soft"
      />
    </span>
  );
}

interface CopyButtonProps {
  value: string;
  children: ReactNode;
  /** The text is nowhere on the screen, so it has to appear when copying fails. */
  isHidden?: boolean;
}

/** Copies and says so on the button itself, or explains when the browser refuses. */
export function CopyButton({ value, children, isHidden = false }: CopyButtonProps) {
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);
  // What was copied before is not what is on the screen any more.
  const [copiedValue, setCopiedValue] = useState(value);
  const shown = copiedValue === value ? result : null;
  const copy = async () => {
    setCopiedValue(value);
    try {
      await navigator.clipboard.writeText(value);
      setResult('copied');
    } catch {
      setResult('failed');
    }
  };
  return (
    <div>
      <Button look="solid" onClick={copy}>
        {shown === 'copied' ? (
          <Check size={18} className="pop" aria-hidden />
        ) : (
          <Copy size={18} aria-hidden />
        )}
        {shown === 'copied' ? panelText.share.copied : children}
      </Button>
      <p role="status" className="mt-2 text-ink-soft text-sm empty:hidden">
        {shown === 'failed' && panelText.share.copyFailed}
        {shown === 'copied' && <span className="sr-only">{panelText.share.copied}</span>}
      </p>
      {shown === 'failed' && isHidden && (
        <input
          readOnly
          aria-label={panelText.share.link}
          className={`${inputLook} mt-2`}
          value={value}
          onFocus={(event) => event.target.select()}
        />
      )}
    </div>
  );
}
