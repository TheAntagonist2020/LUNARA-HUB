import React, { useRef } from 'react';
import { cx } from './cx';

// Tabs: the view switcher inside a screen (Board, List, Calendar). Bebas
// text with a gold bar under the current one, like the masthead. Arrow
// keys move between tabs. For filters that can combine, use Chip instead.

export interface TabItem<T extends string = string> {
  id: T;
  label: React.ReactNode;
  /** A real count after the label. Hidden when null or undefined. */
  count?: number | null;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface TabsProps<T extends string = string> {
  items: Array<TabItem<T>>;
  value: T;
  onChange: (id: T) => void;
  /** Names the tab list for screen readers. */
  ariaLabel: string;
  /** Prefix for tab ids. The panel may use aria-labelledby `${idBase}-${id}`. */
  idBase?: string;
  /** md 44px high (default), sm 36px high (44px on touch). */
  size?: 'sm' | 'md';
  /** For the letter board and the gold leaf. */
  onLight?: boolean;
  className?: string;
}

export function Tabs<T extends string = string>({ items, value, onChange, ariaLabel, idBase, size = 'md', onLight = false, className }: TabsProps<T>) {
  const listRef = useRef<HTMLDivElement>(null);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(e.key)) return;
    const enabled = items.filter((item) => !item.disabled);
    const at = enabled.findIndex((item) => item.id === value);
    if (at < 0) return;
    e.preventDefault();
    const next =
      e.key === 'Home'
        ? enabled[0]
        : e.key === 'End'
          ? enabled[enabled.length - 1]
          : enabled[(at + (e.key === 'ArrowRight' ? 1 : -1) + enabled.length) % enabled.length];
    onChange(next.id);
    requestAnimationFrame(() => {
      listRef.current?.querySelector<HTMLElement>(`[data-tab="${next.id}"]`)?.focus();
    });
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      className={cx(
        'flex items-stretch gap-5 overflow-x-auto scrollbar-none border-b',
        onLight ? 'border-ground/25' : 'border-rule',
        className,
      )}
    >
      {items.map((item) => {
        const on = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={idBase ? `${idBase}-${item.id}` : undefined}
            data-tab={item.id}
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            className={cx(
              'relative inline-flex items-center justify-center gap-1.5 shrink-0 font-label uppercase tracking-label whitespace-nowrap leading-none pointer-coarse:min-w-11',
              'transition-colors duration-150 disabled:opacity-45 disabled:pointer-events-none',
              size === 'sm' ? 'min-h-9 pointer-coarse:min-h-11 text-sm' : 'min-h-11 text-base',
              onLight
                ? on
                  ? 'text-ground'
                  : 'text-ground/60 hover:text-ground'
                : on
                  ? 'text-ink'
                  : 'text-muted hover:text-ink',
            )}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.count !== null && item.count !== undefined && (
              <span className={cx('tabular-nums', onLight ? 'text-ground/70' : 'text-gold')}>{item.count}</span>
            )}
            <span
              aria-hidden
              className={cx(
                'absolute inset-x-0 bottom-0 h-[3px] origin-left transition-transform duration-200',
                onLight ? 'bg-ground' : 'bg-gold',
                on ? 'scale-x-100' : 'scale-x-0',
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
