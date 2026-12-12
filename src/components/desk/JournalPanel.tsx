import React from 'react';
import { ArrowRight } from 'lucide-react';
import { FilmJournalEntry } from '../../types';
import { useHub } from '../../data/hub';
import { entryOrigin, hasRating, sitePostTypeLabel } from '../../data/sample';
import { BillingRow, Button, EmptyState, Panel, SampleTag, Stamp, StatusLine, cx } from '../ui';
import { DESK_SECTION, SECTION_ANCHOR, shortDay } from './parts';

// From the journal: the newest entries as ruled rows, like the wire on the
// site. Each row has a door to Copilot. A value shows only when the entry
// has it. A synced entry has no score and no director, and its year is the
// year of the post, not of the film.

const SHOWN = 6;

interface JournalPanelProps {
  entries: FilmJournalEntry[];
  /** Count of entries that are not bundled samples. null when only samples are on screen. */
  realCount: number | null;
  onOpenNewJournal: () => void;
  /** Opens Copilot with the entry loaded. */
  onSelectJournalForAI: (entry: FilmJournalEntry) => void;
}

export function JournalPanel({ entries, realCount, onOpenNewJournal, onSelectJournalForAI }: JournalPanelProps) {
  const { sync, syncNow } = useHub();

  // Newest first, by the day of the post or the day watched. The sort is
  // stable, so entries of one day keep the order the site gave them.
  const newest = React.useMemo(
    () => [...entries].sort((a, b) => (b.dateWatched || '').localeCompare(a.dateWatched || '')).slice(0, SHOWN),
    [entries],
  );
  const anyArt = newest.some((e) => e.posterUrl);

  return (
    <Panel
      id={DESK_SECTION.journal}
      className={SECTION_ANCHOR}
      label="From the journal"
      title="Newest entries"
      count={realCount}
      note="Pick an entry. Copilot drafts the social posts from it."
      actions={
        <Button variant="plain" size="sm" onClick={onOpenNewJournal}>
          New entry
        </Button>
      }
    >
      {entries.length === 0 ? (
        <EmptyState
          compact
          label="No entries"
          title="The journal is empty here."
          action={
            <Button size="sm" loading={sync.state === 'syncing'} loadingLabel="Syncing" onClick={() => syncNow().catch(() => {})}>
              Sync with the site
            </Button>
          }
        >
          <p>Sync with the site to load the published posts, or add an entry by hand.</p>
          {sync.state === 'failed' && <StatusLine tone="error" word="Sync failed" detail={sync.error || 'The site did not answer.'} />}
        </EmptyState>
      ) : (
        <>
          <ul className="border-t border-rule-strong">
            {newest.map((entry) => {
              const origin = entryOrigin(entry);
              const day = shortDay(entry.dateWatched);
              const kind = origin === 'site' ? sitePostTypeLabel(entry) : origin === 'local' ? 'Made here' : null;
              return (
                <li
                  key={entry.id}
                  className={cx(
                    'py-row border-b border-rule grid gap-x-5 gap-y-2 sm:items-start',
                    anyArt ? 'sm:grid-cols-[6.5rem_minmax(0,1fr)_6rem_auto]' : 'sm:grid-cols-[6.5rem_minmax(0,1fr)_auto]',
                  )}
                >
                  {/* The date stamp of the row: the day over the kind. One line on a phone. */}
                  <p className="flex sm:flex-col flex-wrap items-center sm:items-start gap-x-2.5 gap-y-1 sm:pt-1">
                    {day && (
                      <span className="t-label-lg text-ink whitespace-nowrap" title={origin === 'site' ? 'Day the post was filed' : 'Day watched'}>
                        {day}
                      </span>
                    )}
                    {kind && <span className="t-label-sm text-gold">{kind}</span>}
                    {origin === 'sample' && <SampleTag />}
                  </p>

                  <div className="min-w-0">
                    <div className="flex items-start gap-2.5">
                      <Stamp value={hasRating(entry) ? entry.rating : null} outOf={5} size="row" />
                      <h3 className="t-subhead text-ink min-w-0">{entry.title}</h3>
                    </div>
                    <BillingRow
                      size="sm"
                      className="mt-1.5"
                      items={[
                        { role: 'Directed by', value: entry.director },
                        // A synced entry carries the year of the post. Only an entry made by hand has the film's year.
                        { role: 'Released', value: origin !== 'site' && entry.year ? String(entry.year) : null },
                      ]}
                    />
                    {entry.reviewText && <p className="mt-1 t-meta text-muted line-clamp-2">{entry.reviewText}</p>}
                  </div>

                  {anyArt && (
                    <div className="max-sm:hidden pt-0.5">
                      {entry.posterUrl && (
                        <img
                          src={entry.posterUrl}
                          alt=""
                          loading="lazy"
                          onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')}
                          className="w-24 h-16 object-cover"
                        />
                      )}
                    </div>
                  )}

                  <div className="sm:pt-0.5">
                    <Button
                      variant="plain"
                      size="sm"
                      onClick={() => onSelectJournalForAI(entry)}
                      iconRight={<ArrowRight aria-hidden className="w-3.5 h-3.5" />}
                      aria-label={`Draft social posts for ${entry.title}`}
                    >
                      Draft social posts
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
          {entries.length > newest.length && (
            <p className="t-meta text-muted mt-3">
              The {newest.length} newest of {entries.length}. The Journal has them all.
            </p>
          )}
        </>
      )}
    </Panel>
  );
}
