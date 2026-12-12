import React from 'react';
import { cx } from './cx';

// Chip: a square filter or toggle button, with an optional real count.
// Tag: a square static label. Tones carry a word, never colour alone.

export interface ChipProps {
  /** The chip is on. Sets aria-pressed. */
  selected?: boolean;
  /** A real count after the label. Hidden when null or undefined. */
  count?: number | null;
  icon?: React.ReactNode;
  /** sm 32px (44px on touch), md 36px (44px on touch). */
  size?: 'sm' | 'md';
  onClick?: (event: any) => void;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
  /** Other button attributes (title, aria-*) pass through. */
  [attr: string]: any;
}

export function Chip({ selected = false, count, icon, size = 'md', className, children, ...rest }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cx(
        'inline-flex items-center gap-1.5 border font-label uppercase tracking-label whitespace-nowrap leading-none',
        'transition-[background-color,border-color,color] duration-150 pointer-coarse:min-h-11',
        'disabled:opacity-45 disabled:pointer-events-none',
        size === 'sm' ? 'min-h-8 px-2.5 text-[0.8125rem]' : 'min-h-9 px-3 text-sm',
        selected
          ? 'bg-gold border-gold text-ground'
          : 'bg-transparent border-rule-strong text-ink hover:border-gold/70 hover:text-gold-light',
        className,
      )}
      {...rest}
    >
      {icon}
      <span>{children}</span>
      {count !== null && count !== undefined && (
        <span className={cx('tabular-nums', selected ? 'text-ground/70' : 'text-gold')}>{count}</span>
      )}
    </button>
  );
}

export type TagTone = 'plain' | 'gold' | 'solid' | 'ok' | 'warn' | 'bad' | 'live' | 'ground';

export interface TagProps {
  /** plain (default), gold, solid (gold fill), ok, warn, bad, live, ground (on light surfaces). */
  tone?: TagTone;
  /** A small state dot before the word. */
  dot?: boolean;
  className?: string;
  children?: React.ReactNode;
  /** Other span attributes (title, aria-*) pass through. */
  [attr: string]: any;
}

const TAG_TONE: Record<TagTone, string> = {
  plain: 'border-rule-strong text-muted',
  gold: 'border-gold/50 text-gold',
  solid: 'border-gold bg-gold text-ground',
  ok: 'border-ok/45 text-ok',
  warn: 'border-warn/50 text-warn',
  bad: 'border-bad/50 text-bad',
  live: 'border-live/50 text-live',
  ground: 'border-ground/40 text-ground',
};

export function Tag({ tone = 'plain', dot = false, className, children, ...rest }: TagProps) {
  return (
    <span
      className={cx('inline-flex items-center gap-1.5 border px-1.5 py-[3px] t-label-sm whitespace-nowrap', TAG_TONE[tone], className)}
      {...rest}
    >
      {dot && <span aria-hidden className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />}
      {children}
    </span>
  );
}
