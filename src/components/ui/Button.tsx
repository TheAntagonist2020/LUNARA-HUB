import React from 'react';
import { Loader2 } from 'lucide-react';
import { cx } from './cx';

// Button: the one button. Bebas caps, square, four looks.
//   gold    = the one primary action of a view (solid gold, navy type)
//   outline = a second action (gold outline)
//   plain   = quiet actions (hairline)
//   danger  = delete, cut, discard (always say the word, never colour alone)
//   navy    = the primary action on a light surface (GoldLeaf, LetterBoard)
// Sizes: sm 36px (44px on touch screens), md 44px, lg 48px.

export type ButtonVariant = 'gold' | 'outline' | 'plain' | 'danger' | 'navy';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner, sets aria-busy and blocks clicks. */
  loading?: boolean;
  /** Text shown while loading. Default: the children. */
  loadingLabel?: React.ReactNode;
  /** Icon before the label. */
  icon?: React.ReactNode;
  /** Icon after the label. */
  iconRight?: React.ReactNode;
  /** Square icon button. Give it an aria-label. */
  iconOnly?: boolean;
  /** Full width. */
  block?: boolean;
  /** With href the button renders as a link. */
  href?: string;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  onClick?: (event: any) => void;
  className?: string;
  children?: React.ReactNode;
  ref?: React.Ref<any>;
  /** Other attributes (title, aria-*, target, rel) pass through. */
  [attr: string]: any;
}

const BASE =
  'inline-flex items-center justify-center gap-2 border font-label uppercase tracking-label whitespace-nowrap select-none ' +
  'transition-[background-color,border-color,color,opacity,transform] duration-150 active:translate-y-px ' +
  'disabled:opacity-45 disabled:pointer-events-none aria-disabled:opacity-45 aria-disabled:pointer-events-none';

const SIZE: Record<ButtonSize, string> = {
  sm: 'min-h-9 pointer-coarse:min-h-11 px-3 text-sm leading-none',
  md: 'min-h-11 px-4 text-base leading-none',
  lg: 'min-h-12 px-6 text-lg leading-none',
};

const ICON_ONLY: Record<ButtonSize, string> = {
  sm: 'min-h-9 w-9 pointer-coarse:min-h-11 pointer-coarse:w-11 px-0',
  md: 'min-h-11 w-11 px-0',
  lg: 'min-h-12 w-12 px-0',
};

const VARIANT: Record<ButtonVariant, string> = {
  gold: 'bg-gold border-gold text-ground hover:bg-gold-light hover:border-gold-light',
  outline: 'bg-transparent border-gold/60 text-gold hover:border-gold hover:bg-gold/10 hover:text-gold-light',
  plain: 'bg-transparent border-rule-strong text-ink hover:border-ink/60 hover:bg-raised',
  danger: 'bg-transparent border-bad/50 text-bad hover:border-bad hover:bg-bad/10',
  navy: 'bg-ground border-ground text-ink hover:bg-surface hover:border-surface',
};

export function Button(props: ButtonProps) {
  const {
    variant = 'outline',
    size = 'md',
    loading = false,
    loadingLabel,
    icon,
    iconRight,
    iconOnly = false,
    block = false,
    href,
    type = 'button',
    disabled = false,
    className,
    children,
    ...rest
  } = props;

  const classes = cx(BASE, iconOnly ? ICON_ONLY[size] : SIZE[size], VARIANT[variant], block && 'w-full', className);
  const lead = loading ? <Loader2 aria-hidden className="w-4 h-4 animate-spin shrink-0" /> : icon;
  const content = (
    <>
      {lead}
      {iconOnly ? (loading ? null : children) : loading && loadingLabel ? loadingLabel : children}
      {!loading && iconRight}
    </>
  );

  if (href !== undefined) {
    const off = disabled || loading;
    return (
      <a
        className={classes}
        href={off ? undefined : href}
        aria-disabled={off || undefined}
        aria-busy={loading || undefined}
        {...rest}
      >
        {content}
      </a>
    );
  }

  return (
    <button type={type} className={classes} aria-busy={loading || undefined} disabled={disabled || loading} {...rest}>
      {content}
    </button>
  );
}
