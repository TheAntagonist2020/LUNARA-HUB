import React from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { SocialPost, FilmJournalEntry } from '../types';
import { formatClock, useHub } from '../data/hub';
import { isSampleId, sitePostType } from '../data/sample';
import { BillingRow, Button, DataTable, EmptyState, GoldLeaf, Panel, ScreenTitle, StatusLine, Tag, cx } from './ui';
import type { Column, GoldLeafDoor } from './ui';
import { EnvText, SECTION_ANCHOR, failureKind, plural, scrollToSection, shortDay } from './desk/parts';
import { SERIES, SeriesKey, WeekChart } from './stats/WeekChart';
import type { WeekRow } from './stats/WeekChart';

// The Stats screen. Every number here is counted, not estimated:
//
//   title card   how many site posts the count stands on
//   gold leaf    four totals: published in 30 days, drafts, pitches, senders
//   per week     the chart and the same numbers in a ruled table
//   drafts       the newest drafts on the site
//   funnel       where the pitches from Dispatch stand
//   reach        not measured here, and why
//
// Sources: the posts synced from the live site (the journal), the drafts
// and the pitches on the site, and GET /api/health. Social reach is not
// shown: no free integration reports it to the Hub. The house rule is real
// state or an honest empty, never a made-up number.

interface AnalyticsDashboardProps {
  posts: SocialPost[];
  journalEntries: FilmJournalEntry[];
}

// One row of GET /api/wordpress/drafts.
interface Draft {
  id: number;
  title: string;
  postType: string;
  modified: string;
  editUrl: string;
}

interface PitchSummary {
  counts: Record<string, number>;
  sources: Array<{ name: string; count: number }>;
  pitchMode: boolean;
}

// Why a request failed: the server's own words and the HTTP status.
interface Problem {
  message: string;
  status: number | null;
}

const WEEKS = 10;
const DAY = 24 * 60 * 60 * 1000;
const DRAFTS_SHOWN = 8;
// server.ts asks the site for this many posts of each type in one sync.
const SYNC_PAGE = 20;

const SECTION = { weeks: 'stats-weeks', drafts: 'stats-drafts', pitches: 'stats-pitches' } as const;
const TYPE_LABEL: Record<string, string> = { review: 'Review', journal: 'Journal', posts: 'Post', post: 'Post' };
const TYPE_NOUN: Record<string, string> = { review: 'review', journal: 'journal post', posts: 'post', post: 'post' };

const weekStart = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // Monday
  return x;
};
const weekLabel = (d: Date) => d.toLocaleDateString([], { month: 'short', day: 'numeric' });
const isReview = (e: FilmJournalEntry) => e.id.startsWith('wp-review-');
const isSynced = (e: FilmJournalEntry) => e.id.startsWith('wp-');

// The day a post went live, as a local time. The site sends a plain day
// (2026-12-07). Read as UTC it lands on the evening before in the Americas,
// and a Monday post then counts in the week before. Noon local time is safe.
const publishedAt = (e: FilmJournalEntry): number => {
  const value = e.dateWatched || '';
  const t = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`).getTime() : Date.parse(value);
  return Number.isFinite(t) ? t : 0;
};

// A short reason for a missing total, from the HTTP status of the request.
function shortReason(problem: Problem | null): string {
  if (!problem) return 'Asking the site.';
  if (problem.status === 503) return 'Needs the Application Password in .env.';
  if (problem.status === 501) return 'Needs Dispatch 3.3.0 on the site.';
  if (problem.status === 401 || problem.status === 403) return 'The site refused the Application Password.';
  if (problem.status === null) return 'The Hub server did not answer.';
  return 'The site did not answer.';
}

// A number in the weekly table. A zero is real, so it shows, but quietly.
function Cell({ value, strong = false }: { value: number; strong?: boolean }) {
  return (
    <td className={cx('py-1 pl-3 text-right tabular-nums', strong ? 't-label-lg' : 't-body', value === 0 ? 'text-faint' : 'text-ink')}>{value}</td>
  );
}

// The numbers of the chart, newest week first. It stays a table on a phone.
function WeekTable({ weeks }: { weeks: WeekRow[] }) {
  const head = 't-label-sm text-muted font-normal border-b border-rule-strong pb-2 align-bottom';
  const sum = (key: 'reviews' | 'dispatches') => weeks.reduce((n, w) => n + w[key], 0);
  const reviews = sum('reviews');
  const dispatches = sum('dispatches');
  return (
    <table className="w-full border-collapse text-left">
      <caption className="sr-only">Posts that went live on the site in each of the last {weeks.length} weeks. Newest week first.</caption>
      <thead>
        <tr>
          <th scope="col" className={head}>
            Week of
          </th>
          {SERIES.map((s) => (
            <th key={s.id} scope="col" className={cx(head, 'pl-3 text-right')}>
              <span className="inline-flex items-center gap-1.5">
                <SeriesKey id={s.id} className="w-2 h-2" />
                {s.name}
              </span>
            </th>
          ))}
          <th scope="col" className={cx(head, 'pl-3 text-right')}>
            Total
          </th>
        </tr>
      </thead>
      <tbody>
        {[...weeks].reverse().map((w, i) => (
          <tr key={w.label} className="border-b border-rule">
            <th scope="row" className="py-1 t-meta font-normal text-ink whitespace-nowrap">
              {w.label}
              {i === 0 && <span className="t-label-sm text-muted ml-2">This week</span>}
            </th>
            <Cell value={w.reviews} />
            <Cell value={w.dispatches} />
            <Cell value={w.reviews + w.dispatches} strong />
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row" className="pt-2 t-label text-gold font-normal">
            {weeks.length} weeks
          </th>
          <Cell value={reviews} strong />
          <Cell value={dispatches} strong />
          <Cell value={reviews + dispatches} strong />
        </tr>
      </tfoot>
    </table>
  );
}

// One step of the pitch funnel: the name, the count, a thin bar to scale.
function FunnelRow({ label, count, max }: { label: string; count: number; max: number }) {
  return (
    <li className="py-2.5 border-b border-rule">
      <div className="flex items-baseline justify-between gap-4">
        <span className="t-body text-ink">{label}</span>
        <span className={cx('t-label-xl tabular-nums', count === 0 ? 'text-faint' : 'text-gold')}>{count}</span>
      </div>
      <div aria-hidden className="mt-2 h-[3px] bg-rule">
        <div className="h-full bg-gold" style={{ width: `${(count / max) * 100}%` }} />
      </div>
    </li>
  );
}

// The way to a draft on the site. A text link, so ten rows stay calm.
function EditLink({ draft, className }: { draft: Draft; className?: string }) {
  return (
    <a
      href={draft.editUrl}
      target="_blank"
      rel="noreferrer"
      aria-label={`Edit on the site: ${draft.title}`}
      className={cx(
        'inline-flex items-center justify-end gap-1.5 pointer-coarse:min-h-11 pointer-coarse:min-w-11 t-label text-gold whitespace-nowrap',
        'underline underline-offset-4 decoration-rule-gold transition-colors duration-150 hover:text-gold-light hover:decoration-gold-light',
        className,
      )}
    >
      Edit
      <ExternalLink aria-hidden className="w-3.5 h-3.5" />
    </a>
  );
}

const typeTag = (d: Draft) => <Tag tone="gold">{TYPE_LABEL[d.postType] || d.postType}</Tag>;

const draftColumns: Array<Column<Draft>> = [
  {
    key: 'title',
    head: 'Draft',
    primary: true,
    cell: (d) => <h3 className="t-body text-ink">{d.title}</h3>,
  },
  {
    key: 'type',
    head: 'Type',
    width: '6rem',
    cell: typeTag,
  },
  {
    key: 'changed',
    head: 'Changed',
    width: '5.5rem',
    cell: (d) => {
      const day = shortDay(d.modified);
      return day ? <span className="t-meta text-muted whitespace-nowrap">{day}</span> : null;
    },
  },
  {
    key: 'open',
    head: 'Open',
    headHidden: true,
    align: 'right',
    width: '4.5rem',
    cell: (d) => <EditLink draft={d} className="min-h-[1.40625rem]" />,
  },
];

// The drafts on a phone: one short ruled row each. The table primitive
// turns a row into a tall block there, and ten of them push the funnel away.
function DraftRows({ drafts }: { drafts: Draft[] }) {
  return (
    <ul className="border-t border-rule">
      {drafts.map((d) => {
        const day = shortDay(d.modified);
        return (
          <li key={`${d.postType}-${d.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-b border-rule py-2">
            <div className="min-w-0">
              <h3 className="t-body text-ink">{d.title}</h3>
              <p className="mt-1 flex items-center gap-2.5">
                {typeTag(d)}
                {day && <span className="t-meta text-muted whitespace-nowrap">{day}</span>}
              </p>
            </div>
            <EditLink draft={d} className="min-h-11 min-w-11" />
          </li>
        );
      })}
    </ul>
  );
}

export function AnalyticsDashboard({ posts, journalEntries }: AnalyticsDashboardProps) {
  // Integration state and the journal sync come from the shell.
  const { health, healthError, refreshHealth, sync, syncNow, sample } = useHub();

  const [drafts, setDrafts] = React.useState<Draft[] | null>(null);
  const [draftsProblem, setDraftsProblem] = React.useState<Problem | null>(null);
  const [pitches, setPitches] = React.useState<PitchSummary | null>(null);
  const [pitchesProblem, setPitchesProblem] = React.useState<Problem | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [countedAt, setCountedAt] = React.useState<Date | null>(null);

  const load = React.useCallback(
    async (withHealth: boolean) => {
      setLoading(true);
      const get = async (url: string) => {
        let res: Response;
        try {
          res = await fetch(url);
        } catch {
          throw { message: 'The Hub server did not answer.', status: null } as Problem;
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.error) throw { message: data.error || `${url} answered HTTP ${res.status}`, status: res.status } as Problem;
        return data;
      };
      await Promise.all([
        get('/api/wordpress/drafts')
          .then((d) => {
            setDrafts(d.drafts || []);
            setDraftsProblem(null);
          })
          .catch((e: Problem) => {
            setDrafts(null);
            setDraftsProblem({ message: e?.message || 'Drafts unavailable.', status: e?.status ?? null });
          }),
        get('/api/dispatch/pitches')
          .then((d) => {
            const list: any[] = d.pitches || [];
            const counts: Record<string, number> = {};
            const bySource: Record<string, number> = {};
            for (const p of list) {
              counts[p.status] = (counts[p.status] || 0) + 1;
              if (p.status === 'pending') bySource[p.source || 'Unknown'] = (bySource[p.source || 'Unknown'] || 0) + 1;
            }
            const sources = Object.entries(bySource)
              .map(([name, count]) => ({ name, count }))
              .sort((a, b) => b.count - a.count)
              .slice(0, 6);
            setPitches({ counts, sources, pitchMode: Boolean(d.pitchMode) });
            setPitchesProblem(null);
          })
          .catch((e: Problem) => {
            setPitches(null);
            setPitchesProblem({ message: e?.message || 'Pitch inbox unavailable.', status: e?.status ?? null });
          }),
        // The shell already asked for the health on load. Ask again on a refresh.
        withHealth ? refreshHealth() : Promise.resolve(),
      ]);
      setCountedAt(new Date());
      setLoading(false);
    },
    [refreshHealth],
  );

  React.useEffect(() => {
    load(false);
  }, [load]);

  // ── Published output, from the posts synced off the live site ──────────
  // Bundled sample entries have no wp- id, so they are never counted.
  const synced = React.useMemo(() => journalEntries.filter(isSynced), [journalEntries]);
  const now = Date.now();
  const last30 = synced.filter((e) => {
    const t = publishedAt(e);
    return t > 0 && now - t < 30 * DAY;
  });
  const reviews30 = last30.filter(isReview).length;
  const dispatches30 = last30.length - reviews30;

  const weeks: WeekRow[] = React.useMemo(() => {
    const thisWeek = weekStart(new Date());
    const rows = Array.from({ length: WEEKS }, (_, i) => {
      // Step by calendar days, so each start stays on a Monday at midnight.
      const start = new Date(thisWeek);
      start.setDate(start.getDate() - (WEEKS - 1 - i) * 7);
      return { start, label: weekLabel(start), reviews: 0, dispatches: 0 };
    });
    for (const e of synced) {
      const t = publishedAt(e);
      if (!t) continue;
      // Round, not floor: a week with a clock change is an hour short or long.
      const idx = Math.round((weekStart(new Date(t)).getTime() - rows[0].start.getTime()) / (7 * DAY));
      if (idx < 0 || idx >= rows.length) continue;
      if (isReview(e)) rows[idx].reviews++;
      else rows[idx].dispatches++;
    }
    return rows;
  }, [synced]);
  const windowTotal = weeks.reduce((n, w) => n + w.reviews + w.dispatches, 0);

  // The site sync returns only the newest posts of each type. A type that
  // came back as a full page may have older posts the Hub did not get, so
  // the weeks before its oldest post can be short. Say so under the chart
  // and do not let a low column lie.
  const cut = React.useMemo(() => {
    const byType = new Map<string, { count: number; oldest: number }>();
    for (const e of synced) {
      const t = publishedAt(e);
      if (!t) continue;
      const type = sitePostType(e) || 'post';
      const seen = byType.get(type);
      if (!seen) byType.set(type, { count: 1, oldest: t });
      else {
        seen.count++;
        if (t < seen.oldest) seen.oldest = t;
      }
    }
    const all = Array.from(byType, ([type, v]) => ({ type, ...v }));
    if (all.length === 0) return null;
    const full = all.filter((t) => t.count >= SYNC_PAGE);
    // No full page: fall back to the oldest post of all.
    const pick = full.length ? full.reduce((a, b) => (b.oldest > a.oldest ? b : a)) : all.reduce((a, b) => (b.oldest < a.oldest ? b : a));
    return { at: pick.oldest, type: full.length ? pick.type : null };
  }, [synced]);
  const windowIncomplete = cut !== null && cut.at > weeks[0].start.getTime();

  // ── The local queue. Sample posts are not counted. ─────────────────────
  const realPosts = posts.filter((p) => !isSampleId(p.id));
  const postsAreSampleOnly = realPosts.length === 0 && posts.length > 0;
  const queued = realPosts.filter((p) => p.status === 'scheduled' || p.status === 'queued').length;
  const publishedLocal = realPosts.filter((p) => p.status === 'published').length;

  // ── Pitches ────────────────────────────────────────────────────────────
  const pending = pitches?.counts.pending || 0;
  const approved = pitches?.counts.approved || 0;
  const written = pitches?.counts.written || 0;
  const passed = pitches?.counts.passed || 0;
  const funnelMax = Math.max(1, pending, approved, written, passed);

  // ── Senders ────────────────────────────────────────────────────────────
  const site = health?.integrations?.wordpressSite || null;
  const typefullyOn = Boolean(health?.integrations?.typefullyKey);
  const bufferOn = Boolean(health?.integrations?.bufferKey);
  const dispatchCount = Number(typefullyOn) + Number(bufferOn);

  const hasSynced = synced.length > 0;
  // The gold leaf is for real totals. With nothing counted it stays away.
  const hasTotals = hasSynced || drafts !== null || pitches !== null;

  const doors: GoldLeafDoor[] = [
    {
      value: hasSynced ? last30.length : null,
      label: 'Published · 30 days',
      detail: hasSynced
        ? `${plural(reviews30, 'review', 'reviews')}, ${plural(dispatches30, 'dispatch', 'dispatches')}.`
        : 'Sync the journal from the site first.',
      verb: 'See the weeks',
      onClick: () => scrollToSection(SECTION.weeks),
    },
    {
      value: drafts ? drafts.length : null,
      label: 'Awaiting review',
      detail: drafts ? 'Site drafts from Dispatch and Claude.' : shortReason(draftsProblem),
      verb: 'See the drafts',
      onClick: () => scrollToSection(SECTION.drafts),
    },
    {
      value: pitches ? pending : null,
      label: 'Pitches waiting',
      detail: pitches ? `${written} written, ${passed} passed. Pitch mode ${pitches.pitchMode ? 'on' : 'off'}.` : shortReason(pitchesProblem),
      verb: 'See the funnel',
      onClick: () => scrollToSection(SECTION.pitches),
    },
    {
      value: health ? `${dispatchCount} of 2` : null,
      label: 'Senders connected',
      detail: health
        ? `Typefully ${typefullyOn ? 'on' : 'off'}, Buffer ${bufferOn ? 'on' : 'off'}.`
        : healthError
          ? 'The Hub server does not answer.'
          : 'Asking the Hub server.',
    },
  ];

  const draftsFailure = failureKind(draftsProblem?.status ?? null);
  const pitchesFailure = failureKind(pitchesProblem?.status ?? null);

  return (
    <div className="animate-rise">
      <ScreenTitle
        rule={false}
        label={site ? `Stats · ${site}` : 'Stats'}
        title="The Stats"
        em={
          <>
            counted<span className="max-sm:hidden">, not guessed</span>
          </>
        }
        counts={[
          { value: hasSynced ? synced.length : null, label: synced.length === 1 ? 'site post synced' : 'site posts synced' },
          { value: hasSynced ? windowTotal : null, label: `live in ${WEEKS} weeks` },
        ]}
        lede={`What ${site || 'the site'} published, and what waits in the Dispatch pipeline. A number the Hub cannot count shows a dash and the reason.`}
        actions={
          <Button loading={loading} loadingLabel="Counting" icon={<RefreshCw aria-hidden className="w-4 h-4" />} onClick={() => load(true)}>
            Count again
          </Button>
        }
      />

      {hasTotals && <GoldLeaf className="mt-5" label={countedAt ? `Counted ${formatClock(countedAt)}` : 'Counting'} doors={doors} />}

      <div className="mt-section space-y-section">
        <Panel
          id={SECTION.weeks}
          className={SECTION_ANCHOR}
          label="Published on the site"
          title="Per week"
          note={`Reviews and dispatches that went live on ${site || 'the site'} in the last ${WEEKS} weeks.`}
        >
          {!hasSynced ? (
            <EmptyState
              compact
              label="Not synced"
              title="No site posts to count yet."
              action={
                sample.any ? undefined : (
                  <Button size="sm" loading={sync.state === 'syncing'} loadingLabel="Syncing" onClick={() => syncNow().catch(() => {})}>
                    Sync with the site
                  </Button>
                )
              }
            >
              <p>The chart counts the posts synced from {site || 'the site'}. Sync with the site first.</p>
              {sync.state === 'failed' && sync.error && <p className="text-bad">The last sync failed: {sync.error}</p>}
            </EmptyState>
          ) : (
            <div className="grid gap-x-10 gap-y-6 lg:grid-cols-12">
              <figure className="min-w-0 lg:col-span-8">
                <ul className="flex flex-wrap gap-x-5 gap-y-1 mb-3">
                  {SERIES.map((s) => (
                    <li key={s.id} className="inline-flex items-center gap-2 t-label text-ink">
                      <SeriesKey id={s.id} />
                      {s.name}
                    </li>
                  ))}
                </ul>
                <div
                  role="img"
                  aria-label={`Column chart: posts published per week for ${WEEKS} weeks. ${windowTotal} in all. The table has every number.`}
                  className="h-60 sm:h-72 w-full"
                >
                  <WeekChart weeks={weeks} />
                </div>
                {windowIncomplete && cut && (
                  <figcaption className="t-meta text-muted mt-3 max-w-[70ch]">
                    The site sync returns only the newest posts of each type. The oldest {cut.type ? TYPE_NOUN[cut.type] || cut.type : 'post'} it
                    returned is from {weekLabel(new Date(cut.at))}. That week and the weeks before it can look lower than they were.
                  </figcaption>
                )}
              </figure>
              <div className="min-w-0 lg:col-span-4">
                <WeekTable weeks={weeks} />
              </div>
            </div>
          )}
        </Panel>

        <div className="grid gap-x-10 gap-y-section lg:grid-cols-12">
          <Panel
            id={SECTION.drafts}
            className={cx(SECTION_ANCHOR, 'lg:col-span-7')}
            label="Site drafts"
            title="Latest drafts"
            count={drafts ? drafts.length : null}
            note="Newest first. Open one on the site to review and publish it."
          >
            {draftsProblem && (
              <EmptyState compact tone={draftsFailure.tone} label={draftsFailure.label} title="The drafts did not load.">
                <p>
                  <EnvText text={draftsProblem.message} />
                </p>
              </EmptyState>
            )}
            {drafts === null && !draftsProblem && <StatusLine tone="busy" word="Loading" detail="Asking the site for drafts." live />}
            {drafts !== null && (
              <>
                {drafts.length === 0 ? (
                  <EmptyState compact label="No drafts" title="Nothing waiting.">
                    <p>The next approved pitch lands here.</p>
                  </EmptyState>
                ) : (
                  <>
                    <div className="hidden md:block">
                      <DataTable
                        dense
                        caption="The newest drafts on the site"
                        columns={draftColumns}
                        rows={drafts.slice(0, DRAFTS_SHOWN)}
                        rowKey={(d) => `${d.postType}-${d.id}`}
                      />
                    </div>
                    <div className="md:hidden">
                      <DraftRows drafts={drafts.slice(0, DRAFTS_SHOWN)} />
                    </div>
                  </>
                )}
                {drafts.length > DRAFTS_SHOWN && (
                  <p className="t-meta text-muted mt-3">
                    The newest {DRAFTS_SHOWN} of {drafts.length}.
                  </p>
                )}
              </>
            )}
          </Panel>

          <Panel
            id={SECTION.pitches}
            className={cx(SECTION_ANCHOR, 'lg:col-span-5')}
            label="From Dispatch"
            title="Pitch funnel"
            note="Where the stories that Dispatch found stand right now."
          >
            {pitchesProblem && (
              <EmptyState compact tone={pitchesFailure.tone} label={pitchesFailure.label} title="Pitch gate not reachable.">
                <p>
                  <EnvText text={pitchesProblem.message} />
                </p>
              </EmptyState>
            )}
            {pitches === null && !pitchesProblem && <StatusLine tone="busy" word="Loading" detail="Asking the site for pitches." live />}
            {pitches !== null && (
              <>
                <ul className="border-t border-rule">
                  <FunnelRow label="Waiting on you" count={pending} max={funnelMax} />
                  <FunnelRow label="With the writer" count={approved} max={funnelMax} />
                  <FunnelRow label="Drafted" count={written} max={funnelMax} />
                  <FunnelRow label="Passed" count={passed} max={funnelMax} />
                </ul>
                <StatusLine
                  className="mt-3"
                  tone={pitches.pitchMode ? 'ok' : 'idle'}
                  word={pitches.pitchMode ? 'Pitch mode on' : 'Pitch mode off'}
                  detail={pitches.pitchMode ? 'Dispatch files pitches and waits for your call.' : 'Dispatch writes drafts without a pitch.'}
                />
                {pitches.sources.length > 0 && (
                  <div className="mt-5">
                    <p className="t-label text-gold mb-1">Waiting, by outlet</p>
                    <BillingRow stacked size="sm" items={pitches.sources.map((s) => ({ role: s.name, value: s.count }))} />
                  </div>
                )}
              </>
            )}
          </Panel>
        </div>

        <Panel label="Not measured here" title="Social reach">
          <div className="grid gap-x-10 gap-y-4 lg:grid-cols-12">
            <p className="t-body text-muted max-w-[70ch] lg:col-span-7">
              Followers, likes and reach are not connected. Typefully and Buffer do not report analytics to the Hub on the plans in use, and the
              Hub never shows a number it did not count. Read reach in each app's own dashboard.
            </p>
            <div className="lg:col-span-5">
              <p className="t-label text-gold mb-1">The queue in this browser</p>
              {postsAreSampleOnly ? (
                <StatusLine tone="idle" word="Not counted" detail="Only sample posts are on screen." />
              ) : (
                <BillingRow
                  stacked
                  size="sm"
                  items={[
                    { role: 'Queued or scheduled', value: queued },
                    { role: 'Marked published', value: publishedLocal },
                  ]}
                />
              )}
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
