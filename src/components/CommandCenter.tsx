import React from 'react';
import { FilmJournalEntry, SocialPost, LiveActivity } from '../types';
import { aiProviderLabel, formatClock, useHub } from '../data/hub';
import { entryOrigin, isSampleId } from '../data/sample';
import { GoldLeaf, ScreenTitle } from './ui';
import type { GoldLeafDoor } from './ui';
import { PitchInbox } from './PitchInbox';
import type { PitchSummary } from './PitchInbox';
import { ActivityPanel } from './desk/ActivityPanel';
import { DraftsPanel } from './desk/DraftsPanel';
import type { SiteDraft } from './desk/DraftsPanel';
import { JournalPanel } from './desk/JournalPanel';
import { QueuePanel } from './desk/QueuePanel';
import { DESK_SECTION, plural, scrollToSection } from './desk/parts';

// The Desk: what waits for a call, and the state of the house.
//
//   title card   the day, and the two counts that need the owner
//   gold leaf    four totals: journal, queue, AI provider, senders
//   main column  Pitches (the inbox), Awaiting review (site drafts),
//                the newest journal entries
//   side column  the queue, post activity
//
// Every number is real. A count the site did not give is left out, and a
// total with only sample data behind it shows a dash.

interface CommandCenterProps {
  posts: SocialPost[];
  journalEntries: FilmJournalEntry[];
  liveActivities: LiveActivity[];
  onOpenNewPost: () => void;
  onOpenNewJournal: () => void;
  onSelectJournalForAI: (entry: FilmJournalEntry) => void;
  /** Marks a post as published in this browser. It sends nothing. */
  onPublishPostNow: (postId: string) => void;
  onGoToPlanner: () => void;
  onGoToAnalytics: () => void;
  /** The demo activity feed is on. It adds invented rows. */
  isSimulating: boolean;
  setIsSimulating: (sim: boolean) => void;
}

const SAMPLE_ONLY = 'Sample data on screen. Not counted.';

// "this morning", "tonight": the italic phrase of the title card.
function partOfDay(date: Date): string {
  const h = date.getHours();
  if (h < 5) return 'tonight';
  if (h < 12) return 'this morning';
  if (h < 17) return 'this afternoon';
  if (h < 21) return 'this evening';
  return 'tonight';
}

export function CommandCenter({
  posts,
  journalEntries,
  liveActivities,
  onOpenNewPost,
  onOpenNewJournal,
  onSelectJournalForAI,
  onPublishPostNow,
  onGoToPlanner,
  isSimulating,
  setIsSimulating,
}: CommandCenterProps) {
  // Integration state comes from the shell: one GET /api/health for every
  // screen, the same source of truth as the terminal startup log.
  const { health, healthError, sync } = useHub();

  // Site drafts awaiting review. The count also sits beside the title.
  const [drafts, setDrafts] = React.useState<SiteDraft[] | null>(null);
  const [draftsError, setDraftsError] = React.useState<string | null>(null);
  const [draftsStatus, setDraftsStatus] = React.useState<number | null>(null);
  const [draftsLoading, setDraftsLoading] = React.useState(false);

  const loadDrafts = React.useCallback(() => {
    setDraftsLoading(true);
    let status: number | null = null;
    fetch('/api/wordpress/drafts')
      .then(async (res) => {
        status = res.status;
        const data = await res.json();
        if (!res.ok || data.error) {
          setDraftsError(data.error || `Drafts unavailable (HTTP ${res.status})`);
          setDraftsStatus(res.status);
          setDrafts(null);
        } else {
          setDrafts(data.drafts || []);
          setDraftsError(null);
          setDraftsStatus(null);
        }
      })
      .catch((err) => {
        setDraftsError(err.message || 'Drafts unavailable');
        setDraftsStatus(status);
        setDrafts(null);
      })
      .finally(() => setDraftsLoading(false));
  }, []);

  React.useEffect(() => {
    loadDrafts();
  }, [loadDrafts]);

  // The pitch inbox owns its data and reports the count that waits.
  const [pitchSummary, setPitchSummary] = React.useState<PitchSummary>({ pending: null });

  // ── Real counts. Bundled sample records are never counted. ─────────────
  const realEntries = journalEntries.filter((e) => !isSampleId(e.id));
  const localEntries = realEntries.filter((e) => entryOrigin(e) === 'local').length;
  const entriesAreSampleOnly = realEntries.length === 0 && journalEntries.length > 0;

  const realPosts = posts.filter((p) => !isSampleId(p.id));
  const postsAreSampleOnly = realPosts.length === 0 && posts.length > 0;
  const queuedPosts = realPosts.filter((p) => p.status === 'scheduled' || p.status === 'queued');
  const draftPosts = realPosts.filter((p) => p.status === 'draft');
  const publishedPosts = realPosts.filter((p) => p.status === 'published');

  const site = health?.integrations?.wordpressSite || null;
  const provider = health?.aiProviderOrder?.[0];
  const typefullyOn = Boolean(health?.integrations?.typefullyKey);
  const bufferOn = Boolean(health?.integrations?.bufferKey);
  const senderCount = Number(typefullyOn) + Number(bufferOn);
  const geminiProblem = health?.integrations?.geminiKeyProblem || null;
  const noHealth = healthError ? 'The Hub server does not answer.' : 'Asking the Hub server.';

  let journalDetail: React.ReactNode;
  if (entriesAreSampleOnly) journalDetail = SAMPLE_ONLY;
  else if (sync.state === 'syncing') journalDetail = `Syncing with ${site || 'the site'}.`;
  else if (sync.state === 'failed') journalDetail = 'The sync failed. This is the copy kept in this browser.';
  else if (sync.state === 'ok' && sync.at) journalDetail = `Synced ${formatClock(sync.at)} from ${site || 'the site'}.`;
  else journalDetail = 'Kept in this browser. Not synced yet.';
  if (!entriesAreSampleOnly && localEntries > 0) {
    journalDetail = (
      <>
        {journalDetail} {localEntries} made here.
      </>
    );
  }

  const queueParts: string[] = [];
  if (draftPosts.length) queueParts.push(plural(draftPosts.length, 'draft', 'drafts'));
  if (publishedPosts.length) queueParts.push(`${publishedPosts.length} marked published`);

  const doors: GoldLeafDoor[] = [
    {
      value: entriesAreSampleOnly ? null : realEntries.length,
      label: 'Journal entries',
      detail: journalDetail,
      verb: 'See the newest',
      onClick: () => scrollToSection(DESK_SECTION.journal),
    },
    {
      value: postsAreSampleOnly ? null : queuedPosts.length,
      label: 'Posts queued',
      detail: postsAreSampleOnly ? SAMPLE_ONLY : queueParts.length ? `${queueParts.join(', ')}.` : 'Scheduled or queued, in this browser.',
      verb: 'Open the Planner',
      onClick: onGoToPlanner,
    },
    {
      value: health ? aiProviderLabel(health) : null,
      label: 'AI provider',
      detail: !health ? (
        noHealth
      ) : (
        <>
          {provider === 'claude'
            ? 'Claude Code, on your subscription. $0 extra.'
            : provider === 'gemini'
              ? 'Gemini free tier. $0 extra.'
              : 'No model in use. Copy comes from offline templates.'}
          {geminiProblem && ` Gemini key: ${geminiProblem}.`}
        </>
      ),
    },
    {
      value: health ? `${senderCount} of 2` : null,
      label: 'Senders connected',
      detail: !health ? (
        noHealth
      ) : (
        <>
          Typefully {typefullyOn ? 'on' : 'off'}, Buffer {bufferOn ? 'on' : 'off'}.
          {senderCount < 2 && (
            <>
              {' '}
              Keys go in <code className="t-code">.env</code>.
            </>
          )}
        </>
      ),
    },
  ];

  const today = new Date();
  const dateline = today.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  const draftCount = drafts !== null ? drafts.length : null;

  return (
    <div className="animate-rise">
      <ScreenTitle
        rule={false}
        label={site ? `${site} · ${dateline}` : dateline}
        title="The Desk"
        em={partOfDay(today)}
        counts={[
          { value: pitchSummary.pending, label: pitchSummary.pending === 1 ? 'pitch waiting' : 'pitches waiting' },
          { value: draftCount, label: draftCount === 1 ? 'draft to review' : 'drafts to review' },
        ]}
      />

      <GoldLeaf className="mt-5" doors={doors} />

      <div className="mt-section grid gap-x-10 gap-y-section xl:grid-cols-12">
        <div className="min-w-0 space-y-section xl:col-span-8">
          <PitchInbox id={DESK_SECTION.pitches} onSummary={setPitchSummary} />
          <DraftsPanel drafts={drafts} error={draftsError} errorStatus={draftsStatus} loading={draftsLoading} onRefresh={loadDrafts} />
          <JournalPanel
            entries={journalEntries}
            realCount={entriesAreSampleOnly ? null : realEntries.length}
            onOpenNewJournal={onOpenNewJournal}
            onSelectJournalForAI={onSelectJournalForAI}
          />
        </div>

        <div className="min-w-0 grid gap-x-10 gap-y-section content-start md:grid-cols-2 xl:grid-cols-1 xl:col-span-4">
          <QueuePanel
            posts={posts}
            realCount={postsAreSampleOnly ? null : realPosts.length}
            onGoToPlanner={onGoToPlanner}
            onOpenNewPost={onOpenNewPost}
            onMarkPublished={onPublishPostNow}
          />
          <ActivityPanel activities={liveActivities} isSimulating={isSimulating} setIsSimulating={setIsSimulating} />
        </div>
      </div>
    </div>
  );
}
