import React from 'react';
import { ArrowUpRight, Flame, Scissors, Star, Undo2 } from 'lucide-react';
import { cx } from '../ui';

// The deck controls: five large square targets under the deck. Each has an
// icon and its word. On a desktop the key that does the same job is shown.

type Tone = 'plain' | 'cut' | 'print' | 'take';

const TONE: Record<Tone, string> = {
  plain: 'border-rule-strong text-ink hover:border-ink/60 hover:bg-raised',
  cut: 'border-bad/55 text-bad hover:border-bad hover:bg-bad/10',
  print: 'border-gold/60 text-gold hover:border-gold hover:bg-gold/10 hover:text-gold-light',
  take: 'border-gold bg-gold text-ground hover:bg-gold-light hover:border-gold-light',
};

interface DeckControlProps {
  /** The full sentence, for the tooltip and for screen readers. */
  label: string;
  /** The word under the icon. */
  caption: string;
  /** The key that does the same job. Shown from 1024px. */
  keyHint?: string;
  /** aria-keyshortcuts value. */
  shortcut?: string;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
  tone?: Tone;
  children: React.ReactNode;
}

function DeckControl({ label, caption, keyHint, shortcut, onClick, href, disabled, tone = 'plain', children }: DeckControlProps) {
  const classes = cx(
    'relative flex flex-col items-center justify-center gap-1.5 w-full h-16 border select-none',
    'font-label uppercase tracking-label text-sm leading-none',
    'transition-[background-color,border-color,color,opacity,transform] duration-150 active:translate-y-px',
    'disabled:opacity-40 disabled:pointer-events-none',
    TONE[tone],
  );
  const inner = (
    <>
      {children}
      <span>{caption}</span>
      {keyHint && (
        <kbd aria-hidden className={cx('hidden lg:block absolute top-1 right-1.5 text-xs leading-none', tone === 'take' ? 'text-ground/70' : 'text-faint')}>
          {keyHint}
        </kbd>
      )}
    </>
  );
  if (href && !disabled) {
    return (
      <a href={href} target="_blank" rel="noreferrer" aria-label={label} title={label} className={classes}>
        {inner}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label} aria-keyshortcuts={shortcut} className={classes}>
      {inner}
    </button>
  );
}

export interface DeckControlsProps {
  canUndo: boolean;
  hasTop: boolean;
  sourceUrl?: string;
  onUndo: () => void;
  onCut: () => void;
  onTake: () => void;
  onPrint: () => void;
}

export function DeckControls({ canUndo, hasTop, sourceUrl, onUndo, onCut, onTake, onPrint }: DeckControlsProps) {
  return (
    <div role="group" aria-label="Deck controls" className="grid grid-cols-[1fr_1fr_1.3fr_1fr_1fr] gap-1.5 sm:gap-2 shrink-0">
      <DeckControl label="Undo last swipe" caption="Undo" keyHint="Z" shortcut="Z" onClick={onUndo} disabled={!canUndo}>
        <Undo2 aria-hidden className="w-5 h-5" />
      </DeckControl>
      <DeckControl label="Cut — pass on this story" caption="Cut" keyHint="←" shortcut="ArrowLeft" tone="cut" onClick={onCut} disabled={!hasTop}>
        <Scissors aria-hidden className="w-5 h-5" />
      </DeckControl>
      <DeckControl label="Get the hot take" caption="Take" keyHint="T" shortcut="T" tone="take" onClick={onTake} disabled={!hasTop}>
        <Flame aria-hidden className="w-5 h-5" />
      </DeckControl>
      <DeckControl label="Print it — save to the shortlist" caption="Print" keyHint="→" shortcut="ArrowRight" tone="print" onClick={onPrint} disabled={!hasTop}>
        <Star aria-hidden className="w-5 h-5" />
      </DeckControl>
      <DeckControl label="Open the original story" caption="Source" href={sourceUrl} disabled={!hasTop}>
        <ArrowUpRight aria-hidden className="w-5 h-5" />
      </DeckControl>
    </div>
  );
}
