import React from 'react';
import { PlatformType } from '../../types';

// Small shared pieces of the Desk screen.

// Plain platform names for a label line.
export const PLATFORM_NAME: Record<PlatformType, string> = {
  twitter: 'X',
  instagram: 'Instagram',
  letterboxd: 'Letterboxd',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  threads: 'Threads',
};

// Section anchors. The gold leaf doors scroll to them.
export const DESK_SECTION = {
  pitches: 'desk-pitches',
  drafts: 'desk-drafts',
  queue: 'desk-queue',
  journal: 'desk-journal',
  activity: 'desk-activity',
} as const;

// Clears the sticky masthead when a door scrolls to a section.
export const SECTION_ANCHOR = 'scroll-mt-[calc(var(--hub-chrome)+1rem)]';

/** Scrolls to a section of the Desk. Jumps at once under reduced motion. */
export function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
}

// Env key names (WP_APP_PASSWORD) and the .env file name inside a message.
const CODE_WORD = /(\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b|\.env\b)/g;

/**
 * Shows a server message as it came, with env key names in the code face.
 * The words are not changed: the server text says what is missing and
 * what to do.
 */
export function EnvText({ text }: { text: string }) {
  const parts = text.split(CODE_WORD);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <code key={i} className="t-code text-ink">
            {part}
          </code>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}

// A date of another year shows its year. A date of this year does not.
const yearPart = (date: Date): { year?: 'numeric' } => (date.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' });

/** "Dec 12", or "Dec 12, 2025" for another year. Empty when the value is not a date. */
export function shortDay(value: string | null | undefined): string {
  if (!value) return '';
  // A plain day (2026-12-12) is a local day, not midnight UTC.
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', ...yearPart(date) });
}

/** "Dec 12, 9:30 PM", with the year for another year. Empty when the value is not a date. */
export function dayAndTime(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', ...yearPart(date) });
}

/** "1 draft", "3 drafts". */
export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** How an error state reads, from the HTTP status of the failed request. */
export function failureKind(status: number | null): { tone: 'warn' | 'error'; label: string } {
  if (status === 503) return { tone: 'warn', label: 'Not set up' };
  if (status === 501) return { tone: 'warn', label: 'Plugin update needed' };
  if (status === 401 || status === 403) return { tone: 'error', label: 'Refused' };
  return { tone: 'error', label: 'Not available' };
}
