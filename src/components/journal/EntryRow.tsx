import React from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { FilmJournalEntry } from '../../types';
import { entryOrigin, hasRating } from '../../data/sample';
import { BillingRow, Button, Kicker, SampleTag, Stamp, Tag, cx } from '../ui';
import type { BillingItem } from '../ui';
import { dayStamp, entryKind, kindWord } from './parts';

// One entry of the journal: a ruled row. The day and the kind hang on the
// left. Then the headline and the text, the billing row, the art and the
// door to Copilot. The headline opens the sheet of the entry, and the whole
// row is its click target. The first row of the list can be set as the
// lead: a larger title card, with its art.

interface EntryRowProps {
  key?: string;
  entry: FilmJournalEntry;
  /** Set this row as the lead of the page. */
  lead?: boolean;
  /** Keep the art column, so the rows of a page line up. */
  artColumn?: boolean;
  /** Opens the sheet of the entry. */
  onOpen: (entry: FilmJournalEntry) => void;
  /** Opens Copilot with the entry loaded. */
  onDraft: (entry: FilmJournalEntry) => void;
}

/** The billing row of an entry. An item with no value is left out. */
export function entryBilling(entry: FilmJournalEntry): BillingItem[] {
  const origin = entryOrigin(entry);
  const tags = (entry.tags || []).filter(Boolean);
  return [
    { role: 'Directed by', value: entry.director },
    // A synced entry carries the year of the post. Only an entry made by hand has the film's year.
    { role: 'Released', value: origin !== 'site' && entry.year ? String(entry.year) : null },
    { role: 'Filed under', value: tags.length > 0 ? tags.join(' · ') : null },
  ];
}

/** The day and the kind of an entry. A column on desktop, one line on a phone. */
function DayAndKind({ entry, className }: { entry: FilmJournalEntry; className?: string }) {
  const origin = entryOrigin(entry);
  const day = dayStamp(entry.dateWatched);
  return (
    <p className={cx('flex md:flex-col flex-wrap items-center md:items-start gap-x-2.5 gap-y-1.5', className)}>
      {day && (
        <span className="t-label-lg text-ink whitespace-nowrap" title={origin === 'site' ? 'Day the post was filed' : 'Day watched'}>
          {day}
        </span>
      )}
      {origin === 'sample' ? <SampleTag /> : <Tag tone={entryKind(entry) === 'review' ? 'gold' : 'plain'}>{kindWord(entry)}</Tag>}
    </p>
  );
}

// The headline button covers its row, so a click anywhere opens the sheet.
const HEADLINE_DOOR =
  'text-left transition-colors duration-150 group-hover:text-gold-light focus-visible:text-gold-light after:absolute after:inset-0 after:content-[""]';

export function EntryRow({ entry, lead = false, artColumn = false, onOpen, onDraft }: EntryRowProps) {
  const rated = hasRating(entry);
  const billing = entryBilling(entry);

  if (lead) {
    const hasArt = Boolean(entry.posterUrl);
    // With art the actions sit under the text. Without art they take the right edge, in line with the doors of the rows below.
    const actions = (
      <div className={cx('relative z-[1] flex flex-wrap gap-2', hasArt ? 'mt-4' : 'max-md:order-4 md:flex-col md:items-stretch md:pt-1')}>
        <Button onClick={() => onDraft(entry)} iconRight={<ArrowRight aria-hidden className="w-4 h-4" />}>
          Draft social posts
        </Button>
        {/* On a phone this door is in the sheet of the entry. */}
        {entry.articleUrl && (
          <span className="max-md:hidden md:contents">
            <Button
              variant="plain"
              href={entry.articleUrl}
              target="_blank"
              rel="noreferrer"
              iconRight={<ArrowUpRight aria-hidden className="w-4 h-4" />}
            >
              Open on the site
            </Button>
          </span>
        )}
      </div>
    );

    return (
      <li
        className={cx(
          'group relative border-b border-rule last:border-b-0 pt-4 pb-5 grid gap-x-5 gap-y-3 md:items-start',
          hasArt ? 'md:grid-cols-[5.5rem_minmax(0,1fr)_18rem]' : 'md:grid-cols-[5.5rem_minmax(0,1fr)_auto]',
        )}
      >
        <DayAndKind entry={entry} className="md:pt-1.5" />

        <div className="min-w-0 max-md:order-3">
          <Kicker className="mb-2">The newest entry</Kicker>
          <div className="flex items-start gap-3.5">
            <Stamp value={rated ? entry.rating : null} outOf={5} size="card" />
            <h3 className="t-headline md:text-[2.625rem] md:leading-[1] text-ink min-w-0 text-balance">
              <button type="button" onClick={() => onOpen(entry)} className={HEADLINE_DOOR}>
                {entry.title}
              </button>
            </h3>
          </div>
          {entry.reviewText && <p className="mt-3 t-read text-ink/85 max-w-[62ch] line-clamp-4">{entry.reviewText}</p>}
          <BillingRow className="mt-3" items={billing} />
          {hasArt && actions}
        </div>

        {hasArt ? (
          <div className="max-md:order-2 md:pt-1">
            <img
              src={entry.posterUrl}
              alt=""
              width={576}
              height={384}
              onError={(e: any) => ((e.currentTarget.parentElement as HTMLElement).style.display = 'none')}
              className="block w-full aspect-[3/2] object-cover bg-surface"
            />
          </div>
        ) : (
          actions
        )}
      </li>
    );
  }

  return (
    <li
      className={cx(
        'group relative border-b border-rule last:border-b-0 py-row grid gap-x-5 gap-y-1.5 md:items-start',
        artColumn
          ? 'md:grid-cols-[5.5rem_minmax(0,1fr)_6rem_auto] lg:grid-cols-[5.5rem_minmax(0,1fr)_13rem_6rem_auto] xl:grid-cols-[5.5rem_minmax(0,1fr)_15rem_6rem_auto]'
          : 'md:grid-cols-[5.5rem_minmax(0,1fr)_auto] lg:grid-cols-[5.5rem_minmax(0,1fr)_13rem_auto] xl:grid-cols-[5.5rem_minmax(0,1fr)_15rem_auto]',
      )}
    >
      <DayAndKind entry={entry} className="md:pt-1" />

      <div className="min-w-0">
        <div className="flex items-start gap-2.5">
          <Stamp value={rated ? entry.rating : null} outOf={5} size="row" />
          <h3 className="t-subhead text-ink min-w-0">
            <button type="button" onClick={() => onOpen(entry)} className={HEADLINE_DOOR}>
              {entry.title}
            </button>
          </h3>
        </div>
        {entry.reviewText && <p className="mt-1 t-body text-muted line-clamp-2 max-w-[72ch]">{entry.reviewText}</p>}
        {/* Under 1024px the billing row sits under the text. */}
        <BillingRow size="sm" className="mt-1.5 lg:hidden" items={billing} />
      </div>

      {/* From 1024px the billing row is a rail of its own. */}
      <div className="max-lg:hidden pt-1.5">
        <BillingRow size="sm" className="gap-y-1" items={billing} />
      </div>

      {artColumn && (
        <div className="max-md:hidden pt-0.5">
          {entry.posterUrl && (
            <img
              src={entry.posterUrl}
              alt=""
              width={192}
              height={128}
              loading="lazy"
              onError={(e: any) => ((e.currentTarget as HTMLImageElement).style.display = 'none')}
              className="block w-24 h-16 object-cover bg-surface"
            />
          )}
        </div>
      )}

      {/* The door to Copilot: a text door, not a box, so fifteen rows stay calm. */}
      <div className="relative z-[1] md:pt-0.5 max-md:-my-1">
        <button
          type="button"
          onClick={() => onDraft(entry)}
          aria-label={`Draft social posts for ${entry.title}`}
          className="group/door inline-flex items-center min-h-9 pointer-coarse:min-h-11 text-gold hover:text-gold-light transition-colors duration-150"
        >
          <span className="inline-flex items-center gap-1.5 t-label border-b border-gold/50 pb-px whitespace-nowrap">
            Draft social posts
            <ArrowRight aria-hidden className="w-3.5 h-3.5 transition-transform duration-150 group-hover/door:translate-x-1" />
          </span>
        </button>
      </div>
    </li>
  );
}
