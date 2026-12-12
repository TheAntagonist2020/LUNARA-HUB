import React from 'react';
import { cx } from './cx';
import { Kicker } from './Kicker';

// Panel: one section of a screen. A hairline on top, a head row, then the
// content. It has no box. Do not put a Panel with `surface` inside another
// one: the house has no card-inside-card frames.

export interface PanelProps {
  /** Bebas label line above the title. */
  label?: React.ReactNode;
  /** Section title, in the display face. */
  title?: React.ReactNode;
  /** A real count shown beside the title. Hidden when null or undefined. */
  count?: React.ReactNode;
  /** One plain sentence under the head. */
  note?: React.ReactNode;
  /** Buttons at the right of the head row. */
  actions?: React.ReactNode;
  /** Top hairline. Default gold. */
  rule?: 'gold' | 'ink' | 'none';
  /** Fill with the surface colour and pad. One level only. */
  surface?: boolean;
  /** Heading level of the title. Default h2. */
  level?: 2 | 3 | 4;
  as?: 'section' | 'div' | 'aside' | 'article';
  id?: string;
  className?: string;
  bodyClassName?: string;
  children?: React.ReactNode;
}

export function Panel({
  label,
  title,
  count,
  note,
  actions,
  rule = 'gold',
  surface = false,
  level = 2,
  as = 'section',
  id,
  className,
  bodyClassName,
  children,
}: PanelProps) {
  const Tag = as as React.ElementType;
  const Heading = `h${level}` as React.ElementType;
  const hasHead = label || title || actions || note;
  const showCount = count !== null && count !== undefined && count !== false;

  return (
    <Tag
      id={id}
      className={cx(
        'min-w-0',
        rule === 'gold' && 'border-t border-rule-gold',
        rule === 'ink' && 'border-t border-rule',
        surface ? 'bg-surface p-4 sm:p-5' : rule !== 'none' && 'pt-4',
        className,
      )}
    >
      {hasHead && (
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 mb-4">
          <div className="min-w-0">
            {label && <Kicker className="mb-1.5">{label}</Kicker>}
            {title && (
              <div className="flex items-baseline gap-3">
                <Heading className="t-subhead text-ink">{title}</Heading>
                {showCount && <span className="t-label-xl text-gold tabular-nums">{count}</span>}
              </div>
            )}
            {note && <p className="t-meta text-muted mt-1.5 max-w-[70ch]">{note}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </Tag>
  );
}
