import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cx } from './cx';
import { Kicker } from './Kicker';

// Modal: the one dialog frame. It gives a title, a close button, Escape to
// close, a focus trap, a scroll lock and focus return to the opener.
// On a phone it is a sheet that rises from the bottom edge.

export interface ModalProps {
  /** Render the dialog. The parent may also just mount and unmount it. */
  open?: boolean;
  onClose: () => void;
  /** Dialog title, in the display face. */
  title: React.ReactNode;
  /** Bebas label line above the title. */
  label?: React.ReactNode;
  /** Width from 640px: sm 28rem, md 36rem (default), lg 48rem, xl 60rem. */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** A row under the title, for Tabs or a StatusLine. */
  subhead?: React.ReactNode;
  /** The action row. It stays in view while the body scrolls. */
  footer?: React.ReactNode;
  /** Element to focus first. Default: the first focusable element in the body. */
  initialFocusRef?: { current: HTMLElement | null };
  /** A click on the backdrop closes the dialog. Default true. */
  closeOnBackdrop?: boolean;
  /** Body padding. Default true. Turn it off for a full-bleed table. */
  padded?: boolean;
  children: React.ReactNode;
}

const WIDTH = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-xl',
  lg: 'sm:max-w-3xl',
  xl: 'sm:max-w-5xl',
} as const;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Open dialogs share one scroll lock.
let lockCount = 0;
let savedOverflow = '';
let savedPadding = '';

function lockScroll() {
  if (lockCount === 0) {
    const root = document.documentElement;
    const gap = window.innerWidth - root.clientWidth;
    savedOverflow = root.style.overflow;
    savedPadding = root.style.paddingRight;
    root.style.overflow = 'hidden';
    if (gap > 0) root.style.paddingRight = `${gap}px`;
  }
  lockCount += 1;
}

function unlockScroll() {
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) {
    const root = document.documentElement;
    root.style.overflow = savedOverflow;
    root.style.paddingRight = savedPadding;
  }
}

export function Modal({
  open = true,
  onClose,
  title,
  label,
  size = 'md',
  subhead,
  footer,
  initialFocusRef,
  closeOnBackdrop = true,
  padded = true,
  children,
}: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    lockScroll();

    // Focus the asked element, else the first control in the body, else the frame.
    const body = bodyRef.current as HTMLDivElement | null;
    const first: HTMLElement | null =
      initialFocusRef?.current ?? body?.querySelector<HTMLElement>(FOCUSABLE) ?? (panelRef.current as HTMLDivElement | null);
    first?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      const panel = panelRef.current as HTMLDivElement | null;
      if (!panel) return;
      // Only the top dialog answers.
      const dialogs = document.querySelectorAll('[data-hub-modal]');
      if (dialogs[dialogs.length - 1] !== panel) return;

      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      if (items.length === 0) {
        e.preventDefault();
        panel.focus();
        return;
      }
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === firstItem || !panel.contains(active))) {
        e.preventDefault();
        lastItem.focus();
      } else if (!e.shiftKey && (active === lastItem || !panel.contains(active))) {
        e.preventDefault();
        firstItem.focus();
      }
    };
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('keydown', onKey);
      unlockScroll();
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6">
      <div
        aria-hidden
        className="absolute inset-0 bg-scrim/80 animate-fade-in"
        onMouseDown={closeOnBackdrop ? () => onCloseRef.current() : undefined}
      />
      <div
        ref={panelRef}
        data-hub-modal
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cx(
          'relative w-full flex flex-col bg-surface border-t-2 border-gold shadow-lift outline-none',
          'max-h-[92dvh] sm:max-h-[88dvh] animate-sheet-up sm:animate-scale-in',
          WIDTH[size],
        )}
      >
        <header className="flex items-start justify-between gap-4 pl-4 sm:pl-6 pr-2 sm:pr-3 pt-4 pb-3 shrink-0">
          <div className="min-w-0">
            {label && <Kicker className="mb-1.5">{label}</Kicker>}
            <h2 id={titleId} className="font-display text-[1.75rem] leading-[1.05] text-ink">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onCloseRef.current()}
            aria-label="Close"
            className="shrink-0 w-11 h-11 inline-flex items-center justify-center text-muted hover:text-ink hover:bg-raised transition-colors duration-150"
          >
            <X aria-hidden className="w-5 h-5" />
          </button>
        </header>

        {subhead && <div className="px-4 sm:px-6 shrink-0">{subhead}</div>}

        <div
          ref={bodyRef}
          className={cx('flex-1 min-h-0 overflow-y-auto overscroll-contain border-t border-rule', padded && 'px-4 sm:px-6 py-5')}
        >
          {children}
        </div>

        {footer && (
          <footer className="shrink-0 border-t border-rule px-4 sm:px-6 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
            {footer}
          </footer>
        )}
        {!footer && <div aria-hidden className="sm:hidden shrink-0 h-[env(safe-area-inset-bottom)]" />}
      </div>
    </div>,
    document.body,
  );
}
