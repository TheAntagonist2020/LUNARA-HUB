import React from 'react';
import { cx } from './cx';
import { Kicker } from './Kicker';

// EmptyState: says plainly that there is nothing to show, or what went
// wrong, and what to do next. It never fills the gap with made-up data.

export interface EmptyStateProps {
  /** The headline, in the display italic: "Nothing printed yet." */
  title: React.ReactNode;
  /** Bebas label above the headline: "Error", "No drafts". */
  label?: React.ReactNode;
  /** One or two plain sentences: the reason and the next step. */
  children?: React.ReactNode;
  /** A Button, or a few. */
  action?: React.ReactNode;
  /** plain (default), warn or error. Sets the label colour and the side rule. */
  tone?: 'plain' | 'warn' | 'error';
  /** Left-hung (default) or centred, for a stage that fills a frame. */
  align?: 'left' | 'center';
  /** Less padding, for a row inside a panel. */
  compact?: boolean;
  className?: string;
}

export function EmptyState({ title, label, children, action, tone = 'plain', align = 'left', compact = false, className }: EmptyStateProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={cx(
        'flex flex-col gap-2',
        compact ? 'py-4' : 'py-8 sm:py-10',
        align === 'center' ? 'items-center text-center' : 'items-start border-l-2 pl-4',
        align === 'left' && (tone === 'error' ? 'border-bad' : tone === 'warn' ? 'border-warn' : 'border-rule-gold'),
        className,
      )}
    >
      {label && (
        <Kicker tone="inherit" className={tone === 'error' ? 'text-bad' : tone === 'warn' ? 'text-warn' : 'text-gold'}>
          {label}
        </Kicker>
      )}
      <p className={cx('font-display italic text-ink', compact ? 'text-xl leading-tight' : 'text-[1.75rem] leading-[1.1]')}>{title}</p>
      {children && <div className="t-body text-muted max-w-[62ch] space-y-1.5">{children}</div>}
      {action && <div className="flex flex-wrap gap-2 mt-2">{action}</div>}
    </div>
  );
}
