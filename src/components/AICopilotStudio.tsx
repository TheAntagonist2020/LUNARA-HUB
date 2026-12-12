import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, CornerUpLeft, ListPlus, Loader2, Send, Sparkles } from 'lucide-react';
import { FilmJournalEntry, SocialPost, PlatformType } from '../types';
import { formatClock, useHub, useSampleData } from '../data/hub';
import { hasRating, isSampleId, sitePostTypeLabel } from '../data/sample';
import { PlatformIcon, platformLabel } from './PlatformIcon';
import { Button, Chip, EmptyState, Field, Panel, SampleTag, ScreenTitle, Stamp, StatusLine, Tabs } from './ui';
import { Switch } from './ui/Switch';
import { copyCounter, copyLength, copyText, filmTitleOf } from './planner/parts';
import { DraftBoard } from './copilot/DraftBoard';
import {
  DRAFT_PLATFORMS,
  FactRow,
  POLISH_VERSIONS,
  ProviderNote,
  TONES,
  VARIANT_KEY,
  VARIANT_NAME,
  boardQuietButton,
  isModel,
  providerName,
  scoreText,
} from './copilot/parts';
import type { PolishKey } from './copilot/parts';

// The Copilot: social copy from a journal entry, and a polish for a line
// the owner wrote.
//
//   title card   what the Copilot does, and the provider that writes
//   Draft posts  the brief on the left, the drafts on the letter board
//   Polish       a rough line on the left, three versions on the board
//
// Honest rules of this screen. The provider that answered is named. A
// template answer says it is a template. A failed request shows the error:
// the browser never writes a stand-in result. A score or a link is sent
// only when the owner gave one. A model's reach score is shown as the
// model's estimate, and never for template copy. Nothing is posted from
// here: a draft goes to the Planner queue in this browser, or to Typefully.

interface AICopilotStudioProps {
  journalEntries: FilmJournalEntry[];
  selectedJournalEntry: FilmJournalEntry | null;
  onAddPostToQueue: (post: Omit<SocialPost, 'id'>) => void;
}

type SubTab = 'generator' | 'polisher';
type CopyState = 'copied' | 'failed';

// What the drafts on the board were written for. Kept from the moment of
// the request, so a later change in the form does not relabel them.
interface DraftsFor {
  title: string;
  articleUrl: string;
  sample: boolean;
}

// The label of a journal entry in the list: its kind, its title, and the
// director and score only when the entry has them.
function entryLabel(entry: FilmJournalEntry): string {
  const kind = isSampleId(entry.id) ? 'Sample' : sitePostTypeLabel(entry);
  return [kind, entry.title, entry.director || null, hasRating(entry) ? `${entry.rating}/5` : null].filter(Boolean).join(' · ');
}

const groupLabel = 't-label text-muted mb-1.5';
const copyWord = (state: CopyState | undefined) =>
  state === 'copied' ? 'Copied' : state === 'failed' ? 'Not copied. Select the text and copy it by hand.' : '';

export function AICopilotStudio({ journalEntries, selectedJournalEntry, onAddPostToQueue }: AICopilotStudioProps) {
  // Integration state comes from the shell: one GET /api/health for every screen.
  const { health, healthError, copilotDraft, clearCopilotDraft } = useHub();
  const sample = useSampleData();
  const typefullyConnected: boolean | null = health ? Boolean(health.integrations?.typefullyKey) : null;
  const providerOrder = health?.aiProviderOrder ?? [];

  const [activeSubTab, setActiveSubTab] = useState<SubTab>('generator');

  // ── The brief. A score and a link start empty: none is invented. ───────
  const [entryId, setEntryId] = useState<string>(selectedJournalEntry?.id || '');
  const [filmTitle, setFilmTitle] = useState(selectedJournalEntry?.title || '');
  const [director, setDirector] = useState(selectedJournalEntry?.director || '');
  const [ratingText, setRatingText] = useState(scoreText(selectedJournalEntry?.rating));
  const [journalNotes, setJournalNotes] = useState(selectedJournalEntry?.reviewText || '');
  const [articleUrl, setArticleUrl] = useState(selectedJournalEntry?.articleUrl || '');
  const [tone, setTone] = useState<string>('Cinephile Editorial');
  const [selectedPlatforms, setSelectedPlatforms] = useState<PlatformType[]>(['twitter', 'instagram', 'letterboxd', 'tiktok']);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [scoreError, setScoreError] = useState<string | null>(null);

  // ── The drafts ─────────────────────────────────────────────────────────
  const [isLoading, setIsLoading] = useState(false);
  const [aiResult, setAiResult] = useState<any | null>(null);
  const [aiProvider, setAiProvider] = useState<string | null>(null);
  const [draftsFor, setDraftsFor] = useState<DraftsFor | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activePlatform, setActivePlatform] = useState<PlatformType>('twitter');
  // The owner's edits on the board, by platform.
  const [edits, setEdits] = useState<Record<string, string>>({});
  // Planned time of the queued post, by platform.
  const [addedPostsMap, setAddedPostsMap] = useState<Record<string, string>>({});
  // How a draft went to Typefully, by platform.
  const [typefullySentMap, setTypefullySentMap] = useState<Record<string, 'draft' | 'slot'>>({});
  const [typefullySending, setTypefullySending] = useState<string | null>(null);
  const [typefullyError, setTypefullyError] = useState<string | null>(null);
  const [typefullyAutoSchedule, setTypefullyAutoSchedule] = useState(false);
  const [copied, setCopied] = useState<Record<string, CopyState>>({});

  // ── The polish ─────────────────────────────────────────────────────────
  const [polishDraft, setPolishDraft] = useState('');
  const [polishPlatform, setPolishPlatform] = useState<PlatformType>('twitter');
  const [polishResult, setPolishResult] = useState<{ concise?: string; editorial?: string; provocative?: string } | null>(null);
  const [polishProvider, setPolishProvider] = useState<string | null>(null);
  const [polishError, setPolishError] = useState<string | null>(null);
  const [isPolishing, setIsPolishing] = useState(false);
  const [polishVersion, setPolishVersion] = useState<PolishKey>('concise');
  const [polishEdits, setPolishEdits] = useState<Record<string, string>>({});
  // Set when the Planner handed a post over. The title is empty for a post with no film.
  const [handoff, setHandoff] = useState<{ title: string } | null>(null);

  const resultRef = useRef<HTMLDivElement>(null);

  const loadEntry = (entry: FilmJournalEntry) => {
    setEntryId(entry.id);
    setFilmTitle(entry.title);
    setDirector(entry.director || '');
    setRatingText(scoreText(entry.rating));
    setJournalNotes(entry.reviewText || '');
    // The link of this entry, or none. Never the link of the entry before.
    setArticleUrl(entry.articleUrl || '');
    setTitleError(null);
    setScoreError(null);
  };

  // An entry sent from the Journal or the Desk.
  useEffect(() => {
    if (selectedJournalEntry) loadEntry(selectedJournalEntry);
  }, [selectedJournalEntry]);

  // A post sent from the Planner's polish control. Load it once, then clear it.
  useEffect(() => {
    if (!copilotDraft) return;
    setPolishDraft(copilotDraft.text || '');
    if (copilotDraft.platform) setPolishPlatform(copilotDraft.platform);
    setPolishResult(null);
    setPolishError(null);
    setHandoff({ title: filmTitleOf({ filmTitle: copilotDraft.filmTitle }) });
    setActiveSubTab('polisher');
    clearCopilotDraft();
  }, [copilotDraft]);

  // On a narrow screen the board is under the form. Bring it into view.
  const showBoard = () => {
    if (window.matchMedia?.('(min-width: 1024px)').matches) return;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }), 60);
  };

  const togglePlatform = (p: PlatformType) => {
    if (selectedPlatforms.includes(p)) {
      if (selectedPlatforms.length > 1) {
        setSelectedPlatforms(selectedPlatforms.filter((x) => x !== p));
      }
    } else {
      setSelectedPlatforms([...selectedPlatforms, p]);
    }
  };

  const handleGenerateSocial = async (event?: any) => {
    event?.preventDefault?.();
    if (isLoading) return;

    if (!filmTitle.trim()) {
      setTitleError('Give a film title, or pick an entry from the journal.');
      return;
    }
    // No score typed means no score sent. The server then writes none.
    let rating: number | null = null;
    if (ratingText.trim() !== '') {
      const typed = Number(ratingText);
      if (!Number.isFinite(typed) || typed < 0.5 || typed > 5) {
        setScoreError('Use 0.5 to 5, or leave it empty.');
        return;
      }
      rating = typed;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setAiResult(null);
    setAiProvider(null);
    setTypefullyError(null);
    setDraftsFor({ title: filmTitle.trim(), articleUrl: articleUrl.trim(), sample: Boolean(entryId) && isSampleId(entryId) });
    showBoard();

    try {
      const res = await fetch('/api/ai/generate-social', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filmTitle,
          director,
          rating,
          journalNotes,
          targetPlatforms: selectedPlatforms,
          tone,
          articleUrl: articleUrl.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to generate social copy');
      }
      if (!data.data) throw new Error('The server answered with no copy.');

      // New drafts start clean: no edits, nothing queued, nothing sent.
      setEdits({});
      setAddedPostsMap({});
      setTypefullySentMap({});
      setCopied({});
      setAiResult(data.data);
      setAiProvider(data.provider || null);
    } catch (err: any) {
      // Show the error. The browser does not write a stand-in result.
      console.error('AI social copy error:', err);
      setErrorMsg(err?.message || 'The copy did not come back.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePushToQueue = (platform: PlatformType, content: string) => {
    const plannedFor = new Date(Date.now() + 3600000 * 2).toISOString();
    onAddPostToQueue({
      filmTitle: draftsFor?.title || filmTitle,
      platform,
      content,
      scheduledTime: plannedFor,
      status: 'queued',
      engagementStats: { likes: 0, shares: 0, comments: 0, clicks: 0, reach: 0 },
      hashtags: aiResult?.hashtags || ['#LunaraFilm'],
      // Template copy is not AI copy.
      aiGenerated: isModel(aiProvider),
      articleUrl: draftsFor ? draftsFor.articleUrl : articleUrl,
    });

    setAddedPostsMap({ ...addedPostsMap, [platform]: plannedFor });
  };

  const handlePushToTypefully = async (platform: PlatformType, content: string) => {
    setTypefullyError(null);
    setTypefullySending(platform);
    const toSlot = typefullyAutoSchedule;
    try {
      const res = await fetch('/api/typefully/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, scheduleToNextSlot: toSlot }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Typefully dispatch failed');
      }
      setTypefullySentMap((prev: Record<string, 'draft' | 'slot'>) => ({ ...prev, [platform]: toSlot ? 'slot' : 'draft' }));
    } catch (err: any) {
      setTypefullyError(err?.message || 'Typefully dispatch failed');
    } finally {
      setTypefullySending(null);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    const done = await copyText(text);
    setCopied((prev: Record<string, CopyState>) => ({ ...prev, [key]: done ? 'copied' : 'failed' }));
  };

  const handlePolishDraft = async (event?: any) => {
    event?.preventDefault?.();
    if (!polishDraft.trim() || isPolishing) return;
    setIsPolishing(true);
    setPolishResult(null);
    setPolishProvider(null);
    setPolishError(null);
    showBoard();

    try {
      const res = await fetch('/api/ai/polish-copy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draftText: polishDraft, platform: polishPlatform }),
      });
      const data = await res.json();
      if (!res.ok || data.error || !data.data) {
        throw new Error(data.error || 'The server answered with no copy.');
      }
      setPolishEdits({});
      setCopied({});
      setPolishVersion('concise');
      setPolishResult(data.data);
      setPolishProvider(data.provider || null);
    } catch (err: any) {
      // Show the error. The browser does not write a stand-in result.
      setPolishError(err?.message || 'The polish did not come back.');
    } finally {
      setIsPolishing(false);
    }
  };

  // ── The provider that writes, said plainly ─────────────────────────────
  const firstProvider = providerOrder[0] ?? null;
  const fallback = providerOrder.slice(1).map((p) => (p === 'template' ? 'the templates' : providerName(p)));
  const geminiProblem = health?.integrations?.geminiKeyProblem || null;
  let providerLine: React.ReactNode;
  if (!health) {
    providerLine = healthError ? (
      <StatusLine tone="error" word="No answer" detail="The Hub server does not answer. A draft cannot be written." />
    ) : (
      <StatusLine tone="busy" word="Checking" detail="Asking the Hub server which provider writes." />
    );
  } else if (isModel(firstProvider)) {
    providerLine = (
      <StatusLine
        tone="ok"
        word={providerName(firstProvider)}
        detail={`writes the copy.${fallback.length ? ` If it fails: ${fallback.join(', then ')}.` : ''}`}
      />
    );
  } else {
    providerLine = <StatusLine tone="warn" word="Templates only" detail="No model is connected. The copy comes from fixed templates." />;
  }

  // ── The drafts on the board ────────────────────────────────────────────
  // A platform shows when it is chosen in the brief and the answer has copy for it.
  const available: PlatformType[] = aiResult
    ? DRAFT_PLATFORMS.filter((p) => selectedPlatforms.includes(p) && typeof aiResult[VARIANT_KEY[p]] === 'string' && aiResult[VARIANT_KEY[p]])
    : [];
  const active: PlatformType | null = available.includes(activePlatform) ? activePlatform : (available[0] ?? null);
  const activeText: string = active ? (edits[active] ?? aiResult[VARIANT_KEY[active]]) : '';
  const activeLength = active ? copyLength(active, activeText) : null;
  const tags: string[] = Array.isArray(aiResult?.hashtags) ? aiResult.hashtags : [];
  // A model's own guess. The templates send null, and null shows nothing.
  const estimate: number | null =
    aiResult && isModel(aiProvider) && typeof aiResult.engagementScore === 'number' && Number.isFinite(aiResult.engagementScore)
      ? aiResult.engagementScore
      : null;
  const advice: string | null =
    aiResult && isModel(aiProvider) && typeof aiResult.engagementAdvice === 'string' && aiResult.engagementAdvice.trim() ? aiResult.engagementAdvice.trim() : null;
  const addedAt = active ? addedPostsMap[active] : undefined;
  const sentAs = active ? typefullySentMap[active] : undefined;
  const typefullyOff = typefullyConnected === false;

  // ── The versions on the board ──────────────────────────────────────────
  const versions = POLISH_VERSIONS.filter((v) => typeof polishResult?.[v.id] === 'string' && polishResult[v.id]);
  const version: PolishKey | null = versions.some((v) => v.id === polishVersion) ? polishVersion : (versions[0]?.id ?? null);
  const versionText: string = version ? (polishEdits[version] ?? polishResult?.[version] ?? '') : '';
  // The four platforms of the list, and the platform of a Planner post when it is another one.
  const polishPlatforms: PlatformType[] = DRAFT_PLATFORMS.includes(polishPlatform) ? DRAFT_PLATFORMS : [...DRAFT_PLATFORMS, polishPlatform];

  const realEntries = journalEntries.filter((j) => !isSampleId(j.id)).length;

  return (
    <div className="animate-rise">
      <ScreenTitle
        rule={false}
        label="Copilot · social copy"
        title="The Copilot"
        em="drafts only"
        meta={
          <div className="space-y-1">
            {providerLine}
            {geminiProblem && <StatusLine tone="warn" word="Gemini key" detail={geminiProblem} />}
          </div>
        }
        lede="Social copy for a journal entry, or a polish for your line. Nothing is posted from here."
      />

      <Tabs
        className="mt-5"
        ariaLabel="Copilot views"
        idBase="copilot-view"
        value={activeSubTab}
        onChange={(id: SubTab) => setActiveSubTab(id)}
        items={[
          { id: 'generator', label: 'Draft posts' },
          { id: 'polisher', label: 'Polish a line' },
        ]}
      />

      {activeSubTab === 'generator' && (
        <div role="tabpanel" aria-labelledby="copilot-view-generator" className="mt-5 grid gap-x-8 gap-y-section lg:grid-cols-12">
          {/* The brief */}
          <Panel rule="none" className="lg:col-span-5" label="The brief" title="What to write about">
            <form noValidate onSubmit={handleGenerateSocial} className="space-y-3.5">
              <Field
                as="select"
                dense
                label="From the journal"
                value={entryId}
                onChange={(e: any) => {
                  const found = journalEntries.find((j) => j.id === e.target.value);
                  if (found) loadEntry(found);
                  else setEntryId('');
                }}
                hint={
                  sample.journal
                    ? 'Sample entries are bundled examples, not posts from your site.'
                    : realEntries === 0
                      ? 'No entries yet. Type the details below.'
                      : undefined
                }
              >
                <option value="">Type the details yourself</option>
                {journalEntries.map((j) => (
                  <option key={j.id} value={j.id}>
                    {entryLabel(j)}
                  </option>
                ))}
              </Field>

              <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] sm:grid-cols-2 gap-x-3 gap-y-3.5">
                <Field
                  dense
                  required
                  className="col-span-2 sm:col-span-1"
                  label="Film title"
                  value={filmTitle}
                  onChange={(e: any) => {
                    setFilmTitle(e.target.value);
                    if (titleError) setTitleError(null);
                  }}
                  error={titleError}
                  autoComplete="off"
                />
                <Field dense className="col-span-2 sm:col-span-1" label="Director" value={director} onChange={(e: any) => setDirector(e.target.value)} autoComplete="off" />
                <Field
                  dense
                  label="Score, out of 5"
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min="0.5"
                  max="5"
                  placeholder="No score"
                  value={ratingText}
                  onChange={(e: any) => {
                    setRatingText(e.target.value);
                    if (scoreError) setScoreError(null);
                  }}
                  error={scoreError}
                />
                <Field
                  dense
                  label="Link to the piece"
                  inputMode="url"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="No link"
                  value={articleUrl}
                  onChange={(e: any) => setArticleUrl(e.target.value)}
                />
              </div>

              <Field
                as="textarea"
                label="Notes"
                rows={3}
                placeholder="What you thought of it. The copy is built from this."
                value={journalNotes}
                onChange={(e: any) => setJournalNotes(e.target.value)}
              />

              <div>
                <p id="copilot-tone" className={groupLabel}>
                  Tone
                </p>
                <div role="radiogroup" aria-labelledby="copilot-tone" className="flex flex-wrap gap-2">
                  {TONES.map((t) => (
                    <Chip key={t.value} size="sm" role="radio" aria-pressed={undefined} aria-checked={tone === t.value} selected={tone === t.value} onClick={() => setTone(t.value)}>
                      {t.label}
                    </Chip>
                  ))}
                </div>
              </div>

              <div>
                <p id="copilot-platforms" className={groupLabel}>
                  Platforms
                </p>
                <div role="group" aria-labelledby="copilot-platforms" className="flex flex-wrap gap-2">
                  {DRAFT_PLATFORMS.map((p) => {
                    const on = selectedPlatforms.includes(p);
                    return (
                      <Chip
                        key={p}
                        size="sm"
                        selected={on}
                        icon={<PlatformIcon platform={p} className="w-3.5 h-3.5" mono={on} />}
                        title={on && selectedPlatforms.length === 1 ? 'One platform must stay on.' : undefined}
                        onClick={() => togglePlatform(p)}
                      >
                        {platformLabel(p)}
                      </Chip>
                    );
                  })}
                </div>
              </div>

              <Button
                variant="gold"
                type="submit"
                className="w-full sm:w-auto"
                loading={isLoading}
                loadingLabel="Drafting"
                icon={<Sparkles aria-hidden className="w-4 h-4" />}
              >
                Draft the posts
              </Button>
            </form>
          </Panel>

          {/* The drafts */}
          <div ref={resultRef} className="min-w-0 lg:col-span-7 lg:border-l lg:border-rule lg:pl-8 scroll-mt-[calc(var(--hub-chrome)+1rem)]">
            <Panel
              rule="none"
              label="The drafts"
              title={aiResult && draftsFor ? draftsFor.title : 'On the board'}
              actions={aiResult && draftsFor?.sample ? <SampleTag /> : undefined}
            >
              {!aiResult && !isLoading && !errorMsg && (
                <EmptyState label="No drafts yet" title="The board is clear.">
                  <p>Pick a journal entry or type a title, then draft the posts. One draft comes back for each platform you chose.</p>
                  <p>You can edit a draft on the board before it goes to the Planner queue or to Typefully.</p>
                </EmptyState>
              )}

              {isLoading && (
                <StatusLine
                  tone="busy"
                  word="Drafting"
                  detail={`${selectedPlatforms.length} ${selectedPlatforms.length === 1 ? 'draft' : 'drafts'} for ${draftsFor?.title || 'the film'}.`}
                  live
                />
              )}

              {errorMsg && !isLoading && (
                <EmptyState
                  tone="error"
                  label="Not drafted"
                  title="The copy did not come back."
                  action={
                    <Button size="sm" onClick={() => handleGenerateSocial()}>
                      Try again
                    </Button>
                  }
                >
                  <p>{errorMsg}</p>
                  <p>Nothing was written. The brief is still in the form.</p>
                </EmptyState>
              )}

              {aiResult && !active && (
                <EmptyState compact tone="warn" label="No draft to show" title="No copy for the chosen platforms.">
                  <p>The answer has no copy for the platforms that are on in the brief. Turn a platform on, or draft again.</p>
                </EmptyState>
              )}

              {aiResult && active && activeLength && (
                <div className="space-y-4 animate-fade-in">
                  <ProviderNote provider={aiProvider} kind="drafts" />

                  <DraftBoard
                    idBase="copilot-draft"
                    tabsLabel="Drafts by platform"
                    tabs={available.map((p) => ({ id: p, label: platformLabel(p), icon: <PlatformIcon platform={p} className="w-3.5 h-3.5" /> }))}
                    active={active}
                    onActive={(id: string) => setActivePlatform(id as PlatformType)}
                    label={VARIANT_NAME[active]}
                    meta={copyCounter(active, activeText)}
                    text={activeText}
                    onText={(next: string) => setEdits((prev: Record<string, string>) => ({ ...prev, [active]: next }))}
                    textLabel={`${VARIANT_NAME[active]} for ${draftsFor?.title || 'the film'}`}
                    footer={
                      <>
                        <Button
                          variant="navy"
                          size="sm"
                          disabled={Boolean(addedAt) || !activeText.trim()}
                          icon={addedAt ? <Check aria-hidden className="w-4 h-4" /> : <ListPlus aria-hidden className="w-4 h-4" />}
                          onClick={() => handlePushToQueue(active, activeText)}
                        >
                          {addedAt ? 'In the queue' : 'Add to the queue'}
                        </Button>
                        <button
                          type="button"
                          className={boardQuietButton}
                          disabled={Boolean(sentAs) || typefullyOff || typefullySending !== null || !activeText.trim()}
                          aria-busy={typefullySending === active || undefined}
                          title={typefullyOff ? 'The Typefully key is not set. See the Typefully line below.' : 'Send this draft to Typefully'}
                          onClick={() => handlePushToTypefully(active, activeText)}
                        >
                          {typefullySending === active ? (
                            <Loader2 aria-hidden className="w-4 h-4 animate-spin" />
                          ) : sentAs ? (
                            <Check aria-hidden className="w-4 h-4" />
                          ) : (
                            <Send aria-hidden className="w-4 h-4" />
                          )}
                          {typefullySending === active ? 'Sending' : sentAs ? 'Sent to Typefully' : 'Send to Typefully'}
                        </button>
                        <button type="button" className={boardQuietButton} onClick={() => handleCopy(`draft-${active}`, activeText)}>
                          <Copy aria-hidden className="w-4 h-4" /> Copy
                        </button>
                        <span role="status" className="t-label text-ground/75">
                          {copyWord(copied[`draft-${active}`])}
                        </span>
                      </>
                    }
                  />

                  {activeLength.over > 0 && activeLength.limit !== null && (
                    <StatusLine
                      tone="warn"
                      word="Too long"
                      detail={`${platformLabel(active)} takes ${activeLength.limit.toLocaleString()} characters. This draft counts as ${activeLength.count.toLocaleString()}: ${activeLength.over.toLocaleString()} over.`}
                    />
                  )}

                  <dl className="border-t border-rule">
                    <FactRow role="Planner queue">
                      {addedAt ? (
                        <StatusLine
                          tone="ok"
                          word="Added"
                          detail={`In the Planner, planned for ${formatClock(new Date(addedAt))}. Change the time there. Nothing is posted.`}
                          live
                        />
                      ) : (
                        <p className="t-meta text-muted">
                          A queued draft goes to the Planner in this browser, planned for two hours from now. Nothing is posted.
                        </p>
                      )}
                    </FactRow>

                    <FactRow role="Typefully">
                      {typefullyConnected === null && <StatusLine tone="idle" word="Not known" detail="The Hub server has not said if the key is set." />}
                      {typefullyOff && (
                        <>
                          <StatusLine tone="idle" word="Off" detail="Sends from here are off." />
                          <p className="t-meta text-muted mt-1 max-w-[64ch]">
                            Open typefully.com, Settings, API, and create an API key. It must be a v2 key: keys made before v2 no longer work. Add{' '}
                            <code className="t-code text-ink">TYPEFULLY_API_KEY</code> to the <code className="t-code text-ink">.env</code> file in the
                            Hub folder and start the Hub again.
                          </p>
                        </>
                      )}
                      {typefullyConnected === true && (
                        <div className="space-y-1.5">
                          {sentAs ? (
                            <StatusLine
                              tone="ok"
                              word="Sent"
                              detail={sentAs === 'slot' ? 'In the next free slot of your Typefully queue.' : 'In your Typefully drafts.'}
                              live
                            />
                          ) : (
                            <StatusLine
                              tone="ok"
                              word="Key set"
                              detail={
                                typefullyAutoSchedule
                                  ? 'A send goes into the next free slot of your Typefully queue. Typefully posts it at that time.'
                                  : 'A send puts the draft in your Typefully drafts. It is not posted.'
                              }
                            />
                          )}
                          <Switch
                            label="Schedule into the next free slot"
                            checked={typefullyAutoSchedule}
                            onChange={setTypefullyAutoSchedule}
                            title="On: Typefully schedules a send into the next free slot of your queue. Off: a send stays a draft."
                          />
                        </div>
                      )}
                      {typefullyError && <StatusLine className="mt-1.5" tone="error" word="Not sent" detail={typefullyError} live />}
                    </FactRow>

                    {tags.length > 0 && (
                      <FactRow role="Tags">
                        <p className="t-body text-ink break-words">{tags.join(' ')}</p>
                        <p className="t-meta text-muted mt-0.5">
                          {isModel(aiProvider) ? `${providerName(aiProvider)} suggested them.` : 'From the template.'} They go with a draft into the
                          Planner queue.
                        </p>
                      </FactRow>
                    )}

                    {(estimate !== null || advice) && (
                      <FactRow role="Model estimate">
                        <div className="flex items-start gap-3">
                          <Stamp value={estimate} size="card" variant="outline" srLabel={`Model estimate: ${estimate} out of 100`} />
                          <div className="min-w-0">
                            <p className="t-meta text-muted">
                              {estimate !== null && `${providerName(aiProvider)} guessed this reach score, out of 100. `}
                              Nothing measured it. It is an estimate, not a result.
                            </p>
                            {advice && <p className="t-body text-ink mt-1">Its advice, also a guess: “{advice}”</p>}
                          </div>
                        </div>
                      </FactRow>
                    )}
                  </dl>
                </div>
              )}
            </Panel>
          </div>
        </div>
      )}

      {activeSubTab === 'polisher' && (
        <div role="tabpanel" aria-labelledby="copilot-view-polisher" className="mt-5 grid gap-x-8 gap-y-section lg:grid-cols-12">
          {/* The rough line */}
          <Panel rule="none" className="lg:col-span-5" label="Your line" title="What to polish">
            <form noValidate onSubmit={handlePolishDraft} className="space-y-4">
              {handoff && (
                <div>
                  <p className="t-label text-gold">From the Planner</p>
                  <p className="t-meta text-muted mt-1">
                    {handoff.title ? `The post for ${handoff.title}.` : 'A post with no film named.'} A polish does not change the post. Copy a
                    version, then paste it into the post in the Planner.
                  </p>
                </div>
              )}

              <Field
                as="textarea"
                label="Rough draft"
                rows={6}
                placeholder="Paste a rough line or a piece of a review."
                value={polishDraft}
                onChange={(e: any) => setPolishDraft(e.target.value)}
                counter={polishDraft ? copyCounter(polishPlatform, polishDraft) : undefined}
                hint="Three versions come back: short, editorial and hot take."
              />

              <div>
                <p id="copilot-polish-platform" className={groupLabel}>
                  Written for
                </p>
                <div role="radiogroup" aria-labelledby="copilot-polish-platform" className="flex flex-wrap gap-2">
                  {polishPlatforms.map((p) => {
                    const on = polishPlatform === p;
                    return (
                      <Chip
                        key={p}
                        size="sm"
                        role="radio"
                        aria-pressed={undefined}
                        aria-checked={on}
                        selected={on}
                        icon={<PlatformIcon platform={p} className="w-3.5 h-3.5" mono={on} />}
                        onClick={() => setPolishPlatform(p)}
                      >
                        {platformLabel(p)}
                      </Chip>
                    );
                  })}
                </div>
              </div>

              <Button
                variant="gold"
                type="submit"
                className="w-full sm:w-auto"
                disabled={!polishDraft.trim()}
                loading={isPolishing}
                loadingLabel="Polishing"
                icon={<Sparkles aria-hidden className="w-4 h-4" />}
              >
                Polish the line
              </Button>
            </form>
          </Panel>

          {/* The three versions */}
          <div ref={resultRef} className="min-w-0 lg:col-span-7 lg:border-l lg:border-rule lg:pl-8 scroll-mt-[calc(var(--hub-chrome)+1rem)]">
            <Panel rule="none" label="Three versions" title="On the board">
              {!polishResult && !isPolishing && !polishError && (
                <EmptyState label="No versions yet" title="Nothing polished yet.">
                  <p>Paste a rough line and choose the platform it is for. Three versions come back on the board.</p>
                  <p>You can edit a version there, copy it, or use it as the next rough draft.</p>
                </EmptyState>
              )}

              {isPolishing && <StatusLine tone="busy" word="Polishing" detail={`Three versions for ${platformLabel(polishPlatform)}.`} live />}

              {polishError && !isPolishing && (
                <EmptyState
                  tone="error"
                  label="Not polished"
                  title="The versions did not come back."
                  action={
                    <Button size="sm" onClick={() => handlePolishDraft()}>
                      Try again
                    </Button>
                  }
                >
                  <p>{polishError}</p>
                  <p>Nothing was written. Your draft is still in the form.</p>
                </EmptyState>
              )}

              {polishResult && !version && (
                <EmptyState compact tone="warn" label="No version to show" title="The answer had no copy.">
                  <p>Polish the line again.</p>
                </EmptyState>
              )}

              {polishResult && version && (
                <div className="space-y-4 animate-fade-in">
                  <ProviderNote provider={polishProvider} kind="polish" />

                  <DraftBoard
                    idBase="copilot-polish"
                    tabsLabel="Polished versions"
                    tabs={versions.map((v) => ({ id: v.id, label: v.label }))}
                    active={version}
                    onActive={(id: string) => setPolishVersion(id as PolishKey)}
                    label={`${POLISH_VERSIONS.find((v) => v.id === version)?.label} version`}
                    meta={copyCounter(polishPlatform, versionText)}
                    text={versionText}
                    onText={(next: string) => setPolishEdits((prev: Record<string, string>) => ({ ...prev, [version]: next }))}
                    textLabel={`${POLISH_VERSIONS.find((v) => v.id === version)?.label} version of your draft`}
                    footer={
                      <>
                        <Button
                          variant="navy"
                          size="sm"
                          icon={<Copy aria-hidden className="w-4 h-4" />}
                          onClick={() => handleCopy(`polish-${version}`, versionText)}
                        >
                          Copy the text
                        </Button>
                        <button
                          type="button"
                          className={boardQuietButton}
                          title="Put this version in the rough draft field, to polish it again"
                          onClick={() => setPolishDraft(versionText)}
                        >
                          <CornerUpLeft aria-hidden className="w-4 h-4" /> Use as the draft
                        </button>
                        <span role="status" className="t-label text-ground/75">
                          {copyWord(copied[`polish-${version}`])}
                        </span>
                      </>
                    }
                  />
                </div>
              )}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
