import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, RefreshCw, Search } from 'lucide-react';
import { FilmJournalEntry } from '../types';
import { useHub, useHubHealth } from '../data/hub';
import { hasRating, isSampleId } from '../data/sample';
import { Button, Chip, EmptyState, Field, Kicker, ScreenTitle, StatusLine } from './ui';
import type { ScreenCount } from './ui';
import { EntryRow } from './journal/EntryRow';
import { EntrySheet } from './journal/EntrySheet';
import { PAGE_SIZE, entryKind, kindFilterWord, monthKey, monthName, scrollBehavior, sortKinds } from './journal/parts';

// The Journal: every entry the Hub holds, as a dated wire. Newest first,
// grouped by month, one page at a time. The headline of a row opens the
// sheet of the entry. The Hub shows a value only when the entry has it.

interface FilmJournalProps {
  entries: FilmJournalEntry[];
  onOpenNewJournal: () => void;
  onEditJournal: (entry: FilmJournalEntry) => void;
  onDeleteJournal: (id: string) => void;
  onSelectJournalForAI: (entry: FilmJournalEntry) => void;
  onSyncFromWordPress?: () => Promise<number>;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

// A short chip ("All", "5") is still 44px wide on a touch screen.
const CHIP = 'pointer-coarse:min-w-11 justify-center';

export function FilmJournal({
  entries,
  onOpenNewJournal,
  onEditJournal,
  onDeleteJournal,
  onSelectJournalForAI,
  onSyncFromWordPress,
}: FilmJournalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | 'all'>('all');
  const [selectedSection, setSelectedSection] = useState<string | 'all'>('all');
  const [selectedKind, setSelectedKind] = useState<string | 'all'>('all');
  const [minRating, setMinRating] = useState<number>(0);
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null);
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'done' | 'error'>('idle');
  const [syncMessage, setSyncMessage] = useState<string>('');
  const [page, setPage] = useState(1);
  const wireRef = useRef<HTMLDivElement>(null);

  const { sync } = useHub();
  const { health } = useHubHealth();
  const site = health?.integrations.wordpressSite || null;
  const siteName = site || 'the site';

  const handleWordPressSync = async () => {
    if (!onSyncFromWordPress || syncState === 'syncing') return;
    setSyncState('syncing');
    setSyncMessage('');
    try {
      const added = await onSyncFromWordPress();
      setSyncState('done');
      setSyncMessage(added > 0 ? `${added} new from ${siteName}.` : 'Nothing new. The journal is up to date.');
    } catch (err: any) {
      setSyncState('error');
      setSyncMessage(err.message || 'Sync failed');
    }
  };

  // Newest first, by the day of the post or the day watched. The sort is
  // stable, so entries of one day keep the order the site gave them.
  const sorted = useMemo(
    () => [...entries].sort((a, b) => (b.dateWatched || '').localeCompare(a.dateWatched || '')),
    [entries],
  );

  // What the filters can offer. Each one comes from the entries on hand.
  const { kinds, kindCount, tagCount, allTags, allSections, anyRated } = useMemo(() => {
    const kindCount = new Map<string, number>();
    const tagCount = new Map<string, number>();
    const sections = new Set<string>();
    let anyRated = false;
    for (const entry of entries) {
      const kind = entryKind(entry);
      kindCount.set(kind, (kindCount.get(kind) || 0) + 1);
      for (const tag of entry.tags || []) if (tag) tagCount.set(tag, (tagCount.get(tag) || 0) + 1);
      if (entry.section) sections.add(entry.section);
      if (hasRating(entry)) anyRated = true;
    }
    const allTags = [...tagCount.keys()].sort((a, b) => (tagCount.get(b) || 0) - (tagCount.get(a) || 0) || a.localeCompare(b));
    return { kinds: sortKinds([...kindCount.keys()]), kindCount, tagCount, allTags, allSections: [...sections].sort(), anyRated };
  }, [entries]);

  // A filter value that no entry has any more counts as "all".
  const kind = kinds.includes(selectedKind) ? selectedKind : 'all';
  const tag = allTags.includes(selectedTag) ? selectedTag : 'all';
  const section = allSections.includes(selectedSection) ? selectedSection : 'all';
  const rating = anyRated ? minRating : 0;
  const query = searchQuery.trim().toLowerCase();
  const filtering = query !== '' || kind !== 'all' || tag !== 'all' || section !== 'all' || rating > 0;

  const filteredEntries = useMemo(
    () =>
      sorted.filter((entry) => {
        const matchesSearch =
          query === '' ||
          entry.title.toLowerCase().includes(query) ||
          (entry.director || '').toLowerCase().includes(query) ||
          (entry.reviewText || '').toLowerCase().includes(query) ||
          (entry.tags || []).some((t) => t.toLowerCase().includes(query));
        const matchesKind = kind === 'all' || entryKind(entry) === kind;
        const matchesTag = tag === 'all' || entry.tags?.includes(tag);
        const matchesSection = section === 'all' || entry.section === section;
        // An entry with no score never passes a score filter.
        const matchesRating = rating === 0 || (hasRating(entry) && entry.rating >= rating);
        return matchesSearch && matchesKind && matchesTag && matchesSection && matchesRating;
      }),
    [sorted, query, kind, tag, section, rating],
  );

  // One page of the wire.
  const pageCount = Math.max(1, Math.ceil(filteredEntries.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const first = (currentPage - 1) * PAGE_SIZE;
  const pageEntries = filteredEntries.slice(first, first + PAGE_SIZE);
  const showLead = currentPage === 1 && !filtering;

  // A changed filter starts again at page 1.
  useEffect(() => {
    setPage(1);
  }, [query, kind, tag, section, rating]);

  const goToPage = (next: number) => {
    setPage(Math.min(Math.max(1, next), pageCount));
    requestAnimationFrame(() => (wireRef.current as HTMLDivElement | null)?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' }));
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedKind('all');
    setSelectedTag('all');
    setSelectedSection('all');
    setMinRating(0);
  };

  // The rows of the page, in month groups. A count is the month's whole
  // count in the list, not the part on this page.
  const monthTotals = useMemo(() => {
    const totals = new Map<string, number>();
    for (const entry of filteredEntries) {
      const key = monthKey(entry.dateWatched);
      totals.set(key, (totals.get(key) || 0) + 1);
    }
    return totals;
  }, [filteredEntries]);

  const groups: Array<{ key: string; entries: FilmJournalEntry[] }> = [];
  for (const entry of pageEntries) {
    const key = monthKey(entry.dateWatched);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.entries.push(entry);
    else groups.push({ key, entries: [entry] });
  }
  // A month that began on the page before.
  const continuedKey = first > 0 && pageEntries.length > 0 ? monthKey(filteredEntries[first - 1].dateWatched) : null;
  const pageHasArt = pageEntries.some((entry, i) => entry.posterUrl && !(showLead && i === 0));

  // Counts for the title card. Sample entries are never counted.
  const realEntries = entries.filter((entry) => !isSampleId(entry.id));
  const realKinds = kinds.filter((k) => k !== 'sample');
  const counts: ScreenCount[] = [{ value: realEntries.length > 0 ? realEntries.length : null, label: plural(realEntries.length, 'entry', 'entries') }];
  if (realKinds.length > 1) {
    for (const k of realKinds) {
      const n = kindCount.get(k) || 0;
      counts.push({
        value: n,
        label:
          k === 'review' ? plural(n, 'review', 'reviews') : k === 'journal' ? plural(n, 'journal post', 'journal posts') : k === 'local' ? 'made here' : kindFilterWord(k).toLowerCase(),
      });
    }
  }
  const onlySamples = entries.length > 0 && realEntries.length === 0;

  const openEntry = expandedEntryId ? entries.find((entry) => entry.id === expandedEntryId) || null : null;
  const busy = syncState === 'syncing' || sync.state === 'syncing';

  return (
    <div className="space-y-stack animate-fade-in">
      <ScreenTitle
        label={site ? `${site} · Journal` : 'Journal'}
        title="The Journal"
        em={kinds.some((k) => k !== 'sample' && k !== 'local') ? 'on the site' : undefined}
        counts={counts}
        lede={
          onlySamples
            ? 'These entries are bundled samples. Sync with the site to load the published reviews and journal posts.'
            : `Reviews and journal posts published on ${siteName}, newest first. An entry made here stays in this browser.`
        }
        actions={
          <>
            {onSyncFromWordPress && (
              <Button
                variant="plain"
                icon={<RefreshCw aria-hidden className="w-4 h-4" />}
                loading={busy}
                loadingLabel="Syncing"
                onClick={handleWordPressSync}
                title={`Read the published posts from ${siteName}`}
              >
                Sync with the site
              </Button>
            )}
            <Button icon={<Plus aria-hidden className="w-4 h-4" />} onClick={onOpenNewJournal}>
              New entry
            </Button>
          </>
        }
      />

      {/* The result of the last sync from this screen, or the reason the shell's sync failed. */}
      {syncState === 'done' && syncMessage && <StatusLine live tone="ok" word="Synced" detail={syncMessage} />}
      {syncState === 'error' && <StatusLine live tone="error" word="Sync failed" detail={syncMessage} />}
      {syncState === 'idle' && sync.state === 'failed' && (
        <StatusLine tone="error" word="Sync failed" detail={sync.error || 'The site did not answer.'} />
      )}

      {entries.length === 0 ? (
        busy ? (
          <StatusLine live tone="busy" word="Syncing" detail={`Reading the published posts from ${siteName}.`} />
        ) : (
          <EmptyState
            label="No entries"
            title="The journal is empty here."
            action={onSyncFromWordPress ? <Button onClick={handleWordPressSync}>Sync with the site</Button> : undefined}
          >
            <p>Sync with the site to load the published posts. New entry adds one by hand.</p>
          </EmptyState>
        )
      ) : (
        <>
          {/* Filters. Each control shows only when the entries give it something to do. */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <div className="relative w-full md:w-80">
              <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-faint" />
              <Field
                dense
                hideLabel
                label="Search the journal"
                type="search"
                value={searchQuery}
                onChange={(e: any) => setSearchQuery(e.target.value)}
                placeholder="Search titles, text and tags"
                controlClassName="pl-8"
              />
            </div>

            {kinds.length > 1 && (
              <div role="group" aria-label="Kind of entry" className="flex flex-wrap items-center gap-1.5">
                <Kicker as="span" size="sm" tone="muted" className="mr-1">
                  Show
                </Kicker>
                <Chip size="sm" className={CHIP} selected={kind === 'all'} count={entries.length} onClick={() => setSelectedKind('all')}>
                  All
                </Chip>
                {kinds.map((k) => (
                  <Chip key={k} size="sm" className={CHIP} selected={kind === k} count={kindCount.get(k)} onClick={() => setSelectedKind(k)}>
                    {kindFilterWord(k)}
                  </Chip>
                ))}
              </div>
            )}

            {allSections.length > 0 && (
              <div role="group" aria-label="Section" className="flex flex-wrap items-center gap-1.5">
                <Kicker as="span" size="sm" tone="muted" className="mr-1">
                  Section
                </Kicker>
                <Chip size="sm" className={CHIP} selected={section === 'all'} onClick={() => setSelectedSection('all')}>
                  All
                </Chip>
                {allSections.map((s) => (
                  <Chip key={s} size="sm" className={CHIP} selected={section === s} onClick={() => setSelectedSection(s)}>
                    {s}
                  </Chip>
                ))}
              </div>
            )}

            {anyRated && (
              <div role="group" aria-label="Score" className="flex flex-wrap items-center gap-1.5">
                <Kicker as="span" size="sm" tone="muted" className="mr-1">
                  Score
                </Kicker>
                <Chip size="sm" className={CHIP} selected={rating === 0} onClick={() => setMinRating(0)}>
                  Any
                </Chip>
                <Chip size="sm" className={CHIP} selected={rating === 4} onClick={() => setMinRating(4)}>
                  4 and up
                </Chip>
                <Chip size="sm" className={CHIP} selected={rating === 5} onClick={() => setMinRating(5)}>
                  5
                </Chip>
              </div>
            )}

            {allTags.length > 0 && (
              <Field
                as="select"
                dense
                hideLabel
                label="Filed under"
                className="w-full sm:w-56"
                value={tag}
                onChange={(e: any) => setSelectedTag(e.target.value)}
              >
                <option value="all">Filed under: any tag</option>
                {allTags.map((t) => (
                  <option key={t} value={t}>
                    {t} ({tagCount.get(t)})
                  </option>
                ))}
              </Field>
            )}
          </div>

          {filtering && (
            <p role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1 t-meta text-muted">
              <span>
                {filteredEntries.length} of {entries.length} {plural(entries.length, 'entry', 'entries')} {plural(filteredEntries.length, 'matches', 'match')}.
              </span>
              <Button variant="plain" size="sm" onClick={clearFilters}>
                Clear the filters
              </Button>
            </p>
          )}

          {filteredEntries.length === 0 ? (
            <EmptyState compact label="No match" title="No entry matches these filters.">
              <p>Change the search or clear the filters to see every entry.</p>
            </EmptyState>
          ) : (
            <div ref={wireRef} className="scroll-mt-[calc(var(--hub-chrome)+1rem)] space-y-6">
              {groups.map((group, groupIndex) => (
                <section key={group.key || 'undated'} aria-label={monthName(group.key)}>
                  <h2 className="flex items-baseline justify-between gap-4 border-t border-rule-gold pt-2.5 pb-2">
                    <span className="flex items-baseline gap-3">
                      <span className="t-label-xl text-ink">{monthName(group.key)}</span>
                      {groupIndex === 0 && continuedKey === group.key && <span className="t-label-sm text-faint">Continued</span>}
                    </span>
                    <span className="t-label text-muted tabular-nums">
                      <span className="text-gold">{monthTotals.get(group.key)}</span> {plural(monthTotals.get(group.key) || 0, 'entry', 'entries')}
                    </span>
                  </h2>
                  <ul className="border-t border-rule">
                    {group.entries.map((entry) => (
                      <EntryRow
                        key={entry.id}
                        entry={entry}
                        lead={showLead && entry === pageEntries[0]}
                        artColumn={pageHasArt}
                        onOpen={(e) => setExpandedEntryId(e.id)}
                        onDraft={onSelectJournalForAI}
                      />
                    ))}
                  </ul>
                </section>
              ))}

              {/* The pager. One page holds 15 entries. */}
              <nav aria-label="Pages of the journal" className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-rule-strong pt-3">
                <p className="t-meta text-muted tabular-nums">
                  {first + 1} to {first + pageEntries.length} of {filteredEntries.length}
                  {filtering ? ' that match' : ''}
                </p>
                {pageCount > 1 && (
                  <div className="flex items-center gap-2">
                    <Button
                      variant="plain"
                      size="sm"
                      icon={<ChevronLeft aria-hidden className="w-4 h-4" />}
                      disabled={currentPage === 1}
                      onClick={() => goToPage(currentPage - 1)}
                    >
                      Newer
                    </Button>
                    <span className="t-label text-ink tabular-nums px-1" aria-current="page">
                      Page {currentPage} of {pageCount}
                    </span>
                    <Button
                      variant="plain"
                      size="sm"
                      iconRight={<ChevronRight aria-hidden className="w-4 h-4" />}
                      disabled={currentPage === pageCount}
                      onClick={() => goToPage(currentPage + 1)}
                    >
                      Older
                    </Button>
                  </div>
                )}
              </nav>
            </div>
          )}
        </>
      )}

      {openEntry && (
        <EntrySheet
          entry={openEntry}
          site={site}
          selectedTag={tag}
          onClose={() => setExpandedEntryId(null)}
          onDraft={(entry) => {
            setExpandedEntryId(null);
            onSelectJournalForAI(entry);
          }}
          onEdit={(entry) => {
            setExpandedEntryId(null);
            onEditJournal(entry);
          }}
          onDelete={(id) => {
            setExpandedEntryId(null);
            onDeleteJournal(id);
          }}
          onPickTag={(picked) => {
            setSelectedTag(tag === picked ? 'all' : picked);
            setExpandedEntryId(null);
          }}
        />
      )}
    </div>
  );
}
