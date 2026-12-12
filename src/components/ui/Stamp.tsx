import React from 'react';
import { cx } from './cx';

// Stamp: the solid gold square with a navy numeral. The one device for a
// score or a key numeral. It renders nothing when the value is missing, so
// a number the site did not supply can never appear.
//   solid   = a fact on the record (a published score)
//   outline = an estimate (a model's rank, a forecast)

export type StampSize = 'lead' | 'card' | 'row';

export interface StampProps {
  /** The numeral. null, undefined, '' and NaN render nothing. */
  value: number | string | null | undefined;
  /** Scale top, for the caption and the spoken label: 5 gives "OUT OF 5". */
  outOf?: number;
  /** Caption under the rule (lead size only). Default "OUT OF n" when outOf is set. */
  caption?: string;
  /** lead 96px, card 56px, row 36px. */
  size?: StampSize;
  variant?: 'solid' | 'outline';
  /** Spoken label. Default "2.5 out of 5" or the value. */
  srLabel?: string;
  className?: string;
}

const BOX: Record<StampSize, string> = {
  lead: 'w-24 h-24',
  card: 'w-14 h-14',
  row: 'w-9 h-9',
};

const NUMERAL: Record<StampSize, string> = {
  lead: 'text-[3.25rem]',
  card: 'text-[1.875rem]',
  row: 'text-[1.1875rem]',
};

/** Formats a stamp numeral: 4 stays "4", 2.5 stays "2.5", 3.25 becomes "3.3". */
export function formatStampValue(value: number | string): string {
  if (typeof value === 'string') return value;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function Stamp({ value, outOf, caption, size = 'card', variant = 'solid', srLabel, className }: StampProps) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (value === '' || (typeof value === 'number' && !Number.isFinite(value))) return null;

  const text = formatStampValue(value);
  const cap = caption ?? (outOf !== undefined ? `Out of ${outOf}` : undefined);
  const spoken = srLabel ?? (outOf !== undefined ? `${text} out of ${outOf}` : text);

  return (
    <span
      role="img"
      aria-label={spoken}
      className={cx(
        'inline-flex flex-col items-center justify-center shrink-0 select-none font-label leading-none',
        BOX[size],
        variant === 'solid' ? 'bg-gold text-ground' : 'border border-gold text-gold',
        className,
      )}
    >
      <span aria-hidden className={cx(NUMERAL[size], 'tracking-[0.01em] tabular-nums translate-y-[0.04em]')}>
        {text}
      </span>
      {size === 'lead' && cap && (
        <span
          aria-hidden
          className={cx(
            'mt-1.5 pt-1.5 border-t text-xs tracking-label-wide uppercase',
            variant === 'solid' ? 'border-ground/60' : 'border-gold/60',
          )}
        >
          {cap}
        </span>
      )}
    </span>
  );
}
