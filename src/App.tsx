import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { SocialPost, FilmJournalEntry, LiveActivity, PostStatus, SiteSync, TabId } from './types';
import { INITIAL_FILM_JOURNAL, INITIAL_SOCIAL_POSTS, INITIAL_LIVE_ACTIVITIES } from './data/mockInitialData';
import { dropInventedRatings, forOldJournalScreen, isSampleId } from './data/sample';
import { HubProvider, HubValue, CopilotDraft, aiProviderLabel, useHealthLoader } from './data/hub';
import { Header } from './components/Header';
import { Newsreel } from './components/Newsreel';
import { BillingRow, Button, ErrorBoundary, SampleBanner, StatusLine } from './components/ui';

// The Newsreel is the front door, so its code ships in the first bundle.
// Every other screen, the chart library and the three dialogs load on first
// use, and are warmed in the background once the first screen is up.
const screenLoaders = {
  command: () => import('./components/CommandCenter'),
  planner: () => import('./components/SocialPlanner'),
  journal: () => import('./components/FilmJournal'),
  analytics: () => import('./components/AnalyticsDashboard'),
  copilot: () => import('./components/AICopilotStudio'),
};
const dialogLoaders = {
  post: () => import('./components/NewPostModal'),
  journal: () => import('./components/NewJournalModal'),
  connections: () => import('./components/InstanceConnectionsModal'),
};

const CommandCenter = lazy(() => screenLoaders.command().then((m) => ({ default: m.CommandCenter })));
const SocialPlanner = lazy(() => screenLoaders.planner().then((m) => ({ default: m.SocialPlanner })));
const FilmJournal = lazy(() => screenLoaders.journal().then((m) => ({ default: m.FilmJournal })));
const AnalyticsDashboard = lazy(() => screenLoaders.analytics().then((m) => ({ default: m.AnalyticsDashboard })));
const AICopilotStudio = lazy(() => screenLoaders.copilot().then((m) => ({ default: m.AICopilotStudio })));
const NewPostModal = lazy(() => dialogLoaders.post().then((m) => ({ default: m.NewPostModal })));
const NewJournalModal = lazy(() => dialogLoaders.journal().then((m) => ({ default: m.NewJournalModal })));
const InstanceConnectionsModal = lazy(() => dialogLoaders.connections().then((m) => ({ default: m.InstanceConnectionsModal })));

const TAB_IDS: TabId[] = ['newsreel', 'command', 'planner', 'journal', 'analytics', 'copilot'];

// Screen names for the page title, the loading line and the error screen.
const SCREEN_NAME: Record<TabId, string> = {
  newsreel: 'The Newsreel',
  command: 'The Desk',
  planner: 'The Planner',
  journal: 'The Journal',
  analytics: 'Stats',
  copilot: 'Copilot',
};

function readStored<T>(key: string): T | null {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : null;
  } catch {
    return null; // storage blocked or the value is broken: start clean
  }
}

function writeStored(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage blocked or full: the state just will not be remembered
  }
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function listWords(parts: string[]) {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

export default function App() {
  // Navigation State — the Newsreel is the front door; the last tab you used
  // is remembered per device.
  const [activeTab, setActiveTabState] = useState<TabId>(() => {
    try {
      const saved = localStorage.getItem('lunara_tab') as TabId | null;
      return saved && TAB_IDS.includes(saved) ? saved : 'newsreel';
    } catch {
      return 'newsreel';
    }
  });
  const setActiveTab = (tab: TabId) => {
    setActiveTabState(tab);
    try {
      localStorage.setItem('lunara_tab', tab);
    } catch {
      // storage blocked — the tab just won't be remembered
    }
    window.scrollTo({ top: 0 });
  };

  // Core Data State with Local Storage fallback. With nothing stored, the
  // bundled sample data shows, under the "Sample data" banner, until the
  // first good sync with the site replaces it.
  const [posts, setPosts] = useState<SocialPost[]>(() => readStored<SocialPost[]>('lunara_posts') ?? INITIAL_SOCIAL_POSTS);

  const [journalEntries, setJournalEntries] = useState<FilmJournalEntry[]>(() => {
    const saved = readStored<FilmJournalEntry[]>('lunara_journal');
    // Older builds stored an invented 4.5 score for every synced post.
    return saved ? dropInventedRatings(saved) : INITIAL_FILM_JOURNAL;
  });

  const [liveActivities, setLiveActivities] = useState<LiveActivity[]>(() => {
    const saved = readStored<LiveActivity[]>('lunara_activities');
    // Rows from the demo feed are never kept between sessions.
    return saved ? saved.filter((a) => isSampleId(a.id)) : INITIAL_LIVE_ACTIVITIES;
  });

  // Demo activity feed. Off by default. The Desk has the switch. Every row
  // it adds is invented, so the shell labels the screen while rows exist.
  const [isSimulating, setIsSimulating] = useState<boolean>(false);

  // Real state for the masthead: GET /api/health and the journal sync.
  const { health, healthError, refreshHealth } = useHealthLoader();
  const [sync, setSync] = useState<SiteSync>({ state: 'idle', at: null, error: null });

  // Modals & Selected States
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [postToEdit, setPostToEdit] = useState<SocialPost | null>(null);

  const [isJournalModalOpen, setIsJournalModalOpen] = useState(false);
  const [journalToEdit, setJournalToEdit] = useState<FilmJournalEntry | null>(null);
  const [isConnectionsModalOpen, setIsConnectionsModalOpen] = useState(false);

  const [selectedJournalForAI, setSelectedJournalForAI] = useState<FilmJournalEntry | null>(null);
  // A post handed from the Planner to Copilot (see useHub().copilotDraft).
  const [copilotDraft, setCopilotDraft] = useState<CopilotDraft | null>(null);

  // Sync to Local Storage
  useEffect(() => {
    writeStored('lunara_posts', posts);
  }, [posts]);

  useEffect(() => {
    writeStored('lunara_journal', journalEntries);
  }, [journalEntries]);

  useEffect(() => {
    writeStored(
      'lunara_activities',
      liveActivities.filter((a) => isSampleId(a.id)),
    );
  }, [liveActivities]);

  useEffect(() => {
    document.title = `${SCREEN_NAME[activeTab]} · LUNARA FILM Hub`;
  }, [activeTab]);

  // Warm the other screens once the first one is up, so a tab change is instant.
  const warmScreen = useCallback((tab: TabId) => {
    const load = (screenLoaders as Record<string, (() => Promise<unknown>) | undefined>)[tab];
    load?.().catch(() => {});
  }, []);
  useEffect(() => {
    const warmAll = () => {
      Object.values(screenLoaders).forEach((load) => load().catch(() => {}));
      Object.values(dialogLoaders).forEach((load) => load().catch(() => {}));
    };
    const timer = window.setTimeout(warmAll, 2500);
    return () => window.clearTimeout(timer);
  }, []);

  // Demo activity feed (layout preview). It adds invented activity rows only.
  // It does not touch the numbers of real posts.
  useEffect(() => {
    if (!isSimulating) return;

    const mockUsers = ['@cinephile_sam', '@film_critic_kat', '@a24_devotee', '@lens_and_frame', '@movie_nerd_99', '@screenplay_pro'];
    const mockFilms = ['Dune: Part Two', 'Challengers', 'The Zone of Interest', 'Anatomy of a Fall', 'Mickey 17'];
    const mockPlatforms: ('twitter' | 'instagram' | 'letterboxd' | 'tiktok')[] = ['twitter', 'instagram', 'letterboxd', 'tiktok'];
    const mockActions: ('liked' | 'retweeted' | 'logged' | 'commented' | 'clicked_link' | 'shared')[] = [
      'liked', 'retweeted', 'logged', 'commented', 'clicked_link', 'shared'
    ];

    const interval = setInterval(() => {
      const user = mockUsers[Math.floor(Math.random() * mockUsers.length)];
      const film = mockFilms[Math.floor(Math.random() * mockFilms.length)];
      const platform = mockPlatforms[Math.floor(Math.random() * mockPlatforms.length)];
      const action = mockActions[Math.floor(Math.random() * mockActions.length)];

      const newActivity: LiveActivity = {
        id: `act-${Date.now()}`,
        timestamp: 'Just now',
        platform,
        username: user,
        avatar: '',
        action,
        filmTitle: film,
        postSnippet: `${action === 'clicked_link' ? 'Clicked a lunarafilm.com review' : `${action} LUNARA FILM ${film} coverage`}`,
        engagementDelta: Math.floor(Math.random() * 25) + 1,
      };

      setLiveActivities((prev) => [newActivity, ...prev.slice(0, 19)]);
    }, 4500);

    return () => clearInterval(interval);
  }, [isSimulating]);

  // Handlers for Social Posts
  const handleSavePost = (postData: Partial<SocialPost>) => {
    if (postData.id) {
      // Edit
      setPosts((prev) =>
        prev.map((p) => (p.id === postData.id ? { ...p, ...postData } : p))
      );
    } else {
      // New
      const newPost: SocialPost = {
        id: `post-${Date.now()}`,
        filmTitle: postData.filmTitle || 'General Film Feature',
        platform: postData.platform || 'twitter',
        content: postData.content || '',
        scheduledTime: postData.scheduledTime || new Date().toISOString(),
        status: postData.status || 'scheduled',
        mediaUrl: postData.mediaUrl,
        articleUrl: postData.articleUrl,
        engagementStats: { likes: 0, shares: 0, comments: 0, clicks: 0, reach: 0 },
        hashtags: postData.hashtags || ['#LunaraFilm'],
        aiGenerated: postData.aiGenerated || false,
      };
      setPosts((prev) => [newPost, ...prev]);
    }
  };

  const handleDeletePost = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  const handleUpdateStatus = (postId: string, status: PostStatus) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, status } : p))
    );
  };

  // Marks a post as published in this browser. It sends nothing to any
  // platform. A control that calls it must say "Mark as published", never
  // "Publish now". Real sends go through Typefully or Buffer.
  const handleMarkPostPublished = (postId: string) => {
    handleUpdateStatus(postId, 'published');
  };

  // Handlers for Film Journal Entries
  const handleSaveJournal = (entryData: Partial<FilmJournalEntry>) => {
    if (entryData.id) {
      // Edit
      setJournalEntries((prev) =>
        prev.map((j) => (j.id === entryData.id ? { ...j, ...entryData } : j))
      );
    } else {
      // New. No invented defaults: a missing score stays null and a missing
      // director stays empty, so the screens can leave them out.
      const newEntry: FilmJournalEntry = {
        id: `film-${Date.now()}`,
        title: entryData.title || 'Untitled',
        director: entryData.director || '',
        year: entryData.year || new Date().getFullYear(),
        posterUrl: entryData.posterUrl || '',
        rating: typeof entryData.rating === 'number' && entryData.rating > 0 ? entryData.rating : null,
        reviewText: entryData.reviewText || '',
        favoriteQuote: entryData.favoriteQuote,
        tags: entryData.tags || [],
        status: 'logged',
        dateWatched: new Date().toISOString().split('T')[0],
        articleUrl: entryData.articleUrl,
      };
      setJournalEntries((prev) => [newEntry, ...prev]);
    }
  };

  const handleDeleteJournal = (id: string) => {
    setJournalEntries((prev) => prev.filter((j) => j.id !== id));
  };

  // TEMPORARY, for the old Journal screen only. See forOldJournalScreen() in
  // data/sample.ts. The screen gets a stand-in for a missing score. An entry
  // that comes back from the screen is swapped for the one in state.
  const oldJournalScreenEntries = useMemo(() => forOldJournalScreen(journalEntries), [journalEntries]);
  const stateEntry = (entry: FilmJournalEntry) => journalEntries.find((e) => e.id === entry.id) ?? entry;

  // Trigger AI Copilot from Journal Entry
  const handleSelectJournalForAI = (entry: FilmJournalEntry) => {
    setSelectedJournalForAI(entry);
    setActiveTab('copilot');
  };

  // Pull published posts from the live WordPress site (free with the existing plan)
  const handleSyncFromWordPress = async (): Promise<number> => {
    setSync((prev) => ({ ...prev, state: 'syncing', error: null }));
    try {
      const res = await fetch('/api/wordpress/journal');
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'WordPress sync failed');
      }
      const incoming: FilmJournalEntry[] = data.entries || [];
      const seen = new Set(journalEntries.map((e) => e.articleUrl || e.id));
      const fresh = incoming.filter((e) => !seen.has(e.articleUrl || e.id));
      if (incoming.length > 0) {
        // Real site content is in — retire the bundled sample/demo data.
        setJournalEntries((prev) => {
          const kept = prev.filter((e) => !isSampleId(e.id));
          const prevSeen = new Set(kept.map((e) => e.articleUrl || e.id));
          return dropInventedRatings([...incoming.filter((e) => !prevSeen.has(e.articleUrl || e.id)), ...kept]);
        });
        setPosts((prev) => prev.filter((p) => !isSampleId(p.id)));
        // Every activity in this feed is simulator-generated (bundled samples or
        // the demo ticker) — clear them all once real content is flowing.
        setLiveActivities([]);
      }
      setSync({ state: 'ok', at: new Date(), error: null });
      return fresh.length;
    } catch (err: any) {
      setSync((prev) => ({ state: 'failed', at: prev.at, error: err?.message || 'WordPress sync failed' }));
      throw err;
    }
  };

  // Auto-sync the journal from the live site on startup, silently — the
  // Journal tab's sync button stays available for manual refreshes.
  useEffect(() => {
    handleSyncFromWordPress().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Sample data: what is on screen, and the way out ─────────────────────
  const sampleJournal = journalEntries.filter((e) => isSampleId(e.id)).length;
  const samplePosts = posts.filter((p) => isSampleId(p.id)).length;
  // Nothing real feeds the activity list: every row is a sample or a demo row.
  const sampleActivities = liveActivities.length;

  const clearSampleData = useCallback(() => {
    setIsSimulating(false);
    setJournalEntries((prev) => prev.filter((e) => !isSampleId(e.id)));
    setPosts((prev) => prev.filter((p) => !isSampleId(p.id)));
    setLiveActivities([]);
  }, []);

  const hub: HubValue = {
    health,
    healthError,
    refreshHealth,
    sync,
    syncNow: handleSyncFromWordPress,
    sample: {
      journal: sampleJournal > 0,
      posts: samplePosts > 0,
      activities: sampleActivities > 0,
      any: sampleJournal + samplePosts + sampleActivities > 0,
      simulating: isSimulating,
      clear: clearSampleData,
    },
    copilotDraft,
    clearCopilotDraft: () => setCopilotDraft(null),
  };

  // Which sample records the current screen shows.
  const bannerParts = useMemo(() => {
    const showsJournal = activeTab === 'command' || activeTab === 'journal' || activeTab === 'analytics' || activeTab === 'copilot';
    const showsPosts = activeTab === 'command' || activeTab === 'planner' || activeTab === 'analytics';
    const showsActivity = activeTab === 'command';
    const parts: string[] = [];
    if (showsJournal && sampleJournal > 0) parts.push(plural(sampleJournal, 'journal entry', 'journal entries'));
    if (showsPosts && samplePosts > 0) parts.push(plural(samplePosts, 'post', 'posts'));
    if (showsActivity && sampleActivities > 0) parts.push(plural(sampleActivities, 'activity row', 'activity rows'));
    return parts;
  }, [activeTab, sampleJournal, samplePosts, sampleActivities]);

  // Real counts beside the tab names. A tab with sample data gets no count.
  const tabCounts: Partial<Record<TabId, number>> = {};
  if (sampleJournal === 0 && journalEntries.length > 0) tabCounts.journal = journalEntries.length;
  const openPosts = posts.filter((p) => p.status !== 'published').length;
  if (samplePosts === 0 && openPosts > 0) tabCounts.planner = openPosts;

  const openNewPost = () => {
    setPostToEdit(null);
    setIsPostModalOpen(true);
  };
  const openNewJournal = () => {
    setJournalToEdit(null);
    setIsJournalModalOpen(true);
  };

  const site = health?.integrations?.wordpressSite;

  return (
    <HubProvider value={hub}>
      <div className="min-h-dvh bg-ground text-ink font-text">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:top-2 focus:left-2 focus:bg-gold focus:text-ground focus:px-3 focus:py-2 t-label-lg"
        >
          Skip to the screen
        </a>

        <Header
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onOpenNewPost={openNewPost}
          onOpenNewJournal={openNewJournal}
          onOpenConnectionsModal={() => setIsConnectionsModalOpen(true)}
          counts={tabCounts}
          onTabIntent={warmScreen}
        />

        {/* Main View Container — bottom padding clears the phone tab bar */}
        <main
          id="main"
          className={`hub-container overflow-x-clip ${
            activeTab === 'newsreel' ? 'pt-4 md:pt-8 pb-[calc(var(--hub-tabbar)+1rem)]' : 'pt-5 md:pt-8 pb-[calc(var(--hub-tabbar)+2rem)]'
          } md:pb-12`}
        >
          {bannerParts.length > 0 && (
            <SampleBanner
              className="mb-5 md:mb-6"
              detail={
                <>
                  {listWords(bannerParts)} on this screen {bannerParts.length === 1 && /^1 /.test(bannerParts[0]) ? 'is a bundled example' : 'are bundled examples'}.
                  {isSimulating ? ' The demo activity feed is on and adds invented rows.' : ' They go away after the first sync with the site.'}
                </>
              }
              actions={
                <>
                  {isSimulating && (
                    <Button variant="plain" size="sm" onClick={() => setIsSimulating(false)}>
                      Turn the demo feed off
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    loading={sync.state === 'syncing'}
                    loadingLabel="Syncing"
                    onClick={() => handleSyncFromWordPress().catch(() => {})}
                  >
                    Sync with the site
                  </Button>
                  <Button variant="plain" size="sm" onClick={clearSampleData}>
                    Remove sample data
                  </Button>
                </>
              }
            />
          )}

          <ErrorBoundary key={activeTab} name={SCREEN_NAME[activeTab]}>
            <Suspense
              fallback={
                <div className="min-h-[50dvh] pt-8">
                  <StatusLine tone="busy" word="Loading" detail={SCREEN_NAME[activeTab]} live />
                </div>
              }
            >
              {activeTab === 'newsreel' && <Newsreel />}

              {activeTab === 'command' && (
                <CommandCenter
                  posts={posts}
                  journalEntries={journalEntries}
                  liveActivities={liveActivities}
                  onOpenNewPost={openNewPost}
                  onOpenNewJournal={openNewJournal}
                  onSelectJournalForAI={handleSelectJournalForAI}
                  onPublishPostNow={handleMarkPostPublished}
                  onGoToPlanner={() => setActiveTab('planner')}
                  onGoToAnalytics={() => setActiveTab('analytics')}
                  isSimulating={isSimulating}
                  setIsSimulating={setIsSimulating}
                />
              )}

              {activeTab === 'planner' && (
                <SocialPlanner
                  posts={posts}
                  onOpenNewPost={openNewPost}
                  onEditPost={(post: SocialPost) => {
                    setPostToEdit(post);
                    setIsPostModalOpen(true);
                  }}
                  onDeletePost={handleDeletePost}
                  onUpdateStatus={handleUpdateStatus}
                  onPolishWithAI={(post: SocialPost) => {
                    // Hand the post to Copilot, then open it.
                    setCopilotDraft({ text: post.content, platform: post.platform, filmTitle: post.filmTitle, postId: post.id });
                    setActiveTab('copilot');
                  }}
                />
              )}

              {activeTab === 'journal' && (
                <FilmJournal
                  entries={oldJournalScreenEntries}
                  onOpenNewJournal={openNewJournal}
                  onEditJournal={(entry: FilmJournalEntry) => {
                    setJournalToEdit(stateEntry(entry));
                    setIsJournalModalOpen(true);
                  }}
                  onDeleteJournal={handleDeleteJournal}
                  onSelectJournalForAI={(entry: FilmJournalEntry) => handleSelectJournalForAI(stateEntry(entry))}
                  onSyncFromWordPress={handleSyncFromWordPress}
                />
              )}

              {activeTab === 'analytics' && <AnalyticsDashboard posts={posts} journalEntries={journalEntries} />}

              {activeTab === 'copilot' && (
                <AICopilotStudio
                  journalEntries={journalEntries}
                  selectedJournalEntry={selectedJournalForAI}
                  onAddPostToQueue={(postData: Partial<SocialPost>) => {
                    handleSavePost(postData);
                  }}
                />
              )}
            </Suspense>
          </ErrorBoundary>
        </main>

        {/* Footer: the bottom of the one-sheet. Real values only. */}
        <footer className="hidden md:block border-t border-rule">
          <div className="hub-container py-5 flex flex-wrap items-baseline justify-between gap-x-10 gap-y-3">
            <p className="flex items-baseline gap-3">
              <span className="font-display text-xl leading-none tracking-[0.03em] text-gold">LUNARA FILM</span>
              <span className="t-label text-muted">Hub</span>
            </p>
            <BillingRow
              size="sm"
              items={[
                { role: 'Site', value: site, href: site ? `https://${site}` : undefined },
                { role: 'AI', value: aiProviderLabel(health) },
                {
                  role: 'Wire',
                  value: health ? `${health.newsreel.newsFeeds} feeds, ${health.newsreel.trailerChannels} trailer channels` : null,
                },
                { role: 'Runs on', value: 'This computer' },
              ]}
            />
          </div>
        </footer>

        {/* Modals */}
        <ErrorBoundary name="The dialog">
          <Suspense fallback={null}>
            {isPostModalOpen && (
              <NewPostModal
                postToEdit={postToEdit}
                onSave={handleSavePost}
                onClose={() => setIsPostModalOpen(false)}
              />
            )}

            {isJournalModalOpen && (
              <NewJournalModal
                entryToEdit={journalToEdit}
                onSave={handleSaveJournal}
                onClose={() => setIsJournalModalOpen(false)}
              />
            )}

            {isConnectionsModalOpen && (
              <InstanceConnectionsModal
                isOpen={isConnectionsModalOpen}
                onClose={() => setIsConnectionsModalOpen(false)}
                journalEntries={journalEntries}
              />
            )}
          </Suspense>
        </ErrorBoundary>
      </div>
    </HubProvider>
  );
}
