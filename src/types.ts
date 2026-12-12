export type PlatformType = 'twitter' | 'instagram' | 'letterboxd' | 'tiktok' | 'youtube' | 'threads';

export type TabId = 'newsreel' | 'command' | 'planner' | 'journal' | 'analytics' | 'copilot';

// ── Newsreel (the movie news wire — shapes mirror GET /api/news/feed) ──────

export type NewsCategory = 'trailers' | 'casting' | 'boxoffice' | 'awards' | 'streaming' | 'reviews' | 'news';

export interface NewsStory {
  id: string;
  title: string;
  url: string;
  source: string;
  sourceId: string;
  kind: 'news' | 'trailers';
  category: NewsCategory;
  publishedAt: string | null;
  summary: string;
  author?: string;
  // official = studio key art / official trailer still — the only art the hub
  // attaches to social posts. Outlet photos are display-only.
  image?: { url: string; credit: string; official: boolean };
  film?: {
    tmdbId: number;
    title: string;
    year?: string;
    releaseDate?: string;
    overview?: string;
    poster?: string;
    backdrop?: string;
    studio?: string;
    tmdbUrl: string;
  };
  trailer?: { youtubeId: string; url: string; name: string; credit: string };
  coverage: number; // outlets on the current wire covering the same film
}

export interface WireSourceStatus {
  id: string;
  label: string;
  kind: 'news' | 'trailers';
  ok: boolean;
  count: number;
  error?: string;
}

export type Spice = 'mild' | 'hot' | 'scorching';

export interface HotTake {
  summary: string;
  take: string;
  post: string;
  hashtags: string[];
  provider: 'claude' | 'gemini' | 'template';
  spice: Spice;
}

// A Workshop session on one story: the back-and-forth with Claude, plus the
// earlier versions of the take for undo.
export interface WorkshopThread {
  messages: Array<{ role: 'dalton' | 'claude'; text: string }>;
  versions: Array<{ take: string; post: string }>;
}

export type PostStatus = 'draft' | 'scheduled' | 'published' | 'queued';

export interface EngagementStats {
  likes: number;
  shares: number; // Retweets or Reposts
  comments: number;
  clicks: number; // Clicks to Lunara Film Website
  reach: number;
}

export interface SocialPost {
  id: string;
  filmId?: string;
  filmTitle?: string;
  platform: PlatformType;
  content: string;
  scheduledTime: string; // ISO string or format
  status: PostStatus;
  mediaUrl?: string;
  engagementStats: EngagementStats;
  hashtags: string[];
  aiGenerated?: boolean;
  articleUrl?: string;
  authorNote?: string;
}

export interface LunaraTrailerInfo {
  trailerUrl?: string;
  trailerPlacement?: 'After first paragraph' | 'Hero' | 'Footer';
  trailerLabel?: string;
  sourceCredit?: string;
  editorialNote?: string;
}

export interface LunaraSignalOverrides {
  hideHeroMedia?: boolean;
  signalNoteOverride?: string;
  journalCtaLabel?: string;
  journalCtaUrl?: string;
  articleDetailsKicker?: string;
  signalContextKicker?: string;
  filedUnderOverride?: string;
}

export interface LunaraProvenance {
  configVersion?: string;
  promptVersion?: string;
  provider?: string;
  model?: string;
  generatedAtGMT?: string;
}

export interface FilmJournalEntry {
  // The id tells where an entry came from (see entryOrigin in src/data/sample.ts):
  //   wp-{postType}-{n}   synced from the site
  //   film-{1..6 digits}  bundled sample data
  //   film-{timestamp}    made in the Hub, kept in this browser only
  id: string;
  title: string;
  // Empty for entries synced from the site: the site feed has no director field.
  // Hide "Directed by" when this is empty.
  director: string;
  year: number;
  posterUrl: string;
  // 0.5 to 5, or null when nobody gave a score. Entries synced from the site
  // arrive with null: the server does not invent a rating. Show a score only
  // when this is a number (see hasRating in src/data/sample.ts).
  rating: number | null;
  reviewText: string;
  favoriteQuote?: string;
  tags: string[];
  status: 'logged' | 'converted_to_social' | 'draft';
  dateWatched: string;
  articleUrl?: string;
  letterboxdUrl?: string;
  
  // Lunara Journal CMS Control Fields (from Lunara WP Control Plane)
  section?: 'Signal' | 'Awards Season' | 'Box Office' | 'Casting & Production' | 'News' | 'Physical Media' | 'Streaming';
  featureOnHomepage?: boolean;
  featurePriority?: number;
  signalOverrides?: LunaraSignalOverrides;
  trailerInfo?: LunaraTrailerInfo;
  provenance?: LunaraProvenance;
}

export interface PlatformMetric {
  platform: PlatformType;
  name: string;
  handle: string;
  followers: number;
  followersGrowth24h: number;
  reach24h: number;
  engagementRate: number; // e.g. 7.4%
  activeQueueCount: number;
  color: string;
}

export interface LiveActivity {
  id: string;
  timestamp: string; // e.g. "2m ago"
  platform: PlatformType;
  username: string;
  avatar: string;
  action: 'liked' | 'retweeted' | 'logged' | 'commented' | 'clicked_link' | 'shared';
  filmTitle: string;
  postSnippet: string;
  engagementDelta: number;
}

// ── Hub state shared by the shell (shapes mirror GET /api/health) ───────────

export type AiProviderName = 'claude' | 'gemini' | 'template';

export interface HubHealth {
  status: string;
  timestamp: string;
  // The order the server tries providers in. The first one is the active one.
  // ['template'] alone means no model is reachable.
  aiProviderOrder: AiProviderName[];
  integrations: {
    claudeCli: boolean;
    geminiKey: boolean;
    geminiKeyProblem: string | null;
    typefullyKey: boolean;
    bufferKey: boolean;
    tmdbKey: boolean;
    wordpressSite: string;
    wordpressWrite: boolean;
    pitchInbox: boolean;
  };
  newsreel: { newsFeeds: number; trailerChannels: number };
}

// State of the journal sync with the site.
//   idle     no sync has run in this session
//   syncing  a sync is running
//   ok       the last sync worked; `at` is when
//   failed   the last sync failed; `error` is the server's text
export interface SiteSync {
  state: 'idle' | 'syncing' | 'ok' | 'failed';
  at: Date | null;
  error: string | null;
}
