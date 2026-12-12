import React, { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cx } from './cx';

// Field: a label, one control, a hint and the error text. It wires the ids
// and the aria attributes. Text the owner edits is 16px or more.
//   <Field label="Film title" value={v} onChange={...} />
//   <Field as="textarea" label="Post" rows={5} ... />
//   <Field as="select" label="Status" ...><option>…</option></Field>

export interface FieldProps {
  /** The control: input (default), textarea or select. A select takes <option> children. */
  as?: 'input' | 'textarea' | 'select';
  label: React.ReactNode;
  /** Help text under the control. */
  hint?: React.ReactNode;
  /** Error text. Also sets aria-invalid and the error border. */
  error?: React.ReactNode;
  /** A value at the right of the label, for example "212 / 280". */
  counter?: React.ReactNode;
  /** Compact control: 36px high on desktop. Still 44px and 16px on touch. */
  dense?: boolean;
  /** Hide the label visually. It is still read out. */
  hideLabel?: boolean;
  /** Class for the wrapper (layout only: width, grid span, margin). */
  className?: string;
  /** Class for the control itself. */
  controlClassName?: string;
  id?: string;
  required?: boolean;
  value?: string | number | readonly string[];
  onChange?: (event: any) => void;
  /** <option> elements, when `as` is "select". */
  children?: React.ReactNode;
  /** Other control attributes (type, placeholder, rows, name, min, max) pass through. */
  [attr: string]: any;
}

/** The shared look of a control. Use it for a custom control inside a Field-like layout. */
export function fieldControlClass(opts: { invalid?: boolean; dense?: boolean } = {}): string {
  return cx(
    'block w-full bg-ground border text-ink font-text placeholder:text-faint',
    'transition-[border-color] duration-150 focus:border-gold focus:outline-none focus-visible:outline-2',
    'disabled:opacity-50 disabled:cursor-not-allowed',
    opts.dense ? 'min-h-9 px-2.5 text-sm pointer-coarse:min-h-11 pointer-coarse:text-base' : 'min-h-11 px-3 text-base',
    opts.invalid ? 'border-bad' : 'border-rule-strong hover:border-ink/50',
  );
}

export function Field(props: FieldProps) {
  const { label, hint, error, counter, dense = false, hideLabel = false, className, controlClassName, as = 'input', ...controlProps } = props;

  const autoId = useId();
  const id: string = controlProps.id ?? autoId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;
  const required = Boolean(controlProps.required);

  const shared = {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  };
  const control = fieldControlClass({ invalid: Boolean(error), dense });

  return (
    <div className={cx('min-w-0', className)}>
      <div className={cx('flex items-baseline justify-between gap-3 mb-1.5', hideLabel && !counter && 'sr-only')}>
        <label htmlFor={id} className={cx('t-label text-muted', hideLabel && 'sr-only')}>
          {label}
          {required && <span className="text-gold"> · required</span>}
        </label>
        {counter !== undefined && counter !== null && <span className="t-label text-faint tabular-nums shrink-0">{counter}</span>}
      </div>

      {as === 'textarea' ? (
        <textarea
          {...controlProps}
          {...shared}
          className={cx(control, 'py-2.5 leading-relaxed resize-y min-h-24', controlClassName)}
        />
      ) : as === 'select' ? (
        <div className="relative">
          <select
            {...controlProps}
            {...shared}
            className={cx(control, 'appearance-none pr-9', controlClassName)}
          />
          <ChevronDown aria-hidden className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gold" />
        </div>
      ) : (
        <input
          {...controlProps}
          {...shared}
          className={cx(control, controlClassName)}
        />
      )}

      {error && (
        <p id={errorId} role="alert" className="t-meta text-bad mt-1.5">
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="t-meta text-faint mt-1.5">
          {hint}
        </p>
      )}
    </div>
  );
}
