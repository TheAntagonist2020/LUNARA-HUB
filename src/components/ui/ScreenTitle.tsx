import React from 'react';
import { cx } from './cx';
import { Kicker } from './Kicker';

// ScreenTitle: the title card of a screen. A Bebas label line, then the
// title in the display face, hung on the left edge, with real counts beside
// it and the screen's actions on the right. One per screen, at the top.

export interface ScreenCount {
  /** The number. null or undefined drops the count: never show a made-up one. */
  value: number | string | null | undefined;
  /** What it counts: "entries", "on the wire". */
  label: React.ReactNode;
}

export interface ScreenTitleProps {
  /** Bebas label line above the title. */
  label: React.ReactNode;
  /** The title. Short: one to four words. */
  title: React.ReactNode;
  /** An italic phrase set after the title, in light gold. */
  em?: React.ReactNode;
  /** Real counts beside the title. */
  counts?: ScreenCount[];
  /** Free content beside the title, in place of counts. */
  meta?: React.ReactNode;
  /** One plain sentence under the title. */
  lede?: React.ReactNode;
  /** Buttons at the right. */
  actions?: React.ReactNode;
  /** lg (default) for a screen. md for a dense screen or a sub-view. */
  size?: 'lg' | 'md';
  /** Heading level. Default h1. */
  level?: 1 | 2;
  /** Hairline under the card. Default true. */
  rule?: boolean;
  className?: string;
}

export function ScreenTitle({ label, title, em, counts, meta, lede, actions, size = 'lg', level = 1, rule = true, className }: ScreenTitleProps) {
  const Heading = `h${level}` as React.ElementType;
  const shown = (counts ?? []).filter((c) => c.value !== null && c.value !== undefined && c.value !== '');

  return (
    <header className={cx('min-w-0', rule && 'border-b border-rule pb-4', className)}>
      <Kicker className="mb-2">{label}</Kicker>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="flex flex-wrap items-end gap-x-8 gap-y-3 min-w-0">
          <Heading className={cx(size === 'lg' ? 't-title' : 't-headline', 'text-ink min-w-0')}>
            {title}
            {em && (
              <>
                {' '}
                <em className="italic text-gold-light">{em}</em>
              </>
            )}
          </Heading>
          {shown.length > 0 && (
            <dl className="flex items-end gap-6 pb-1">
              {shown.map((c, i) => (
                <div key={i} className="flex flex-col-reverse">
                  <dt className="t-label-sm text-muted mt-1">{c.label}</dt>
                  <dd className="font-display text-gold text-[2rem] leading-[0.85] tabular-nums">{c.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {meta && <div className="pb-1 min-w-0">{meta}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>
      {lede && <p className="t-body text-muted mt-3 max-w-[68ch]">{lede}</p>}
    </header>
  );
}
