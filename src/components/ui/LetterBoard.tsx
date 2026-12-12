import React from 'react';
import { cx } from './cx';

// LetterBoard: the ink-white surface with navy type. Use it for the one
// thing the owner is editing or about to publish: the take, the post copy.
// At most one on a screen. Everything else stays on the navy ground.

export interface LetterBoardProps {
  /** Bebas label at the top left: "The take", "Post copy". */
  label?: React.ReactNode;
  /** A value at the top right: a counter, a provider, a version. */
  meta?: React.ReactNode;
  /** The row under the content, for actions and a StatusLine. Use Button variant="navy". */
  footer?: React.ReactNode;
  as?: 'section' | 'div' | 'form';
  className?: string;
  children: React.ReactNode;
}

export function LetterBoard({ label, meta, footer, as = 'section', className, children }: LetterBoardProps) {
  const Tag = as as React.ElementType;
  return (
    <Tag className={cx('on-light bg-ink text-ground', className)}>
      {(label || meta) && (
        <div className="flex items-baseline justify-between gap-4 mx-4 sm:mx-5 pt-3 pb-2 border-b border-ground">
          <span className="t-label text-ground">{label}</span>
          {meta !== undefined && meta !== null && <span className="t-label text-ground/70 tabular-nums">{meta}</span>}
        </div>
      )}
      <div className="px-4 sm:px-5 py-4">{children}</div>
      {footer && <div className="flex flex-wrap items-center gap-2 mx-4 sm:mx-5 py-3 border-t border-ground/25">{footer}</div>}
    </Tag>
  );
}

// The text the owner edits on the board: reading face, 17px, navy on white.
export const boardTextClass =
  'block w-full bg-transparent text-ground t-read placeholder:text-ground/45 border-0 p-0 resize-none focus:outline-none field-sizing-content';

export interface LetterBoardTextProps {
  /** Names the field for screen readers. The board label is not a <label>. */
  'aria-label': string;
  value?: string;
  onChange?: (event: any) => void;
  rows?: number;
  className?: string;
  ref?: React.Ref<any>;
  /** Other textarea attributes (placeholder, maxLength, readOnly) pass through. */
  [attr: string]: any;
}

/** A textarea made for the board. It grows with its text where the browser allows. */
export function LetterBoardText({ className, rows = 4, ...rest }: LetterBoardTextProps) {
  return <textarea rows={rows} className={cx(boardTextClass, className)} {...rest} />;
}
