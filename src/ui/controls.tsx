import type { ComponentProps } from 'react';

const BUTTONS = {
  /** The border is only seen in forced colours, which have no background to show. */
  solid: 'border-[1.5px] border-transparent bg-action text-on-action',
  outline: 'border-[1.5px] border-transparent bg-soft text-ink',
  /** On the sky, which changes colour under it. */
  sky: 'border-[1.5px] border-transparent bg-on-sky text-sky',
} as const;

type ButtonProps = ComponentProps<'button'> & { look?: keyof typeof BUTTONS };

/** In px, as the words: with a larger font in the browser, rem would push what is around it. */
const SHAPE =
  'press inline-flex min-h-[44px] items-center justify-center gap-[8px] rounded-2xl px-[18px] font-bold text-[15px] disabled:opacity-45 aria-disabled:opacity-45';

export function Button({ look = 'outline', className = '', ...props }: ButtonProps) {
  return <button type="button" className={`${SHAPE} ${BUTTONS[look]} ${className}`} {...props} />;
}

export const linkButton = `${SHAPE} ${BUTTONS.outline}`;

/** A square button with an icon. The label is what a screen reader says. */
export function IconButton({
  label,
  className = '',
  ...props
}: ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`press inline-flex size-11 shrink-0 items-center justify-center rounded-2xl aria-disabled:opacity-35 ${className}`}
      {...props}
    />
  );
}
