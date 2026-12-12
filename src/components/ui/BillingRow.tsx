import React from 'react';
import { cx } from './cx';

// BillingRow: metadata set like the billing block of a one-sheet. A small
// role word, then a larger value. An item with no value is left out, so
// "Directed by" never shows with nothing after it.

export interface BillingItem {
  /** The small role word: "Directed by", "Released", "Source". */
  role: React.ReactNode;
  /** The value. null, undefined, '' and false drop the item. */
  value: React.ReactNode;
  /** Makes the value a link. */
  href?: string;
  /** Tooltip, for a value that is cut short. */
  title?: string;
}

export interface BillingRowProps {
  items: BillingItem[];
  /** md: 12px role + 16px value (default). sm: 12px role + 13px value. */
  size?: 'sm' | 'md';
  /** label = Bebas value (default). text = reading face, for long values. */
  valueFace?: 'label' | 'text';
  /** Ledger form: one ruled line per item, role left, value right. */
  stacked?: boolean;
  /** For the gold leaf and the letter board. */
  onLight?: boolean;
  className?: string;
}

export function BillingRow({ items, size = 'md', valueFace = 'label', stacked = false, onLight = false, className }: BillingRowProps) {
  const shown = items.filter((item) => item.value !== null && item.value !== undefined && item.value !== '' && item.value !== false);
  if (shown.length === 0) return null;

  const roleClass = cx('t-label-sm shrink-0', onLight ? 'text-ground/70' : 'text-muted');
  const valueClass = cx(
    valueFace === 'label' ? (size === 'md' ? 't-label-lg' : 't-label') : size === 'md' ? 't-body' : 't-meta',
    onLight ? 'text-ground' : 'text-ink',
    'min-w-0',
  );

  return (
    <dl
      className={cx(
        stacked ? 'flex flex-col' : 'flex flex-wrap items-baseline gap-x-6 gap-y-1.5',
        className,
      )}
    >
      {shown.map((item, i) => (
        <div
          key={i}
          className={cx(
            'flex items-baseline min-w-0',
            stacked
              ? cx('justify-between gap-4 py-2 border-b', onLight ? 'border-ground/20' : 'border-rule')
              : 'gap-2',
          )}
        >
          <dt className={roleClass}>{item.role}</dt>
          <dd className={cx(valueClass, stacked && 'text-right')} title={item.title}>
            {item.href ? (
              <a
                href={item.href}
                target="_blank"
                rel="noreferrer"
                className="underline decoration-1 underline-offset-[3px] decoration-current/40 hover:decoration-current"
              >
                {item.value}
              </a>
            ) : (
              item.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
