import { FilmJournalEntry } from '../types';

// Helpers that keep bundled sample data and missing values honest.
// House rule: no fake data. A screen shows a value only when the site or the
// server supplied it, and sample rows always carry the sample label.

// The exact words of the label. The shell shows it; see SampleBanner in ui/.
export const SAMPLE_BANNER_TEXT = 'Sample data: not from your site';

// Bundled sample records use short numeric ids (film-1, post-101, act-5).
// A record the owner makes gets a 13-digit timestamp id, and a synced record
// gets a wp- id, so this test only ever matches the bundled samples.
export function isSampleId(id: string): boolean {
  return /^(film|post|act)-\d{1,6}$/.test(id);
}

export type EntryOrigin = 'site' | 'sample' | 'local';

// Where a journal entry came from: the live site, the sample bundle, or the
// owner's own entry kept in this browser.
export function entryOrigin(entry: Pick<FilmJournalEntry, 'id'>): EntryOrigin {
  if (entry.id.startsWith('wp-')) return 'site';
  if (isSampleId(entry.id)) return 'sample';
  return 'local';
}

// The site post type of a synced entry: 'review', 'journal' or 'posts'.
// null for sample and local entries. Use it for the badge of a card, in
// place of a default section name.
export function sitePostType(entry: Pick<FilmJournalEntry, 'id'>): string | null {
  const match = /^wp-(.+)-\d+$/.exec(entry.id);
  return match ? match[1] : null;
}

// Plain label for a synced entry's post type.
export function sitePostTypeLabel(entry: Pick<FilmJournalEntry, 'id'>): string | null {
  const type = sitePostType(entry);
  if (!type) return null;
  if (type === 'review') return 'Review';
  if (type === 'journal') return 'Journal';
  if (type === 'posts' || type === 'post') return 'Post';
  return type.charAt(0).toUpperCase() + type.slice(1);
}

// True when the entry has a real score. Synced entries have rating null.
export function hasRating(entry: Pick<FilmJournalEntry, 'rating'>): entry is { rating: number } {
  return typeof entry.rating === 'number' && Number.isFinite(entry.rating) && entry.rating > 0;
}

// Before this fix the server sent rating 4.5 and director "" for every
// synced post, and the browser stored them. This clears that invented score
// from stored entries. An entry the owner edited (it has a director) keeps
// its score.
export function dropInventedRatings(entries: FilmJournalEntry[]): FilmJournalEntry[] {
  let changed = false;
  const next = entries.map((entry) => {
    if (entry.id.startsWith('wp-') && entry.rating === 4.5 && !entry.director) {
      changed = true;
      return { ...entry, rating: null };
    }
    return entry;
  });
  return changed ? next : entries;
}

// TEMPORARY bridge for the old Journal screen (FilmJournal.tsx).
// That screen calls entry.rating.toFixed(1). The call throws when the rating
// is null. Until the screen is rebuilt, the shell gives it this stand-in.
// The stand-in prints as a dash and compares as 0. hasRating() and Stamp
// both treat it as "no score". It never goes into state or storage.
// Remove forOldJournalScreen() from App.tsx when FilmJournal.tsx uses
// hasRating().
const NO_SCORE = Object.freeze({
  valueOf: () => 0,
  toFixed: () => '\u2014',
  toString: () => '\u2014',
  toJSON: () => null,
}) as unknown as number;

export function forOldJournalScreen(entries: FilmJournalEntry[]): FilmJournalEntry[] {
  return entries.map((entry) => (typeof entry.rating === 'number' ? entry : { ...entry, rating: NO_SCORE }));
}
