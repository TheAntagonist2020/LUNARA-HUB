import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, ArrowUp, ChevronDown, RefreshCw, Star, X } from 'lucide-react';
import { HotTake, NewsCategory, NewsStory, Spice, WireSourceStatus, WorkshopThread } from '../types';
import { useHubHealth } from '../data/hub';
import { Button, EmptyState, ScreenTitle, StatusLine } from './ui';
import { EMPTY_THREAD } from './newsreel/TakeWorkshop';
import { StoryCard, StoryCardHandle } from './newsreel/StoryCard';
import { StoryDetail } from './newsreel/StoryDetail';
import { DispatchIntegrations } from './newsreel/DispatchPanel';
import { DeckControls } from './newsreel/DeckControls';
import { FilterBar } from './newsreel/FilterBar';
import { Shortlist } from './newsreel/Shortlist';
import { SourcesSheet } from './newsreel/SourcesSheet';
import { CATEGORY_META, CATEGORY_ORDER, loadJson, saveJson, showtime } from './newsreel/wire';

const SEEN_KEY = 'lunara_newsreel_seen';
const SAVED_KEY = 'lunara_newsreel_saved';
const WORKSHOP_KEY = 'lunara_newsreel_workshop_v1';
// v2: takes written from voice/newsreel-voice.md; drops takes saved by the old prompt.
const TAKES_KEY = 'lunara_newsreel_takes_v2';
const PREFS_KEY = 'lunara_newsreel_prefs';

interface Prefs {
  category: 'all' | NewsCategory;
  spice: Spice;
  hintDismissed: boolean;
}

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMatches(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [query]);
  return matches;
}

// A small notice that sits on the top edge of the deck: new stories, or
// the first-use hint. It never covers the credit line of the card.
const deckNotice =
  'pointer-events-auto flex items-center max-w-full whitespace-nowrap bg-ground border font-label uppercase tracking-label leading-none shadow-lift';

export function Newsreel() {
  const [stories, setStories] = useState<NewsStory[] | null>(null);
  const [sources, setSources] = useState<WireSourceStatus[]>([]);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [tmdbOn, setTmdbOn] = useState<boolean | null>(null);
  const [pending, setPending] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [freshReel, setFreshReel] = useState<{ stories: NewsStory[]; sources: WireSourceStatus[]; fetchedAt: string } | null>(null);

  const [prefs, setPrefs] = useState<Prefs>(() => ({
    category: 'all',
    spice: 'hot',
    hintDismissed: false,
    ...loadJson<Partial<Prefs>>(PREFS_KEY, {}),
  }));
  useEffect(() => saveJson(PREFS_KEY, prefs), [prefs]);
  const { category, spice } = prefs;

  const [seen, setSeen] = useState<string[]>(() => loadJson(SEEN_KEY, [] as string[]));
  const [saved, setSaved] = useState<NewsStory[]>(() => loadJson(SAVED_KEY, [] as NewsStory[]));
  const [takes, setTakes] = useState<Record<string, HotTake>>(() => loadJson(TAKES_KEY, {} as Record<string, HotTake>));
  useEffect(() => saveJson(SEEN_KEY, seen.slice(-600)), [seen]);
  useEffect(() => saveJson(SAVED_KEY, saved.slice(0, 100)), [saved]);
  useEffect(() => saveJson(TAKES_KEY, Object.fromEntries(Object.entries(takes).slice(-120))), [takes]);
  const [workshops, setWorkshops] = useState<Record<string, WorkshopThread>>(() =>
    loadJson(WORKSHOP_KEY, {} as Record<string, WorkshopThread>)
  );
  useEffect(() => saveJson(WORKSHOP_KEY, Object.fromEntries(Object.entries(workshops).slice(-60))), [workshops]);

  const [history, setHistory] = useState<Array<{ id: string; dir: 1 | -1 }>>([]);
  const [enterFrom, setEnterFrom] = useState<{ id: string; dir: 1 | -1 } | null>(null);
  const [takeLoading, setTakeLoading] = useState<Record<string, boolean>>({});
  const [takeError, setTakeError] = useState<Record<string, string | null>>({});

  const [view, setView] = useState<'deck' | 'shortlist'>('deck');
  const [sheetStory, setSheetStory] = useState<NewsStory | null>(null);
  const [pinned, setPinned] = useState<NewsStory | null>(null);
  const [showSources, setShowSources] = useState(false);
  // Integration state comes from the shell, which keeps GET /api/health fresh.
  const { health } = useHubHealth();
  const integrations = useMemo<DispatchIntegrations | null>(
    () =>
      health
        ? { typefully: Boolean(health.integrations?.typefullyKey), buffer: Boolean(health.integrations?.bufferKey) }
        : null,
    [health]
  );
  const isDesktop = useMediaQuery('(min-width: 1024px)'); // side pane, not a sheet
  const isWide = useMediaQuery('(min-width: 768px)'); // room for counts in the title card
  const isXl = useMediaQuery('(min-width: 1280px)'); // one-row masthead: the large title fits
  const reduceMotion = useReducedMotion();
  const topRef = useRef<StoryCardHandle>(null);
  const sheetDrag = useDragControls();
  const marquee = showtime();

  // ── Data ──────────────────────────────────────────────────────────────────
  const load = useCallback(async (refresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/news/feed${refresh ? '?refresh=1' : ''}`);
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
      setStories(data.stories);
      setSources(data.sources);
      setFetchedAt(data.fetchedAt);
      setTmdbOn(Boolean(data.enrichment?.tmdb));
      setPending(data.enrichment?.pending || 0);
      setFreshReel(null);
    } catch (err: any) {
      setError(err.message || 'The wire is down.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Art and trailers keep arriving for a few seconds after first load — fold
  // them into the cards already dealt, without reshuffling the deck.
  useEffect(() => {
    if (!fetchedAt || !pending) return;
    let cancelled = false;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (cancelled || tries++ >= 8) return;
      try {
        const data = await (await fetch('/api/news/feed?wait=0')).json();
        if (cancelled || !Array.isArray(data.stories)) return;
        const byId = new Map<string, NewsStory>(data.stories.map((s: NewsStory) => [s.id, s]));
        setStories((prev) =>
          prev
            ? prev.map((s) => {
                const f = byId.get(s.id);
                return f ? { ...s, image: f.image, film: f.film, trailer: f.trailer, coverage: f.coverage } : s;
              })
            : prev
        );
        setPending(data.enrichment?.pending || 0);
        if (data.enrichment?.pending) timer = setTimeout(tick, 5000);
      } catch {
        // keep the cards we have
      }
    };
    timer = setTimeout(tick, 5000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchedAt]);

  // Every 10 minutes, peek at the wire; new stories wait behind a pill
  // instead of sliding under your thumb.
  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const data = await (await fetch('/api/news/feed?wait=0')).json();
        if (!Array.isArray(data.stories) || data.fetchedAt === fetchedAt) return;
        setFreshReel({ stories: data.stories, sources: data.sources, fetchedAt: data.fetchedAt });
      } catch {
        // offline for a moment — try again next interval
      }
    }, 10 * 60 * 1000);
    return () => clearInterval(id);
  }, [fetchedAt]);

  const seenSet = useMemo(() => new Set(seen), [seen]);
  const savedIds = useMemo(() => new Set(saved.map((s) => s.id)), [saved]);
  const deck = useMemo(
    () => (stories || []).filter((s) => (category === 'all' || s.category === category) && !seenSet.has(s.id)),
    [stories, category, seenSet]
  );
  const top = deck[0] || null;
  const visible = deck.slice(0, 3);
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: 0 };
    for (const s of stories || []) {
      if (seenSet.has(s.id)) continue;
      c.all++;
      c[s.category] = (c[s.category] || 0) + 1;
    }
    return c;
  }, [stories, seenSet]);
  const freshCount = useMemo(() => {
    if (!freshReel || !stories) return 0;
    const known = new Set(stories.map((s) => s.id));
    return freshReel.stories.filter((s) => !known.has(s.id)).length;
  }, [freshReel, stories]);
  const liveSources = sources.filter((s) => s.ok).length;

  // ── Actions ───────────────────────────────────────────────────────────────
  const setCategory = (c: 'all' | NewsCategory) => setPrefs((p) => ({ ...p, category: c }));
  const setSpice = (s: Spice) => setPrefs((p) => ({ ...p, spice: s }));

  const decide = useCallback((story: NewsStory, dir: 1 | -1) => {
    setSeen((prev) => [...prev.filter((id) => id !== story.id), story.id]);
    setHistory((prev) => [...prev.slice(-49), { id: story.id, dir }]);
    if (dir === 1) setSaved((prev) => (prev.some((s) => s.id === story.id) ? prev : [story, ...prev]));
    setEnterFrom(null);
    setPinned(null);
    setPrefs((p) => (p.hintDismissed ? p : { ...p, hintDismissed: true }));
  }, []);

  const undo = useCallback(() => {
    const last = history[history.length - 1];
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    setSeen((prev) => prev.filter((id) => id !== last.id));
    if (last.dir === 1) setSaved((prev) => prev.filter((s) => s.id !== last.id));
    const story = stories?.find((s) => s.id === last.id);
    if (story && category !== 'all' && story.category !== category) setCategory('all');
    setEnterFrom(last);
    setTimeout(() => setEnterFrom((cur) => (cur === last ? null : cur)), 800);
    setView('deck');
  }, [history, stories, category]);

  const getTake = useCallback(
    async (story: NewsStory, regenerate = false) => {
      setTakeLoading((p) => ({ ...p, [story.id]: true }));
      setTakeError((p) => ({ ...p, [story.id]: null }));
      try {
        const res = await fetch('/api/news/take', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: story.id,
            spice,
            regenerate,
            story: { title: story.title, source: story.source, summary: story.summary, category: story.category, film: story.film },
          }),
        });
        const data = await res.json();
        if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
        setTakes((p) => ({ ...p, [story.id]: { ...data.data, provider: data.provider, spice } }));
      } catch (err: any) {
        setTakeError((p) => ({ ...p, [story.id]: err.message || 'No take this time.' }));
      } finally {
        setTakeLoading((p) => ({ ...p, [story.id]: false }));
      }
    },
    [spice]
  );

  // Opening a story is intent — the take starts writing right away.
  const openStory = useCallback(
    (story: NewsStory, pin = false) => {
      if (isDesktop) {
        if (pin) setPinned(story);
      } else {
        setSheetStory(story);
      }
      if (!takes[story.id] && !takeLoading[story.id]) getTake(story);
    },
    [isDesktop, takes, takeLoading, getTake]
  );

  const toggleSave = (story: NewsStory) =>
    setSaved((prev) => (prev.some((s) => s.id === story.id) ? prev.filter((s) => s.id !== story.id) : [story, ...prev]));

  const rewind = () => {
    const ids = new Set((stories || []).filter((s) => category === 'all' || s.category === category).map((s) => s.id));
    setSeen((prev) => prev.filter((id) => !ids.has(id)));
    setHistory([]);
  };

  const applyFreshReel = () => {
    if (!freshReel) return;
    setStories(freshReel.stories);
    setSources(freshReel.sources);
    setFetchedAt(freshReel.fetchedAt);
    setFreshReel(null);
  };

  // Keyboard: ← cut · → print · ↑/Enter open · Z/Backspace undo · T take
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (t?.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (sheetStory) {
        if (e.key === 'Escape') setSheetStory(null);
        return;
      }
      if (showSources) return; // the sources dialog owns the keys
      if (view !== 'deck') return;
      const key = e.key.toLowerCase();
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        topRef.current?.fling(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        topRef.current?.fling(1);
      } else if ((e.key === 'ArrowUp' || e.key === 'Enter') && top) {
        e.preventDefault();
        openStory(top);
      } else if (e.key === 'Backspace' || key === 'z') {
        e.preventDefault();
        undo();
      } else if (key === 't' && top) {
        getTake(top, Boolean(takes[top.id] && takes[top.id].spice === spice));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheetStory, showSources, view, top, openStory, undo, getTake, takes, spice]);

  // Lock the page behind the mobile sheet.
  useEffect(() => {
    if (!sheetStory) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [sheetStory]);

  const panelStory = pinned || (view === 'deck' ? top : saved[0] || null);

  const detailFor = (story: NewsStory) => (
    <StoryDetail
      story={story}
      take={takes[story.id] || null}
      takeLoading={Boolean(takeLoading[story.id])}
      takeError={takeError[story.id] || null}
      spice={spice}
      onSpice={setSpice}
      onGetTake={(regenerate) => getTake(story, regenerate)}
      saved={savedIds.has(story.id)}
      onToggleSave={() => toggleSave(story)}
      integrations={integrations}
      thread={workshops[story.id] || EMPTY_THREAD}
      onThread={(update) => setWorkshops((p) => ({ ...p, [story.id]: update(p[story.id] || EMPTY_THREAD) }))}
      onTake={(next) => setTakes((p) => ({ ...p, [story.id]: next }))}
    />
  );

  const chips: Array<'all' | NewsCategory> = ['all', ...CATEGORY_ORDER.filter((c) => counts[c] || c === category)];
  const showHint = !prefs.hintDismissed && Boolean(top);

  const checkedAt = fetchedAt ? new Date(fetchedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : null;
  const inShortlist = view === 'shortlist';
  const toggleView = () => setView((v) => (v === 'deck' ? 'shortlist' : 'deck'));
  const shortlistLabel = inShortlist ? 'Back to the reel' : `Shortlist, ${saved.length} saved`;
  // The state of the wire in words, for the phone title card.
  const wireLine = stories
    ? `${counts.all} on the wire${sources.length > 0 ? ` · ${liveSources}/${sources.length} sources` : ''}`
    : error
      ? 'Wire down'
      : 'Tuning in';

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="newsreel-stage flex flex-col gap-3 md:gap-4 min-w-0 [--reel-pad:2rem] md:[--reel-pad:5rem] [--reel-min:31rem] md:[--reel-min:38rem] md:[--reel-max:62rem]">
      {/* The title card */}
      <ScreenTitle
        className="shrink-0"
        size={isXl ? 'lg' : 'md'}
        label={
          isWide ? (
            <>Newsreel · {marquee.kicker}</>
          ) : (
            <>
              Newsreel <span aria-hidden>· </span>
              <button
                type="button"
                onClick={() => setShowSources(true)}
                aria-expanded={showSources}
                aria-haspopup="dialog"
                className="relative inline-flex items-center gap-1 uppercase text-muted after:absolute after:-inset-x-2 after:-inset-y-4"
              >
                {wireLine}
                <ChevronDown aria-hidden className="w-3.5 h-3.5 text-gold" />
              </button>
            </>
          )
        }
        title={marquee.title}
        counts={
          isWide && stories
            ? [
                { value: counts.all, label: 'on the wire' },
                { value: sources.length > 0 ? `${liveSources}/${sources.length}` : null, label: 'sources answered' },
              ]
            : undefined
        }
        actions={
          isWide ? (
            <>
              <Button
                size="sm"
                variant={inShortlist ? 'gold' : 'outline'}
                onClick={toggleView}
                aria-pressed={inShortlist}
                aria-label={shortlistLabel}
                icon={inShortlist ? <ArrowLeft aria-hidden className="w-4 h-4" /> : <Star aria-hidden className="w-4 h-4" />}
              >
                {inShortlist ? 'Back to the reel' : 'Shortlist'}
                {!inShortlist && saved.length > 0 && <span className="tabular-nums">{saved.length}</span>}
              </Button>
              <Button
                size="sm"
                variant="plain"
                onClick={() => load(true)}
                loading={loading}
                loadingLabel="Checking"
                title={checkedAt ? `Last check ${checkedAt}` : 'Check the wire'}
                icon={<RefreshCw aria-hidden className="w-4 h-4" />}
              >
                Check the wire
              </Button>
              <Button size="sm" variant="plain" onClick={() => setShowSources(true)} aria-expanded={showSources} aria-haspopup="dialog">
                Sources
              </Button>
            </>
          ) : (
            <>
              <Button
                size="sm"
                variant={inShortlist ? 'gold' : 'outline'}
                iconOnly={!inShortlist && saved.length === 0}
                onClick={toggleView}
                aria-pressed={inShortlist}
                aria-label={shortlistLabel}
                icon={inShortlist ? <ArrowLeft aria-hidden className="w-4 h-4" /> : <Star aria-hidden className="w-4 h-4" />}
              >
                {inShortlist ? 'Reel' : saved.length > 0 ? <span className="tabular-nums">{saved.length}</span> : null}
              </Button>
              <Button
                size="sm"
                variant="plain"
                iconOnly
                onClick={() => load(true)}
                loading={loading}
                aria-label="Check the wire for new stories"
                title="Check the wire"
                icon={<RefreshCw aria-hidden className="w-4 h-4" />}
              />
            </>
          )
        }
      />

      {/* Filters: square chips that wrap (one line and a "+N" control on a phone) */}
      {!inShortlist && <FilterBar chips={chips} category={category} counts={stories ? counts : null} onPick={setCategory} />}

      <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(21rem,27.5rem)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
        <section
          aria-label={inShortlist ? 'Shortlist' : 'The deck'}
          className="flex-1 min-h-0 min-w-0 flex flex-col gap-3 lg:pr-8 xl:pr-10 [container-type:inline-size]"
        >
          {!inShortlist ? (
            <>
              {/* The deck. A card is never taller than 3:2 upright, so a tall
                  screen does not stretch it. The controls stay under the card. */}
              <div className="relative flex-1 min-h-0 max-h-[150cqw]">
                {(freshCount > 0 || showHint) && (
                  <div className="absolute top-2 inset-x-2 z-30 flex flex-col items-center gap-2 pointer-events-none">
                    {freshCount > 0 && (
                      <button type="button" onClick={applyFreshReel} className={`${deckNotice} gap-2 min-h-11 px-3.5 border-gold text-gold text-sm hover:text-gold-light`}>
                        <ArrowUp aria-hidden className="w-4 h-4" /> {freshCount} fresh off the wire
                      </button>
                    )}
                    {showHint && (
                      <div className={`${deckNotice} gap-2.5 pl-3 border-rule-strong text-muted text-xs`}>
                        <span className="flex items-center gap-1.5">
                          <ArrowRight aria-hidden className="w-3.5 h-3.5 text-gold" /> Print it
                        </span>
                        <span className="flex items-center gap-1.5">
                          <ArrowLeft aria-hidden className="w-3.5 h-3.5 text-bad" /> Cut it
                        </span>
                        <span>Tap for the take</span>
                        <button
                          type="button"
                          onClick={() => setPrefs((p) => ({ ...p, hintDismissed: true }))}
                          aria-label="Dismiss hint"
                          className="w-9 h-9 pointer-coarse:w-11 pointer-coarse:h-11 shrink-0 inline-flex items-center justify-center border-l border-rule text-muted hover:text-ink"
                        >
                          <X aria-hidden className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {loading && !stories && (
                  <div aria-busy="true" className="absolute inset-0 flex flex-col overflow-hidden bg-surface border border-rule">
                    <div className="shrink min-h-0 w-full aspect-video bg-raised animate-pulse" />
                    <div className="p-4 sm:p-5 space-y-3">
                      <div className="h-7 w-5/6 bg-raised animate-pulse" />
                      <div className="h-7 w-2/3 bg-raised animate-pulse" />
                      <StatusLine className="pt-1" tone="busy" word="Loading" detail="Threading the projector…" live />
                    </div>
                  </div>
                )}

                {error && !stories && (
                  <div className="absolute inset-0 overflow-y-auto">
                    <EmptyState tone="error" label="The wire did not load" title="The projector jammed." action={<Button onClick={() => load()}>Try again</Button>}>
                      {error}
                    </EmptyState>
                  </div>
                )}

                {stories && stories.length === 0 && (
                  <div className="absolute inset-0 overflow-y-auto">
                    <EmptyState
                      label="No stories"
                      title="No signal from the trades."
                      action={
                        <Button variant="plain" onClick={() => setShowSources(true)}>
                          See source status
                        </Button>
                      }
                    >
                      {sources.length > 0 ? `None of the ${sources.length} sources answered.` : 'No source answered.'} Check the connection, then give
                      the wire another go.
                    </EmptyState>
                  </div>
                )}

                {stories && stories.length > 0 && !top && (
                  <div className="absolute inset-0 overflow-y-auto">
                    <EmptyState
                      label="Deck finished"
                      title="That's a wrap on the wire."
                      action={
                        <>
                          <Button variant="plain" onClick={rewind}>
                            Rewind the reel
                          </Button>
                          <Button onClick={() => load(true)}>Check the wire</Button>
                          {saved.length > 0 && (
                            <Button variant="plain" onClick={() => setView('shortlist')}>
                              Shortlist · {saved.length}
                            </Button>
                          )}
                        </>
                      }
                    >
                      You've cut or printed every {category === 'all' ? '' : `${CATEGORY_META[category].chip.toLowerCase()} `}story. Fresh
                      reels land every few minutes.
                    </EmptyState>
                  </div>
                )}

                {visible
                  .slice()
                  .reverse()
                  .map((s, i) => {
                    const depth = visible.length - 1 - i;
                    return (
                      <StoryCard
                        key={s.id}
                        ref={depth === 0 ? topRef : undefined}
                        story={s}
                        take={takes[s.id] || null}
                        depth={depth}
                        enterFrom={enterFrom?.id === s.id ? enterFrom.dir : 0}
                        onDecide={(dir) => decide(s, dir)}
                        onOpen={() => openStory(s)}
                      />
                    );
                  })}
              </div>

              {/* Controls */}
              <DeckControls
                canUndo={history.length > 0}
                hasTop={Boolean(top)}
                sourceUrl={top?.url}
                onUndo={undo}
                onCut={() => topRef.current?.fling(-1)}
                onTake={() => top && openStory(top, true)}
                onPrint={() => topRef.current?.fling(1)}
              />
            </>
          ) : (
            <Shortlist
              saved={saved}
              takes={takes}
              currentId={isDesktop ? panelStory?.id || null : null}
              onOpen={(s) => openStory(s, true)}
              onRemove={toggleSave}
              onBack={() => setView('deck')}
            />
          )}
        </section>

        {/* Desktop: the story on top of the deck, fully opened */}
        <aside aria-label="The story" className="hidden lg:block min-w-0 min-h-0 overflow-y-auto border-l border-rule pl-8 xl:pl-10 pr-3">
          {panelStory ? (
            detailFor(panelStory)
          ) : (
            <EmptyState label="No story" title="The screen's dark. Pull a story onto it." />
          )}
        </aside>
      </div>

      {/* Phone: the story in a bottom sheet. Drag the handle down to close it. */}
      <AnimatePresence>
        {sheetStory && !isDesktop && (
          <>
            <motion.div
              key="scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={reduceMotion ? { duration: 0 } : undefined}
              onClick={() => setSheetStory(null)}
              className="fixed inset-0 z-50 bg-scrim/80"
            />
            <motion.div
              key="sheet"
              role="dialog"
              aria-modal="true"
              aria-label={sheetStory.title}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={reduceMotion ? { duration: 0 } : { type: 'spring', damping: 34, stiffness: 340 }}
              drag="y"
              dragListener={false}
              dragControls={sheetDrag}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.8 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 120 || info.velocity.y > 700) setSheetStory(null);
              }}
              className="fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] flex flex-col bg-surface border-t-2 border-gold shadow-lift"
            >
              <div onPointerDown={(e) => sheetDrag.start(e)} className="shrink-0 h-11 flex items-center justify-center cursor-grab touch-none">
                <span aria-hidden className="w-12 h-1 bg-rule-strong" />
              </div>
              <button
                type="button"
                onClick={() => setSheetStory(null)}
                aria-label="Close"
                className="absolute top-0 right-0 w-11 h-11 inline-flex items-center justify-center text-muted hover:text-ink hover:bg-raised transition-colors duration-150"
              >
                <X aria-hidden className="w-5 h-5" />
              </button>
              <div className="overflow-y-auto overscroll-contain px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
                {detailFor(sheetStory)}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {showSources && (
        <SourcesSheet
          onClose={() => setShowSources(false)}
          sources={sources}
          checkedAt={checkedAt}
          tmdbOn={tmdbOn}
          loading={loading}
          onRefresh={() => load(true)}
        />
      )}
    </div>
  );
}
