import React from 'react';
import { cx } from './cx';

// Switch: an on/off control for a setting that takes effect at once.
// A square track with a square thumb. The state is also said in a word,
// so the colour never stands alone. 36px high, 44px on a touch screen.
//
//   <Switch label="Pitch mode" checked={on} onChange={setOn} />

export interface SwitchProps {
  checked: boolean;
  /** Gets the new state. */
  onChange: (next: boolean) => void;
  /** What the switch controls: "Pitch mode". */
  label: React.ReactNode;
  /** The state words. Default "On" and "Off". */
  onWord?: string;
  offWord?: string;
  disabled?: boolean;
  /** Tooltip: what the current state means. */
  title?: string;
  className?: string;
}

export function Switch({ checked, onChange, label, onWord = 'On', offWord = 'Off', disabled = false, title, className }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      title={title}
      onClick={() => onChange(!checked)}
      className={cx(
        'group inline-flex items-center gap-2.5 min-h-9 pointer-coarse:min-h-11 text-left select-none',
        'disabled:opacity-45 disabled:pointer-events-none',
        className,
      )}
    >
      <span
        aria-hidden
        className={cx(
          'relative w-9 h-5 shrink-0 border transition-[background-color,border-color] duration-150',
          checked ? 'bg-gold border-gold' : 'bg-transparent border-rule-strong group-hover:border-ink/60',
        )}
      >
        <span
          className={cx(
            'absolute top-[3px] left-[3px] w-3 h-3 transition-transform duration-150',
            checked ? 'translate-x-4 bg-ground' : 'translate-x-0 bg-muted',
          )}
        />
      </span>
      <span className="t-label text-ink">{label}</span>
      <span className={cx('t-label tabular-nums', checked ? 'text-gold' : 'text-muted')}>{checked ? onWord : offWord}</span>
    </button>
  );
}
