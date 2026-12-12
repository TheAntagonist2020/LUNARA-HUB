import React from 'react';
import { cx } from './cx';

// StatusLine: a state, said in words. A dot, one state word, then the
// detail. The colour only supports the word; it never stands alone.
// Use it for results of actions, integration state and inline errors.

export type StatusTone = 'ok' | 'warn' | 'error' | 'idle' | 'live' | 'busy';

export interface StatusLineProps {
  tone: StatusTone;
  /** The state word: "Ready", "Failed", "Not set", "Claude". */
  word: React.ReactNode;
  /** What it means or what to do next. Plain sentence. */
  detail?: React.ReactNode;
  /** Announce changes to screen readers (role="status"). */
  live?: boolean;
  /** sm 12px word, md 13px word (default). */
  size?: 'sm' | 'md';
  /** Keep word and detail on one line and cut the detail short. */
  truncate?: boolean;
  as?: 'p' | 'div' | 'span';
  className?: string;
}

const DOT: Record<StatusTone, string> = {
  ok: 'bg-ok',
  warn: 'bg-warn',
  error: 'bg-bad',
  idle: 'border border-faint',
  live: 'bg-live',
  busy: 'bg-gold animate-pulse',
};

const WORD: Record<StatusTone, string> = {
  ok: 'text-ok',
  warn: 'text-warn',
  error: 'text-bad',
  idle: 'text-muted',
  live: 'text-live',
  busy: 'text-gold',
};

export function StatusLine({ tone, word, detail, live = false, size = 'md', truncate = false, as = 'p', className }: StatusLineProps) {
  const Tag = as as React.ElementType;
  return (
    <Tag
      role={live ? (tone === 'error' ? 'alert' : 'status') : undefined}
      className={cx('flex items-baseline gap-2 min-w-0', truncate && 'whitespace-nowrap', className)}
    >
      <span aria-hidden className={cx('w-2 h-2 rounded-full shrink-0 self-center', DOT[tone])} />
      <span className={cx(size === 'sm' ? 't-label-sm' : 't-label', 'shrink-0', WORD[tone])}>{word}</span>
      {detail !== undefined && detail !== null && detail !== '' && (
        <span className={cx('t-meta text-muted min-w-0', truncate && 'truncate')}>{detail}</span>
      )}
    </Tag>
  );
}
