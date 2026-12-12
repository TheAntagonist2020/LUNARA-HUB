import React from 'react';
import { cx } from './cx';

// Rule: one hairline. Sections are divided by rules, not by boxes.

export interface RuleProps {
  /** ink = quiet (default), strong = table heads, gold = top of a section. */
  tone?: 'ink' | 'strong' | 'gold' | 'ground';
  /** A vertical hairline between items in a row. */
  vertical?: boolean;
  className?: string;
}

const TONE = {
  ink: 'bg-rule',
  strong: 'bg-rule-strong',
  gold: 'bg-rule-gold',
  ground: 'bg-ground/25',
} as const;

export function Rule({ tone = 'ink', vertical = false, className }: RuleProps) {
  if (vertical) {
    return <span aria-hidden className={cx('inline-block w-px self-stretch shrink-0', TONE[tone], className)} />;
  }
  return <hr className={cx('h-px w-full border-0', TONE[tone], className)} />;
}
