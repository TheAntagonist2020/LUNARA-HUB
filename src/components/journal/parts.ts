import { FilmJournalEntry } from '../../types';
import { entryOrigin, sitePostType, sitePostTypeLabel } from '../../data/sample';

// Shared pieces of the Journal screen.
//
// The Journal lists the entries the Hub holds: posts synced from the site,
// entries the owner made here, and the bundled samples before the first
// sync. A value shows only when the entry has it. A synced entry has no
// score and no director, and its year is the year of the post.

/** Entries on one page of the wire. */
export const PAGE_SIZE = 15;

// ── Dates ───────────────────────────────────────────────────────────────

/** The day of an entry as a date. null when the value is not a date. */
export function entryDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  // A plain day (2026-12-12) is a local day, not midnight UTC.
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "Nov 30". Empty when the value is not a date. */
export function dayStamp(value: string | null | undefined): string {
  const date = entryDate(value);
  return date ? date.toLocaleDateString([], { month: 'short', day: 'numeric' }) : '';
}

/** "Nov 30, 2026". Empty when the value is not a date. */
export function fullDay(value: string | null | undefined): string {
  const date = entryDate(value);
  return date ? date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : '';
}

/** Sort and group key of a month: "2026-11". Empty when the value is not a date. */
export function monthKey(value: string | null | undefined): string {
  const date = entryDate(value);
  if (!date) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** "November 2026" for a month key. "No date" for the empty key. */
export function monthName(key: string): string {
  if (!key) return 'No date';
  const [year, month] = key.split('-').map(Number);
  return new Date(year, month - 1, 1, 12).toLocaleDateString([], { month: 'long', year: 'numeric' });
}

// ── Kinds ───────────────────────────────────────────────────────────────

// The kind of an entry, for the tag of a row and for the filter.
//   review, journal, posts  the post type on the site
//   local                   made in the Hub, kept in this browser
//   sample                  bundled sample data
export function entryKind(entry: Pick<FilmJournalEntry, 'id'>): string {
  const origin = entryOrigin(entry);
  if (origin === 'site') return sitePostType(entry) || 'post';
  return origin;
}

/** The word on the tag of one entry: "Review", "Journal", "Made here". */
export function kindWord(entry: Pick<FilmJournalEntry, 'id'>): string {
  const origin = entryOrigin(entry);
  if (origin === 'site') return sitePostTypeLabel(entry) || 'Post';
  return origin === 'local' ? 'Made here' : 'Sample';
}

/** The word on a filter chip for a kind: "Reviews", "Journal", "Made here". */
export function kindFilterWord(kind: string): string {
  if (kind === 'review') return 'Reviews';
  if (kind === 'journal') return 'Journal';
  if (kind === 'posts' || kind === 'post') return 'Posts';
  if (kind === 'local') return 'Made here';
  if (kind === 'sample') return 'Sample';
  return kind.charAt(0).toUpperCase() + kind.slice(1);
}

// The order of the kind chips. Kinds not named here follow in name order.
const KIND_ORDER = ['review', 'journal', 'posts', 'post', 'local', 'sample'];

export function sortKinds(kinds: string[]): string[] {
  const rank = (k: string) => (KIND_ORDER.includes(k) ? KIND_ORDER.indexOf(k) : KIND_ORDER.length);
  return [...kinds].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

// ── Text ────────────────────────────────────────────────────────────────

/** A web address without the scheme and the last slash, for a link label. */
export function shortAddress(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

/** Under reduced motion a scroll jumps at once. */
export function scrollBehavior(): 'auto' | 'smooth' {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}
