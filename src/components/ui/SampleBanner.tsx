import React from 'react';
import { SAMPLE_BANNER_TEXT } from '../../data/sample';
import { cx } from './cx';

// SampleBanner: the label that bundled sample data must carry. The shell
// (App.tsx) shows it at the top of every screen that has sample rows, so a
// screen does not need to render it again. Use <SampleTag /> to mark a
// single sample row or card.

export { SAMPLE_BANNER_TEXT };

export interface SampleBannerProps {
  /** What is sample here: "5 journal entries and 5 posts". */
  detail?: React.ReactNode;
  /** Buttons: sync with the site, remove the sample data. */
  actions?: React.ReactNode;
  className?: string;
}

export function SampleBanner({ detail, actions, className }: SampleBannerProps) {
  return (
    <aside
      role="note"
      aria-label={SAMPLE_BANNER_TEXT}
      data-sample-banner
      className={cx(
        'flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-y border-warn/60 bg-warn/10 px-3 sm:px-4 py-2.5',
        className,
      )}
    >
      <p className="min-w-0 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <strong className="t-label-lg text-warn font-normal">{SAMPLE_BANNER_TEXT}</strong>
        {detail && <span className="t-meta text-ink/85">{detail}</span>}
      </p>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </aside>
  );
}

/** Marks one sample row or card. */
export function SampleTag({ className }: { className?: string }) {
  return (
    <span className={cx('inline-flex items-center border border-warn/60 text-warn px-1.5 py-[3px] t-label-sm whitespace-nowrap', className)}>
      Sample
    </span>
  );
}
