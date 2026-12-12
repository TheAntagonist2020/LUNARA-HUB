import React, { useState } from 'react';
import { ArrowRight, ArrowUpRight, Pencil, Trash2 } from 'lucide-react';
import { FilmJournalEntry } from '../../types';
import { entryOrigin, hasRating } from '../../data/sample';
import { BillingRow, Button, Chip, Kicker, Modal, SampleTag, Stamp } from '../ui';
import type { BillingItem } from '../ui';
import { fullDay, kindWord, shortAddress } from './parts';

// The sheet of one entry. It shows every field the entry has, and only
// those: no default kicker, no default model, no score the site did not
// send. Edit and removal are here. Both change this browser only.

interface EntrySheetProps {
  entry: FilmJournalEntry;
  /** The site's host name, from /api/health. null before the first answer. */
  site: string | null;
  /** The tag the wire is filtered by, or 'all'. */
  selectedTag: string;
  onClose: () => void;
  /** Opens Copilot with the entry loaded. */
  onDraft: (entry: FilmJournalEntry) => void;
  onEdit: (entry: FilmJournalEntry) => void;
  onDelete: (id: string) => void;
  /** Filters the wire by a tag. The same tag again clears the filter. */
  onPickTag: (tag: string) => void;
}

const hasAny = (items: BillingItem[]) => items.some((item) => item.value !== null && item.value !== undefined && item.value !== '' && item.value !== false);

/** A web address as a link in the code face. */
function Address({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="t-code text-ink break-all inline-flex items-center pointer-coarse:min-h-11 underline decoration-1 underline-offset-[3px] decoration-ink/40 hover:decoration-ink"
    >
      {shortAddress(url)}
    </a>
  );
}

export function EntrySheet({ entry, site, selectedTag, onClose, onDraft, onEdit, onDelete, onPickTag }: EntrySheetProps) {
  const [confirming, setConfirming] = useState(false);

  const origin = entryOrigin(entry);
  const day = fullDay(entry.dateWatched);
  const tags = (entry.tags || []).filter(Boolean);
  const siteName = site || 'the site';

  // The label line of the sheet already says the kind and the day.
  const record: BillingItem[] = [
    { role: 'Directed by', value: entry.director },
    // A synced entry carries the year of the post. Only an entry made by hand has the film's year.
    { role: 'Released', value: origin !== 'site' && entry.year ? String(entry.year) : null },
  ];
  const rated = hasRating(entry);

  const overrides = entry.signalOverrides;
  const siteFields: BillingItem[] = [
    { role: 'Section', value: entry.section },
    {
      role: 'Homepage',
      value: entry.featureOnHomepage
        ? typeof entry.featurePriority === 'number'
          ? `Featured, priority ${entry.featurePriority}`
          : 'Featured'
        : null,
    },
    { role: 'Context kicker', value: overrides?.signalContextKicker },
    { role: 'Details kicker', value: overrides?.articleDetailsKicker },
    { role: 'Note', value: overrides?.signalNoteOverride },
    { role: 'Filed under', value: overrides?.filedUnderOverride },
    { role: 'Link label', value: overrides?.journalCtaLabel },
    { role: 'Link', value: overrides?.journalCtaUrl ? <Address url={overrides.journalCtaUrl} /> : null },
    { role: 'Hero image', value: overrides?.hideHeroMedia ? 'Hidden on the post' : null },
  ];

  const trailer = entry.trailerInfo;
  const trailerFields: BillingItem[] = trailer?.trailerUrl
    ? [
        { role: 'Address', value: <Address url={trailer.trailerUrl} /> },
        { role: 'Label', value: trailer.trailerLabel },
        { role: 'Placement', value: trailer.trailerPlacement },
        { role: 'Credit', value: trailer.sourceCredit },
        { role: 'Note', value: trailer.editorialNote },
      ]
    : [];

  // A model is named only when the entry records one.
  const provenance = entry.provenance;
  const provenanceFields: BillingItem[] =
    provenance?.model || provenance?.provider
      ? [
          { role: 'Provider', value: provenance.provider },
          { role: 'Model', value: provenance.model ? <span className="t-code">{provenance.model}</span> : null },
          { role: 'Prompt version', value: provenance.promptVersion ? <span className="t-code">{provenance.promptVersion}</span> : null },
          { role: 'Config version', value: provenance.configVersion ? <span className="t-code">{provenance.configVersion}</span> : null },
          { role: 'Written', value: provenance.generatedAtGMT ? `${provenance.generatedAtGMT} GMT` : null },
        ]
      : [];

  const blocks = [
    { label: 'Site fields', items: siteFields },
    { label: 'Trailer', items: trailerFields },
    { label: 'Written by a model', items: provenanceFields },
  ].filter((block) => hasAny(block.items));

  return (
    <Modal
      onClose={onClose}
      size="lg"
      label={[kindWord(entry), day].filter(Boolean).join(' · ')}
      title={entry.title}
      footer={
        <>
          {/* On a phone the address line in the sheet is the link to the site. */}
          {entry.articleUrl && (
            <span className="max-sm:hidden sm:contents">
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
          <Button variant="gold" onClick={() => onDraft(entry)} iconRight={<ArrowRight aria-hidden className="w-4 h-4" />}>
            Draft social posts
          </Button>
        </>
      }
    >
      <div className="space-y-stack">
        <div className={entry.posterUrl ? 'grid gap-x-6 gap-y-4 sm:grid-cols-[minmax(0,1fr)_16rem]' : undefined}>
          <div className="min-w-0 space-y-4">
            {entry.reviewText && (
              <div>
                <Kicker tone="muted" className="mb-1.5">
                  {origin === 'site' ? `Excerpt from ${siteName}` : 'The text'}
                </Kicker>
                <p className="t-read text-ink whitespace-pre-line max-w-[62ch]">{entry.reviewText}</p>
              </div>
            )}
            {entry.favoriteQuote && (
              <blockquote className="border-l-2 border-gold pl-4">
                <Kicker tone="muted" className="mb-1">
                  Standout quote
                </Kicker>
                <p className="t-subhead italic text-ink">{entry.favoriteQuote}</p>
              </blockquote>
            )}
          </div>
          {entry.posterUrl && (
            <figure className="max-sm:order-first">
              <img
                src={entry.posterUrl}
                alt=""
                width={512}
                height={341}
                onError={(e: any) => ((e.currentTarget.parentElement as HTMLElement).style.display = 'none')}
                className="block w-full aspect-[3/2] object-cover bg-ground"
              />
              {origin === 'site' && <figcaption className="t-meta text-faint mt-1.5">Featured image on {siteName}.</figcaption>}
            </figure>
          )}
        </div>

        {(rated || hasAny(record)) && (
          <div className="flex items-center gap-4">
            <Stamp value={rated ? entry.rating : null} outOf={5} size="lead" />
            <BillingRow stacked size="sm" className="flex-1 min-w-0 border-t border-rule" items={record} />
          </div>
        )}

        {entry.articleUrl && (
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Kicker as="span" tone="muted" size="sm">
              On the site
            </Kicker>
            <Address url={entry.articleUrl} />
          </p>
        )}

        {tags.length > 0 && (
          <div role="group" aria-label="Filed under">
            <Kicker tone="muted" className="mb-1.5">
              Filed under
            </Kicker>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <Chip
                  key={tag}
                  size="sm"
                  selected={selectedTag === tag}
                  onClick={() => onPickTag(tag)}
                  title={selectedTag === tag ? 'Show every tag again' : `Show only the entries filed under ${tag}`}
                >
                  {tag}
                </Chip>
              ))}
            </div>
          </div>
        )}

        {blocks.length > 0 && (
          <div className="grid gap-x-8 gap-y-stack sm:grid-cols-2">
            {blocks.map((block) => (
              <section key={block.label} className="min-w-0">
                <Kicker as="h3" className="mb-1">
                  {block.label}
                </Kicker>
                <BillingRow stacked size="sm" valueFace="text" className="border-t border-rule" items={block.items} />
              </section>
            ))}
          </div>
        )}

        {/* Where this record lives, and the two things that change it. */}
        <div className="border-t border-rule pt-4">
          {confirming ? (
            <div role="alert" className="grid gap-x-6 gap-y-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <p className="t-body text-ink max-w-[52ch]">
                Remove this entry from the Hub?{' '}
                <span className="text-muted">
                  {origin === 'site' ? 'The site is not changed. The next sync brings a published post back.' : 'There is no undo.'}
                </span>
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="plain" size="sm" onClick={() => setConfirming(false)}>
                  Keep it
                </Button>
                <Button variant="danger" size="sm" onClick={() => onDelete(entry.id)}>
                  Remove it
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid gap-x-6 gap-y-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
              <p className="t-meta text-muted max-w-[52ch]">
                {origin === 'site' &&
                  `A copy of the post on ${siteName}. The feed sends the title, the excerpt, the day, the tags and the featured image. It sends no score and no director. `}
                {origin === 'local' && 'Made here. This entry is kept in this browser. It is not on the site. '}
                {origin === 'sample' && (
                  <>
                    <SampleTag className="mr-2" />
                    Bundled sample data. The first good sync with the site removes it.{' '}
                  </>
                )}
                Edits and removal change this browser only.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="plain" size="sm" icon={<Pencil aria-hidden className="w-3.5 h-3.5" />} onClick={() => onEdit(entry)}>
                  Edit the entry
                </Button>
                <Button variant="danger" size="sm" icon={<Trash2 aria-hidden className="w-3.5 h-3.5" />} onClick={() => setConfirming(true)}>
                  Remove from the Hub
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
