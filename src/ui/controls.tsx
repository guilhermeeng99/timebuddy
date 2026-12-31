import type { ComponentProps } from 'react';

const BUTTONS = {
  /** The border is only seen in forced colours, which have no background to show. */
  solid: 'border-[1.5px] border-transparent bg-action text-on-action',
  outline: 'border-[1.5px] border-control bg-surface text-ink',
  /** On the lilac bar. */
  bar: 'border-[1.5px] border-current text-on-bar',
} as const;

type ButtonProps = ComponentProps<'button'> & { look?: keyof typeof BUTTONS };

const SHAPE =
  'press inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 font-semibold text-[15px] disabled:opacity-45 aria-disabled:opacity-45';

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
      className={`press inline-flex size-11 shrink-0 items-center justify-center rounded-full aria-disabled:opacity-35 ${className}`}
      {...props}
    />
  );
}
