import React from 'react';
import { ArrowUpRight, Check, MessageSquarePlus, PenLine, RefreshCw, Send, Sparkles, Square, X } from 'lucide-react';
import { timeAgo } from './newsreel/wire';
import { useHubHealth } from '../data/hub';
import { Button, Chip, EmptyState, Field, Panel, Stamp, StatusLine, Tag, cx } from './ui';
import type { StatusTone } from './ui';
import { Switch } from './ui/Switch';
import { EnvText, SECTION_ANCHOR, failureKind, plural } from './desk/parts';

// Shapes mirror GET /api/dispatch/pitches (Lunara Dispatch 3.3.0 pitch gate),
// plus the hub's own `rank` (POST /api/dispatch/pitches/rank — a derived
// score cached locally; the pitch store itself lives on the site).
interface PitchRank {
  score: number;
  why: string;
  rankedAt: string;
  provider: string;
}

interface Pitch {
  id: string;
  status: 'pending' | 'approved' | 'written' | 'passed' | 'skipped';
  title: string;
  url: string;
  source: string;
  summary: string;
  image_url: string;
  published_at: string;
  angle: string;
  created_at: string;
  decided_at: string;
  note: string;
  postEditUrls: string[];
  rank: PitchRank | null;
}

type Call = 'write' | 'pass';
type View = 'all' | 'top' | 'stale';

// What the Desk shows beside its title. `pending` is null until the site
// answers, and when it cannot: the Desk then shows no count.
export interface PitchSummary {
  pending: number | null;
}

interface PitchInboxProps {
  /** Anchor id, so a door on the Desk can scroll here. */
  id?: string;
  /** Tells the Desk how many pitches wait. */
  onSummary?: (summary: PitchSummary) => void;
}

// The result line under the list: a state word and a plain sentence.
interface Flash {
  tone: StatusTone;
  word: string;
  text: string;
}

// The site stores GMT as "Y-m-d H:i:s"; feeds send ISO.
const isoish = (value: string) => (!value ? null : value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);
const stamp = (p: Pitch) => Date.parse(isoish(p.published_at) || isoish(p.created_at) || '') || 0;

// "3h ago", "just now".
const ago = (iso: string | null) => {
  const t = timeAgo(iso);
  return !t || t === 'just now' ? t : `${t} ago`;
};

// The site sends titles and summaries HTML-escaped (&#039;, &amp;).
const decodeEntities = (text: string) => {
  if (!text || !text.includes('&')) return text || '';
  const t = document.createElement('textarea');
  t.innerHTML = text;
  return t.value;
};

const STALE_DAYS = 7;
const TOP_SCORE = 70;
const PAGE = 40;
// The site's decide route takes at most 50 ids per call.
const DECIDE_CHUNK = 50;
const ANGLE_MAX = 600;

const STATUS_LABEL: Record<Pitch['status'], string> = {
  pending: 'Waiting on you',
  approved: 'With the writer',
  written: 'Drafted',
  passed: 'Passed',
  skipped: 'Dispatch skipped it',
};

// Write it and Pass are toggles. The pressed one is filled: gold for a
// story that goes to the writer, grey for a pass. The word says which.
function CallButton({
  tone,
  pressed,
  onClick,
  icon,
  children,
}: {
  tone: Call;
  pressed: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cx(
        'flex-1 inline-flex items-center justify-center gap-1.5 min-h-9 pointer-coarse:min-h-11 px-3 border',
        'font-label uppercase tracking-label text-sm leading-none whitespace-nowrap select-none',
        'transition-[background-color,border-color,color] duration-150',
        tone === 'write'
          ? pressed
            ? 'bg-gold border-gold text-ground'
            : 'border-gold/60 text-gold hover:border-gold hover:bg-gold/10'
          : pressed
            ? 'bg-muted border-muted text-ground'
            : 'border-rule-strong text-ink hover:border-ink/60 hover:bg-raised',
      )}
    >
      {icon}
      {children}
    </button>
  );
}

// Dispatch finds the stories; Dalton decides which become site drafts.
// Nothing here writes or publishes by itself — "Write it" hands the pitch to
// Dispatch, which drafts it (never publishes) into Awaiting Review below.
// "Rank" asks the model to read the backlog in Dalton's voice and score it,
// so a 400-pitch week sorts itself into the few worth his time.
export function PitchInbox({ id, onSummary }: PitchInboxProps) {
  const [pitches, setPitches] = React.useState<Pitch[] | null>(null);
  const [pitchMode, setPitchMode] = React.useState<boolean | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [errorStatus, setErrorStatus] = React.useState<number | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [calls, setCalls] = React.useState<Record<string, Call>>({});
  const [angles, setAngles] = React.useState<Record<string, string>>({});
  const [angleOpen, setAngleOpen] = React.useState<Record<string, boolean>>({});
  const [sending, setSending] = React.useState<string | null>(null);
  const [flash, setFlash] = React.useState<Flash | null>(null);
  const [modeBusy, setModeBusy] = React.useState(false);
  const [showHistory, setShowHistory] = React.useState(false);
  const [view, setView] = React.useState<View>('all');
  const [shown, setShown] = React.useState(PAGE);
  const [ranking, setRanking] = React.useState<{ scored: number; left: number | null } | null>(null);
  const stopRanking = React.useRef(false);

  // The model that would rank, from GET /api/health. Ranking never uses templates.
  const { health } = useHubHealth();
  const rankModel = health?.aiProviderOrder?.find((p) => p !== 'template');
  const rankModelName = rankModel === 'claude' ? 'Claude' : rankModel === 'gemini' ? 'Gemini' : null;

  const load = React.useCallback(async () => {
    setLoading(true);
    let status: number | null = null;
    try {
      const res = await fetch('/api/dispatch/pitches');
      status = res.status;
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || `Pitches unavailable (HTTP ${res.status})`);
      setPitches(data.pitches || []);
      setPitchMode(Boolean(data.pitchMode));
      setError(null);
      setErrorStatus(null);
    } catch (err: any) {
      setError(err.message || 'Pitches unavailable');
      setErrorStatus(status);
      setPitches(null);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const now = Date.now();
  const staleBefore = now - STALE_DAYS * 24 * 60 * 60 * 1000;
  const pending = React.useMemo(() => {
    const list = (pitches || []).filter((p) => p.status === 'pending');
    // Ranked first, best score up; ties and unranked by freshness.
    return list.sort((a, b) => {
      const ra = a.rank ? a.rank.score : -1;
      const rb = b.rank ? b.rank.score : -1;
      if (ra !== rb) return rb - ra;
      return stamp(b) - stamp(a);
    });
  }, [pitches]);
  const history = (pitches || []).filter((p) => p.status !== 'pending');
  const inFlight = history.filter((p) => p.status === 'approved').length;
  const ranked = pending.filter((p) => p.rank).length;
  const topPicks = pending.filter((p) => p.rank && p.rank.score >= TOP_SCORE);
  const stale = pending.filter((p) => stamp(p) && stamp(p) < staleBefore);

  const visible = view === 'top' ? topPicks : view === 'stale' ? stale : pending;
  const page = visible.slice(0, shown);

  const chosen = pending.filter((p) => calls[p.id]);
  const writeCount = chosen.filter((p) => calls[p.id] === 'write').length;

  React.useEffect(() => {
    setShown(PAGE);
  }, [view]);

  // The Desk title shows the count. No count while the site has not answered.
  const pendingCount = pitches === null ? null : pending.length;
  React.useEffect(() => {
    onSummary?.({ pending: pendingCount });
  }, [onSummary, pendingCount]);

  const toggle = (pitchId: string, call: Call) =>
    setCalls((c) => {
      const next = { ...c };
      if (next[pitchId] === call) delete next[pitchId];
      else next[pitchId] = call;
      return next;
    });

  // Mark a set of pitches as passes without touching calls already made.
  const passAll = (list: Pitch[]) =>
    setCalls((c) => ({ ...Object.fromEntries(list.map((p) => [p.id, 'pass' as Call])), ...c }));

  const send = async () => {
    if (!chosen.length || sending) return;
    setFlash(null);
    try {
      const write = chosen.filter((p) => calls[p.id] === 'write').map((p) => p.id);
      const pass = chosen.filter((p) => calls[p.id] === 'pass').map((p) => p.id);
      // The site takes 50 ids per call — one round trip per chunk, writes first
      // so the writer starts on the real picks before the passes clear.
      const batches: Array<{ write: string[]; pass: string[] }> = [];
      for (let i = 0; i < write.length; i += DECIDE_CHUNK) batches.push({ write: write.slice(i, i + DECIDE_CHUNK), pass: [] });
      for (let i = 0; i < pass.length; i += DECIDE_CHUNK) batches.push({ write: [], pass: pass.slice(i, i + DECIDE_CHUNK) });
      let approved = 0;
      let passed = 0;
      let writer: any = null;
      for (let i = 0; i < batches.length; i++) {
        setSending(batches.length > 1 ? `Sending ${i + 1} of ${batches.length}…` : 'Sending…');
        const res = await fetch('/api/dispatch/pitches/decide', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...batches[i], angles }),
        });
        const data = await res.json();
        if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
        approved += data.approved || 0;
        passed += data.passed || 0;
        if (data.writer) writer = data.writer;
      }
      const parts: string[] = [];
      if (approved) parts.push(`${approved} going to the writer. Drafts land in Awaiting review in a few minutes.`);
      if (passed) parts.push(`${passed} passed.`);
      const writerIdle = Boolean(approved && writer && writer.queued === false && !writer.running);
      if (writerIdle) {
        parts.push(`The writer did not start (${writer.message || 'unknown reason'}). The next scheduled run picks them up.`);
      }
      setFlash(
        parts.length
          ? { tone: writerIdle ? 'warn' : 'ok', word: 'Sent', text: parts.join(' ') }
          : { tone: 'idle', word: 'No change', text: 'Those pitches were already decided.' },
      );
      setCalls({});
      setAngles({});
      setAngleOpen({});
      await load();
    } catch (err: any) {
      setFlash({ tone: 'error', word: 'Not sent', text: err.message || 'The site did not take the calls.' });
    } finally {
      setSending(null);
    }
  };

  // Score the backlog batch by batch until nothing pending is unranked (or
  // Dalton hits stop). Each batch is one model call; the list re-sorts as
  // scores land.
  const rank = async () => {
    if (ranking) return;
    stopRanking.current = false;
    setFlash(null);
    let scored = 0;
    setRanking({ scored, left: null });
    try {
      for (;;) {
        const res = await fetch('/api/dispatch/pitches/rank', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        });
        const data = await res.json();
        if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
        scored += data.ranked || 0;
        setRanking({ scored, left: data.remaining || 0 });
        await load();
        if (!data.remaining || stopRanking.current) break;
      }
      setFlash(
        scored
          ? { tone: 'ok', word: 'Ranked', text: `${plural(scored, 'pitch', 'pitches')} scored. Top picks are at the top. The rest can go.` }
          : { tone: 'idle', word: 'No change', text: 'Everything pending is already scored.' },
      );
      if (scored) setView('top');
    } catch (err: any) {
      setFlash({ tone: 'error', word: 'Not ranked', text: err.message || 'Ranking failed.' });
    } finally {
      setRanking(null);
    }
  };

  const setMode = async (enabled: boolean) => {
    setModeBusy(true);
    try {
      const res = await fetch('/api/dispatch/pitch-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
      setPitchMode(Boolean(data.pitchMode));
    } catch (err: any) {
      setFlash({ tone: 'error', word: 'Not changed', text: err.message || 'Could not change pitch mode.' });
    } finally {
      setModeBusy(false);
    }
  };

  const failure = failureKind(errorStatus);
  const unranked = pending.length - ranked;

  return (
    <Panel
      id={id}
      className={SECTION_ANCHOR}
      label="From Dispatch"
      title="Pitches"
      count={pendingCount}
      note="Dispatch finds the stories. You decide which become site drafts."
      actions={
        <>
          {pitchMode !== null && (
            <Switch
              label="Pitch mode"
              checked={pitchMode}
              disabled={modeBusy}
              onChange={setMode}
              title={pitchMode ? 'Dispatch waits for your call before it writes anything' : 'Dispatch writes drafts on its own'}
            />
          )}
          <Button
            variant="plain"
            size="sm"
            iconOnly
            loading={loading}
            onClick={load}
            aria-label="Refresh pitches"
            title="Refresh pitches"
            icon={<RefreshCw aria-hidden className="w-4 h-4" />}
          />
        </>
      }
    >
      <div className="space-y-4">
        {error && (
          <EmptyState compact tone={failure.tone} label={failure.label} title="The pitch inbox did not load.">
            <p>
              <EnvText text={error} />
            </p>
          </EmptyState>
        )}

        {pitches === null && !error && <StatusLine tone="busy" word="Loading" detail="Asking the site for pitches." live />}

        {pitches !== null && pitchMode === false && pending.length === 0 && (
          <EmptyState compact label="Pitch mode is off" title="Dispatch writes without asking.">
            <p>
              Dispatch writes drafts straight from the feeds. Turn pitch mode on and each run files its finds here first. Only the
              ones you pick get written.
            </p>
          </EmptyState>
        )}
        {pitches !== null && pitchMode && pending.length === 0 && (
          <EmptyState compact label="No pitches" title="Nothing is waiting.">
            <p>
              The next Dispatch run files what it finds here.
              {inFlight > 0 && ` ${inFlight} approved ${inFlight === 1 ? 'pitch is' : 'pitches are'} with the writer.`}
            </p>
          </EmptyState>
        )}

        {pending.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Pitch views">
              <Chip size="sm" selected={view === 'all'} count={pending.length} onClick={() => setView('all')}>
                All
              </Chip>
              <Chip
                size="sm"
                selected={view === 'top'}
                count={ranked ? topPicks.length : null}
                disabled={!ranked}
                onClick={() => setView('top')}
                title={ranked ? `Scored ${TOP_SCORE} or higher` : 'Rank first'}
              >
                Top picks
              </Chip>
              <Chip
                size="sm"
                selected={view === 'stale'}
                count={stale.length}
                disabled={!stale.length}
                onClick={() => setView('stale')}
                title={`Older than ${STALE_DAYS} days`}
              >
                Stale
              </Chip>
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-2">
              {ranking ? (
                <>
                  <StatusLine
                    as="span"
                    tone="busy"
                    word="Ranking"
                    detail={`${ranking.scored} scored${ranking.left !== null ? `, ${ranking.left} left` : ''}`}
                    live
                  />
                  <Button
                    variant="plain"
                    size="sm"
                    onClick={() => (stopRanking.current = true)}
                    icon={<Square aria-hidden className="w-3 h-3 fill-current" />}
                    title="Stop after the batch that is running"
                  >
                    Stop
                  </Button>
                </>
              ) : (
                <Button
                  size="sm"
                  onClick={rank}
                  disabled={unranked === 0}
                  icon={<Sparkles aria-hidden className="w-4 h-4" />}
                  title={
                    unranked === 0
                      ? 'Every pending pitch is scored'
                      : rankModelName
                        ? `${rankModelName} reads each pitch in your voice, scores it and says why`
                        : 'Ranking needs Claude or Gemini'
                  }
                >
                  {ranked ? `Rank ${unranked} new` : rankModelName ? `Rank with ${rankModelName}` : 'Rank the pitches'}
                </Button>
              )}
            </div>
          </div>
        )}

        {pending.length > 0 && visible.length === 0 && (
          <p className="t-body text-muted">
            {view === 'top' ? `Nothing scored ${TOP_SCORE} or higher yet.` : `Nothing older than ${STALE_DAYS} days.`}
          </p>
        )}

        {page.length > 0 && (
          <div>
            <ul className="border-t border-rule-strong">
              {page.map((p) => {
                const call = calls[p.id];
                const when = ago(isoish(p.published_at) || isoish(p.created_at));
                const title = decodeEntities(p.title);
                // The last word holds the arrow, so the arrow never wraps alone.
                const cut = title.lastIndexOf(' ');
                const lastWord = title.slice(cut + 1);
                const keepArrow = lastWord.length <= 24;
                const titleHead = keepArrow ? title.slice(0, cut + 1) : `${title} `;
                const hasAngle = Boolean(angles[p.id]);
                return (
                  <li key={p.id} className="relative border-b border-rule py-3 grid gap-x-5 gap-y-3 sm:grid-cols-[minmax(0,1fr)_11rem]">
                    {/* The gold bar in the margin marks a story that goes to the writer. */}
                    {call === 'write' && <span aria-hidden className="absolute -left-2.5 top-0 bottom-0 w-[3px] bg-gold" />}

                    <div className={cx('min-w-0 flex gap-3 transition-opacity duration-150', call === 'pass' && 'opacity-50')}>
                      {ranked > 0 && (
                        <div className="w-9 shrink-0 pt-0.5">
                          {p.rank && (
                            <span title={`Scored by ${p.rank.provider} ${ago(p.rank.rankedAt)}. A model's estimate, out of 100.`}>
                              <Stamp
                                value={p.rank.score}
                                size="row"
                                variant="outline"
                                srLabel={`Rank ${p.rank.score} out of 100, an estimate by ${p.rank.provider}`}
                              />
                            </span>
                          )}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 t-label">
                          {p.source && <span className="text-gold">{p.source}</span>}
                          {when && <span className="text-muted">{when}</span>}
                          {p.rank && p.rank.score >= TOP_SCORE && <Tag tone="gold">Top pick</Tag>}
                        </p>
                        <h3 className="mt-1 t-subhead text-ink">
                          <a
                            href={p.url}
                            target="_blank"
                            rel="noreferrer"
                            className="block hover:text-gold-light transition-colors duration-150 pointer-coarse:py-3 pointer-coarse:-my-3"
                          >
                            {titleHead}
                            <span className="whitespace-nowrap">
                              {keepArrow && lastWord}
                              <ArrowUpRight aria-hidden className="inline-block w-3.5 h-3.5 ml-1 -mt-1 text-faint" />
                            </span>
                            <span className="sr-only"> (opens the source)</span>
                          </a>
                        </h3>
                        {p.rank?.why && (
                          <p className="mt-1 t-meta italic text-gold-light">
                            <span className="t-label-sm not-italic text-muted mr-1.5">Why</span>
                            {p.rank.why}
                          </p>
                        )}
                        {p.summary && <p className="mt-1 t-meta text-muted line-clamp-2">{decodeEntities(p.summary)}</p>}
                      </div>
                      {p.image_url && (
                        <img
                          src={p.image_url}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')}
                          className="max-sm:hidden w-24 h-16 object-cover shrink-0 mt-0.5"
                        />
                      )}
                    </div>

                    <div className="flex sm:flex-col gap-1.5 sm:self-start">
                      <div className="flex flex-[2] sm:flex-none gap-1.5">
                        <CallButton tone="write" pressed={call === 'write'} onClick={() => toggle(p.id, 'write')} icon={<PenLine aria-hidden className="w-3.5 h-3.5" />}>
                          Write it
                        </CallButton>
                        <CallButton tone="pass" pressed={call === 'pass'} onClick={() => toggle(p.id, 'pass')} icon={<X aria-hidden className="w-3.5 h-3.5" />}>
                          Pass
                        </CallButton>
                      </div>
                      <Button
                        variant={hasAngle ? 'outline' : 'plain'}
                        size="sm"
                        className="flex-1 sm:flex-none sm:w-full max-sm:px-2"
                        aria-expanded={Boolean(angleOpen[p.id])}
                        onClick={() => {
                          setAngleOpen((o) => ({ ...o, [p.id]: !o[p.id] }));
                          if (!calls[p.id]) toggle(p.id, 'write');
                        }}
                        icon={<MessageSquarePlus aria-hidden className="w-3.5 h-3.5" />}
                      >
                        {hasAngle ? 'Angle added' : 'Add angle'}
                      </Button>
                    </div>

                    {angleOpen[p.id] && (
                      <Field
                        as="textarea"
                        className="sm:col-span-2"
                        label="Your angle for the writer"
                        counter={`${(angles[p.id] || '').length} / ${ANGLE_MAX}`}
                        value={angles[p.id] || ''}
                        onChange={(e) => setAngles((a) => ({ ...a, [p.id]: e.target.value }))}
                        rows={2}
                        maxLength={ANGLE_MAX}
                        autoFocus
                        placeholder="What is the real story here?"
                        aria-label={`Angle for ${title}`}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
            {visible.length > shown && (
              <Button variant="plain" block className="mt-3" onClick={() => setShown((s) => s + PAGE)}>
                Show {Math.min(PAGE, visible.length - shown)} more of {visible.length - shown} left
              </Button>
            )}
          </div>
        )}

        {/* The calls go out together. The bar stays in reach above the phone tab bar. */}
        {pending.length > 0 && (
          <div className="sticky z-10 bottom-[calc(var(--hub-tabbar)+0.5rem)] flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-surface border border-rule-gold shadow-lift px-3 py-2">
            <p className="t-body text-ink" role="status">
              {sending
                ? sending
                : chosen.length
                  ? `${writeCount} to write · ${chosen.length - writeCount} to pass`
                  : `${pending.length} waiting. Pick Write it or Pass.`}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 max-sm:w-full">
              {stale.length > 0 && (
                <Button
                  variant="plain"
                  size="sm"
                  className="max-sm:flex-1 max-sm:px-2"
                  onClick={() => passAll(stale)}
                  disabled={Boolean(sending) || stale.every((p) => calls[p.id])}
                  title={`Pass everything older than ${STALE_DAYS} days that you have not marked`}
                >
                  Pass stale ({stale.filter((p) => !calls[p.id]).length})
                </Button>
              )}
              <Button
                variant="plain"
                size="sm"
                className="max-sm:flex-1 max-sm:px-2"
                onClick={() => passAll(view === 'all' ? pending : visible)}
                disabled={Boolean(sending) || chosen.length === pending.length}
                title={view === 'all' ? 'Mark every undecided pitch as a pass' : 'Mark every undecided pitch in this view as a pass'}
              >
                Pass the rest
              </Button>
              <Button
                variant="gold"
                size="sm"
                className="max-sm:flex-1 max-sm:px-2"
                onClick={send}
                disabled={!chosen.length}
                loading={Boolean(sending)}
                icon={<Send aria-hidden className="w-4 h-4" />}
              >
                Send calls
              </Button>
            </div>
          </div>
        )}

        {flash && <StatusLine tone={flash.tone} word={flash.word} detail={<EnvText text={flash.text} />} live />}

        {history.length > 0 && (
          <div>
            <Button variant="plain" size="sm" aria-expanded={showHistory} onClick={() => setShowHistory((s) => !s)}>
              {showHistory ? 'Hide' : 'Show'} recent calls ({history.length})
            </Button>
            {showHistory && (
              <ul className="mt-3 border-t border-rule">
                {history.slice(0, 12).map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-4 py-2 border-b border-rule">
                    <div className="min-w-0">
                      <p className="t-body text-ink line-clamp-1">{decodeEntities(p.title)}</p>
                      {(p.note || p.angle) && <p className="t-meta text-muted line-clamp-1">{p.note || `Angle: ${p.angle}`}</p>}
                    </div>
                    <span className="shrink-0 pt-0.5">
                      {p.status === 'written' && p.postEditUrls[0] ? (
                        <a
                          href={p.postEditUrls[0]}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 t-label text-ok underline decoration-1 underline-offset-[3px] decoration-current/40 hover:decoration-current pointer-coarse:min-h-11"
                        >
                          <Check aria-hidden className="w-3.5 h-3.5" /> Drafted: open
                        </a>
                      ) : (
                        <Tag tone={p.status === 'approved' ? 'gold' : p.status === 'written' ? 'ok' : 'plain'}>{STATUS_LABEL[p.status]}</Tag>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}
