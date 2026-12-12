import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { NewsCategory } from '../../types';
import { Button, Chip, cx } from '../ui';
import { CATEGORY_META } from './wire';

// The wire filters: square chips that wrap.
// From 640px they wrap in the page. On a phone the bar shows the first line
// only, so the deck keeps its height. The chips that do not fit wait behind
// a "+N" control. It opens the full wrapped set over the top of the deck.
// The chip in use is always on the first line.

type Filter = 'all' | NewsCategory;

interface FilterBarProps {
  chips: Filter[];
  category: Filter;
  /** Stories left per filter. null while the wire has not answered: no number is shown. */
  counts: Record<string, number> | null;
  onPick: (filter: Filter) => void;
}

export function FilterBar({ chips, category, counts, onPick }: FilterBarProps) {
  const [open, setOpen] = useState(false);
  const [tucked, setTucked] = useState<string[]>([]); // chips below the first line (phone only)
  const barRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const signature = chips.map((c) => `${c}:${counts ? counts[c] || 0 : ''}`).join('|');

  // Find the chips that wrapped below the first line of the phone bar.
  useEffect(() => {
    const el = listRef.current;
    if (!el || open) return;
    const measure = () => {
      const phone = window.matchMedia('(max-width: 639.98px)').matches;
      const kids = Array.from(el.children) as HTMLElement[];
      const firstLine = Math.min(...kids.map((k) => k.offsetTop));
      const next = phone ? kids.filter((k) => k.offsetTop > firstLine + 4).map((k) => k.dataset.filter || '') : [];
      setTucked((prev) => (prev.join('|') === next.join('|') ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [signature, category, open]);

  // The open list closes on Escape and on a tap outside it.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointer = (e: PointerEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  const more = tucked.length;

  return (
    <div ref={barRef} className="relative shrink-0 flex items-start gap-1.5 sm:block">
      {/* This box keeps one line of height on a phone while the open list floats. */}
      <div className="flex-1 min-w-0 max-sm:min-h-8 max-sm:pointer-coarse:min-h-11">
        <div
          ref={listRef}
          id="wire-filters"
          role="group"
          aria-label="Filter the wire"
          className={cx(
            'flex flex-wrap gap-1.5',
            open
              ? 'max-sm:absolute max-sm:z-30 max-sm:top-0 max-sm:-inset-x-gutter max-sm:pl-gutter max-sm:pr-[calc(var(--spacing-gutter)+4.375rem)] max-sm:pb-3 max-sm:bg-ground max-sm:border-b max-sm:border-rule-strong max-sm:shadow-lift'
              : 'max-sm:max-h-8 max-sm:pointer-coarse:max-h-11 max-sm:overflow-hidden',
          )}
        >
          {chips.map((c) => {
            const away = !open && tucked.includes(c);
            return (
              <Chip
                key={c}
                size="sm"
                data-filter={c}
                className={cx(c === 'all' ? 'max-sm:-order-2' : category === c && 'max-sm:-order-1')}
                selected={category === c}
                count={counts ? counts[c] || 0 : null}
                tabIndex={away ? -1 : undefined}
                aria-hidden={away ? true : undefined}
                onClick={() => {
                  onPick(c);
                  setOpen(false);
                }}
              >
                {c === 'all' ? 'All' : CATEGORY_META[c].chip}
              </Chip>
            );
          })}
        </div>
      </div>

      {(more > 0 || open) && (
        <span className="relative z-30 shrink-0 sm:hidden">
          <Button
            size="sm"
            variant="plain"
            className="w-16"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="wire-filters"
            aria-label={open ? 'Close the filter list' : `Show all filters, ${more} more`}
            iconRight={open ? <ChevronUp aria-hidden className="w-4 h-4" /> : <ChevronDown aria-hidden className="w-4 h-4" />}
          >
            {open ? null : `+${more}`}
          </Button>
        </span>
      )}
    </div>
  );
}
