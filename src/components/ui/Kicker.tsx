import React from 'react';
import { cx } from './cx';

// Kicker: the Bebas label line. Caps, tracked, 12px at the smallest.
// Use it above titles, on table heads, and for any short role word.

export type KickerTone = 'gold' | 'ink' | 'muted' | 'faint' | 'ground' | 'inherit';
export type KickerSize = 'sm' | 'md' | 'lg';

export interface KickerProps {
  /** Element to render. Default `p`. */
  as?: 'p' | 'span' | 'div' | 'h2' | 'h3' | 'h4' | 'dt' | 'label' | 'legend';
  /** sm 12px, md 13px (default), lg 16px. */
  size?: KickerSize;
  /** Colour. `ground` is for the gold leaf and the letter board. */
  tone?: KickerTone;
  className?: string;
  children?: React.ReactNode;
  /** Other attributes (id, htmlFor, aria-*) pass through to the element. */
  [attr: string]: any;
}

const SIZE: Record<KickerSize, string> = {
  sm: 't-label-sm',
  md: 't-label',
  lg: 't-label-lg',
};

const TONE: Record<KickerTone, string> = {
  gold: 'text-gold',
  ink: 'text-ink',
  muted: 'text-muted',
  faint: 'text-faint',
  ground: 'text-ground',
  inherit: '',
};

export function Kicker({ as = 'p', size = 'md', tone = 'gold', className, children, ...rest }: KickerProps) {
  const Tag = as as React.ElementType;
  return (
    <Tag className={cx(SIZE[size], TONE[tone], className)} {...rest}>
      {children}
    </Tag>
  );
}
