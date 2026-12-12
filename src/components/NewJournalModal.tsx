import React, { useId, useRef, useState } from 'react';
import { FilmJournalEntry, LunaraProvenance, LunaraSignalOverrides, LunaraTrailerInfo } from '../types';
import { entryOrigin, hasRating } from '../data/sample';
import { useHubHealth } from '../data/hub';
import { BillingRow, Button, Field, LetterBoard, LetterBoardText, Modal, Tabs } from './ui';
import { Switch } from './ui/Switch';

// The journal entry form. It makes a new entry or edits one. The entry is
// kept in this browser: nothing is sent to the site.
//
// No field starts with an invented value. An empty score is saved as no
// score. A model is named only when the owner names one.

interface NewJournalModalProps {
  entryToEdit?: FilmJournalEntry | null;
  onSave: (entryData: Partial<FilmJournalEntry>) => void;
  onClose: () => void;
}

type FormTab = 'core' | 'cms' | 'trailer' | 'provenance';
type Section = NonNullable<FilmJournalEntry['section']>;
type Placement = NonNullable<LunaraTrailerInfo['trailerPlacement']>;

const SECTIONS: Section[] = ['Signal', 'Awards Season', 'Box Office', 'Casting & Production', 'News', 'Physical Media', 'Streaming'];
const PLACEMENTS: Array<{ value: Placement; label: string }> = [
  { value: 'After first paragraph', label: 'After the first paragraph' },
  { value: 'Hero', label: 'At the top' },
  { value: 'Footer', label: 'At the bottom' },
];

// The shell stores only the fields of the first tab for a new entry (see
// handleSaveJournal in App.tsx). So the other three tabs open after the
// first save. Set this to true when the shell stores them for a new entry.
const NEW_ENTRY_KEEPS_SITE_FIELDS = false;

/** Drops the empty keys of an object. Gives undefined when nothing is left. */
function prune<T extends object>(source: T): T | undefined {
  const kept = Object.entries(source).filter(([, value]) => value !== undefined && value !== null && value !== '' && value !== false);
  return kept.length > 0 ? (Object.fromEntries(kept) as T) : undefined;
}

const wordCount = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);

export function NewJournalModal({ entryToEdit, onSave, onClose }: NewJournalModalProps) {
  const formId = useId();
  const textErrorId = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  const yearRef = useRef<HTMLInputElement>(null);
  const ratingRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const priorityRef = useRef<HTMLInputElement>(null);
  const { health } = useHubHealth();
  const site = health?.integrations.wordpressSite || null;
  const origin = entryToEdit ? entryOrigin(entryToEdit) : 'local';

  const [activeTab, setActiveTab] = useState<FormTab>('core');
  const [errors, setErrors] = useState<{ title?: string; text?: string; year?: string; rating?: string; priority?: string }>({});

  // The entry
  const [title, setTitle] = useState(entryToEdit?.title || '');
  const [director, setDirector] = useState(entryToEdit?.director || '');
  // A new entry starts at this year, in view, so the owner can change it. The record needs a year.
  const [year, setYear] = useState<string>(String(entryToEdit?.year || new Date().getFullYear()));
  const [posterUrl, setPosterUrl] = useState(entryToEdit?.posterUrl || '');
  // No score until the owner gives one.
  const [rating, setRating] = useState<string>(entryToEdit && hasRating(entryToEdit) ? String(entryToEdit.rating) : '');
  const [reviewText, setReviewText] = useState(entryToEdit?.reviewText || '');
  const [favoriteQuote, setFavoriteQuote] = useState(entryToEdit?.favoriteQuote || '');
  const [tagsStr, setTagsStr] = useState(entryToEdit?.tags ? entryToEdit.tags.join(', ') : '');
  const [articleUrl, setArticleUrl] = useState(entryToEdit?.articleUrl || '');

  // Site fields
  const [section, setSection] = useState<Section | ''>(entryToEdit?.section || '');
  const [featureOnHomepage, setFeatureOnHomepage] = useState<boolean>(entryToEdit?.featureOnHomepage ?? false);
  const [featurePriority, setFeaturePriority] = useState<string>(
    typeof entryToEdit?.featurePriority === 'number' ? String(entryToEdit.featurePriority) : '',
  );
  const [signalContextKicker, setSignalContextKicker] = useState(entryToEdit?.signalOverrides?.signalContextKicker || '');
  const [articleDetailsKicker, setArticleDetailsKicker] = useState(entryToEdit?.signalOverrides?.articleDetailsKicker || '');
  const [journalCtaLabel, setJournalCtaLabel] = useState(entryToEdit?.signalOverrides?.journalCtaLabel || '');
  const [journalCtaUrl, setJournalCtaUrl] = useState(entryToEdit?.signalOverrides?.journalCtaUrl || '');
  const [hideHeroMedia, setHideHeroMedia] = useState<boolean>(entryToEdit?.signalOverrides?.hideHeroMedia || false);

  // Trailer
  const [trailerUrl, setTrailerUrl] = useState(entryToEdit?.trailerInfo?.trailerUrl || '');
  const [trailerPlacement, setTrailerPlacement] = useState<Placement | ''>(entryToEdit?.trailerInfo?.trailerPlacement || '');
  const [trailerLabel, setTrailerLabel] = useState(entryToEdit?.trailerInfo?.trailerLabel || '');
  const [sourceCredit, setSourceCredit] = useState(entryToEdit?.trailerInfo?.sourceCredit || '');
  const [editorialNote, setEditorialNote] = useState(entryToEdit?.trailerInfo?.editorialNote || '');

  // Provenance
  const [configVersion, setConfigVersion] = useState(entryToEdit?.provenance?.configVersion || '');
  const [promptVersion, setPromptVersion] = useState(entryToEdit?.provenance?.promptVersion || '');
  const [provider, setProvider] = useState(entryToEdit?.provenance?.provider || '');
  const [model, setModel] = useState(entryToEdit?.provenance?.model || '');

  const siteFieldsOpen = Boolean(entryToEdit) || NEW_ENTRY_KEEPS_SITE_FIELDS;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const found: typeof errors = {};
    if (!title.trim()) found.title = 'Give the entry a title.';
    if (!reviewText.trim()) found.text = 'Write the text of the entry.';
    const yearNumber = Number(year);
    if (!year.trim() || !Number.isInteger(yearNumber) || yearNumber < 1888 || yearNumber > 2100) found.year = 'Give a year, for example 2026.';
    const ratingNumber = rating.trim() === '' ? null : Number(rating);
    if (ratingNumber !== null && !(ratingNumber >= 0.5 && ratingNumber <= 5)) found.rating = 'Use a number from 0.5 to 5, or leave it empty.';
    const priorityNumber = featureOnHomepage && featurePriority.trim() !== '' ? Number(featurePriority) : undefined;
    if (priorityNumber !== undefined && !(Number.isInteger(priorityNumber) && priorityNumber >= 0)) found.priority = 'Use a whole number, 0 or more.';

    setErrors(found);
    if (Object.keys(found).length > 0) {
      // Show the tab that holds the first problem, then put the cursor in it.
      const firstRef = found.title ? titleRef : found.year ? yearRef : found.rating ? ratingRef : found.text ? textRef : priorityRef;
      setActiveTab(firstRef === priorityRef ? 'cms' : 'core');
      requestAnimationFrame(() => (firstRef.current as HTMLElement | null)?.focus());
      return;
    }

    const tags = tagsStr
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    // Keys this form does not edit stay as they were.
    const signalOverrides = prune<LunaraSignalOverrides>({
      ...entryToEdit?.signalOverrides,
      signalContextKicker: signalContextKicker.trim(),
      articleDetailsKicker: articleDetailsKicker.trim(),
      journalCtaLabel: journalCtaLabel.trim(),
      journalCtaUrl: journalCtaUrl.trim(),
      hideHeroMedia,
    });
    const trailerInfo = prune<LunaraTrailerInfo>({
      ...entryToEdit?.trailerInfo,
      trailerUrl: trailerUrl.trim(),
      trailerPlacement: trailerPlacement || undefined,
      trailerLabel: trailerLabel.trim(),
      sourceCredit: sourceCredit.trim(),
      editorialNote: editorialNote.trim(),
    });
    // The time a model wrote the text is kept as it was. A save does not set it.
    const provenance = prune<LunaraProvenance>({
      ...entryToEdit?.provenance,
      configVersion: configVersion.trim(),
      promptVersion: promptVersion.trim(),
      provider: provider.trim(),
      model: model.trim(),
    });

    onSave({
      ...(entryToEdit ? { id: entryToEdit.id } : {}),
      title: title.trim(),
      director: director.trim(),
      year: yearNumber,
      posterUrl: posterUrl.trim(),
      rating: ratingNumber,
      reviewText,
      favoriteQuote: favoriteQuote.trim() || undefined,
      tags,
      articleUrl: articleUrl.trim() || undefined,
      status: entryToEdit?.status || 'logged',
      dateWatched: entryToEdit?.dateWatched || new Date().toISOString().split('T')[0],
      section: section || undefined,
      featureOnHomepage: featureOnHomepage ? true : undefined,
      featurePriority: priorityNumber,
      signalOverrides,
      trailerInfo,
      provenance,
    });

    onClose();
  };

  const words = wordCount(reviewText);

  return (
    <Modal
      onClose={onClose}
      size="lg"
      label="Journal"
      title={entryToEdit ? 'Edit the entry' : 'New entry'}
      initialFocusRef={titleRef}
      subhead={
        <Tabs<FormTab>
          ariaLabel="Parts of the entry"
          idBase={formId}
          size="sm"
          className="-mb-px"
          value={activeTab}
          onChange={setActiveTab}
          items={[
            { id: 'core', label: 'The entry' },
            { id: 'cms', label: 'Site fields', disabled: !siteFieldsOpen },
            { id: 'trailer', label: 'Trailer', disabled: !siteFieldsOpen },
            { id: 'provenance', label: 'Provenance', disabled: !siteFieldsOpen },
          ]}
        />
      }
      footer={
        <>
          <p className="t-meta text-muted sm:mr-auto">
            {origin === 'site' ? 'Saved in this browser. The post on the site is not changed.' : 'Saved in this browser. Nothing is sent to the site.'}
          </p>
          <div className="flex gap-2 sm:contents">
            <Button variant="plain" className="max-sm:flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="gold" className="max-sm:flex-1" type="submit" form={formId}>
              Save the entry
            </Button>
          </div>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate>
        {/* The entry */}
        {activeTab === 'core' && (
          <div role="tabpanel" aria-labelledby={`${formId}-core`} className="space-y-4">
            {!siteFieldsOpen && (
              <p className="t-meta text-muted">
                A new entry keeps the fields on this tab. The other three tabs open after the first save: choose Edit the entry.
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                ref={titleRef}
                label="Title"
                required
                type="text"
                value={title}
                onChange={(e: any) => setTitle(e.target.value)}
                placeholder="The film, or the headline"
                error={errors.title}
              />
              <Field
                label="Director"
                type="text"
                value={director}
                onChange={(e: any) => setDirector(e.target.value)}
                hint={origin === 'site' && !entryToEdit?.director ? 'The site feed sends no director.' : undefined}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Field
                ref={yearRef}
                label="Release year"
                type="number"
                inputMode="numeric"
                value={year}
                onChange={(e: any) => setYear(e.target.value)}
                error={errors.year}
                hint={
                  origin === 'site'
                    ? 'The site sent the year of the post. Change it if the film differs.'
                    : entryToEdit
                      ? undefined
                      : 'Starts at this year. Change it to the film’s year.'
                }
              />
              <Field
                ref={ratingRef}
                label="Score"
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0.5"
                max="5"
                value={rating}
                onChange={(e: any) => setRating(e.target.value)}
                placeholder="No score"
                error={errors.rating}
                hint="0.5 to 5. Leave it empty for no score."
              />
            </div>

            <div>
              <LetterBoard label="The text · required" meta={`${words} ${words === 1 ? 'word' : 'words'}`}>
                <LetterBoardText
                  ref={textRef}
                  aria-label="The text of the entry"
                  aria-required="true"
                  aria-invalid={errors.text ? true : undefined}
                  aria-describedby={errors.text ? textErrorId : undefined}
                  rows={5}
                  className="min-h-32"
                  value={reviewText}
                  onChange={(e: any) => setReviewText(e.target.value)}
                  placeholder="Write the review or the note"
                />
              </LetterBoard>
              {errors.text && (
                <p id={textErrorId} role="alert" className="t-meta text-bad mt-1.5">
                  {errors.text}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Standout quote"
                type="text"
                value={favoriteQuote}
                onChange={(e: any) => setFavoriteQuote(e.target.value)}
                placeholder="A line from the film"
              />
              <Field
                label="Tags"
                type="text"
                value={tagsStr}
                onChange={(e: any) => setTagsStr(e.target.value)}
                hint="Put a comma between two tags."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Image link"
                type="text"
                inputMode="url"
                value={posterUrl}
                onChange={(e: any) => setPosterUrl(e.target.value)}
                placeholder="https://"
                hint="Official key art only. Kept as a link."
              />
              <Field
                label={site ? `Link on ${site}` : 'Link on the site'}
                type="text"
                inputMode="url"
                value={articleUrl}
                onChange={(e: any) => setArticleUrl(e.target.value)}
                placeholder="https://"
              />
            </div>
          </div>
        )}

        {/* Site fields */}
        {activeTab === 'cms' && (
          <div role="tabpanel" aria-labelledby={`${formId}-cms`} className="space-y-4">
            <p className="t-meta text-muted">
              These match the journal fields of the site. They are kept with this entry in the browser. Leave a field empty to set nothing.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field as="select" label="Section" value={section} onChange={(e: any) => setSection(e.target.value as Section | '')}>
                <option value="">Not set</option>
                {SECTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Field>
              <Field
                label="Context kicker"
                type="text"
                value={signalContextKicker}
                onChange={(e: any) => setSignalContextKicker(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Details kicker"
                type="text"
                value={articleDetailsKicker}
                onChange={(e: any) => setArticleDetailsKicker(e.target.value)}
              />
              <Field label="Link label" type="text" value={journalCtaLabel} onChange={(e: any) => setJournalCtaLabel(e.target.value)} />
            </div>

            <Field
              label="Link address"
              type="text"
              inputMode="url"
              value={journalCtaUrl}
              onChange={(e: any) => setJournalCtaUrl(e.target.value)}
              placeholder="https://"
            />

            <div className="border-t border-rule pt-3 flex flex-col items-start gap-2">
              <Switch label="Feature on the homepage" checked={featureOnHomepage} onChange={setFeatureOnHomepage} onWord="Yes" offWord="No" />
              {featureOnHomepage && (
                <Field
                  ref={priorityRef}
                  dense
                  label="Homepage priority"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  className="w-72 max-w-[calc(100%-2.875rem)] ml-[2.875rem] mb-2"
                  controlClassName="max-w-32"
                  value={featurePriority}
                  onChange={(e: any) => setFeaturePriority(e.target.value)}
                  error={errors.priority}
                  hint="0 is first. Leave it empty for no priority."
                />
              )}
              <Switch label="Hide the hero image on the post" checked={hideHeroMedia} onChange={setHideHeroMedia} onWord="Yes" offWord="No" />
            </div>
          </div>
        )}

        {/* Trailer */}
        {activeTab === 'trailer' && (
          <div role="tabpanel" aria-labelledby={`${formId}-trailer`} className="space-y-4">
            <p className="t-meta text-muted">Official trailers only, with the credit. Leave the address empty for no trailer.</p>

            <Field
              label="Trailer address"
              type="text"
              inputMode="url"
              value={trailerUrl}
              onChange={(e: any) => setTrailerUrl(e.target.value)}
              placeholder="https://"
              hint="A YouTube or Vimeo page."
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field as="select" label="Placement" value={trailerPlacement} onChange={(e: any) => setTrailerPlacement(e.target.value as Placement | '')}>
                <option value="">Not set</option>
                {PLACEMENTS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </Field>
              <Field label="Label" type="text" value={trailerLabel} onChange={(e: any) => setTrailerLabel(e.target.value)} />
            </div>

            <Field
              label="Credit"
              type="text"
              value={sourceCredit}
              onChange={(e: any) => setSourceCredit(e.target.value)}
              hint="The studio or the official channel."
            />

            <Field
              as="textarea"
              label="Note on the trailer"
              rows={2}
              value={editorialNote}
              onChange={(e: any) => setEditorialNote(e.target.value)}
            />
          </div>
        )}

        {/* Provenance */}
        {activeTab === 'provenance' && (
          <div role="tabpanel" aria-labelledby={`${formId}-provenance`} className="space-y-4">
            <p className="t-meta text-muted">
              Fill these only when a model wrote the text. Leave them empty for your own writing. The Hub checks none of them.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Provider" type="text" value={provider} onChange={(e: any) => setProvider(e.target.value)} />
              <Field label="Model" type="text" value={model} onChange={(e: any) => setModel(e.target.value)} controlClassName="font-mono" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Prompt version"
                type="text"
                value={promptVersion}
                onChange={(e: any) => setPromptVersion(e.target.value)}
                controlClassName="font-mono"
              />
              <Field
                label="Config version"
                type="text"
                value={configVersion}
                onChange={(e: any) => setConfigVersion(e.target.value)}
                controlClassName="font-mono"
              />
            </div>

            <BillingRow
              size="sm"
              valueFace="text"
              items={[{ role: 'Written', value: entryToEdit?.provenance?.generatedAtGMT ? `${entryToEdit.provenance.generatedAtGMT} GMT` : null }]}
            />
          </div>
        )}
      </form>
    </Modal>
  );
}
