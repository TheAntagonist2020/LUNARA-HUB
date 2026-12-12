import React, { useEffect, useRef, useState } from 'react';
import { Check, Flame, PenLine, RefreshCw, Send, Undo2 } from 'lucide-react';
import { HotTake, NewsStory, Spice, WorkshopThread } from '../../types';
import { Button, Chip, Kicker, LetterBoard, LetterBoardText, Panel, StatusLine, cx, fieldControlClass } from '../ui';

export const EMPTY_THREAD: WorkshopThread = { messages: [], versions: [] };

// One-tap notes for the edits that come up most.
const QUICK_NOTES = [
  'Punchier',
  'More specific',
  'Less snark, more love',
  'Find a different angle',
  'Sounds like a press release',
  'Shorter post',
];

const SPICES: Array<{ id: Spice; label: string }> = [
  { id: 'mild', label: 'Mild' },
  { id: 'hot', label: 'Hot' },
  { id: 'scorching', label: 'Scorching' },
];

const PROVIDER_LABEL: Record<HotTake['provider'], string> = {
  claude: 'Written by Claude',
  gemini: 'Written by Gemini',
  template: 'No model reachable',
};

// The note the Workshop adds to the thread when the owner edits by hand.
const HAND_EDIT_NOTE = '(Edited the take by hand)';

// A quiet button on the letter board. The Button primitive has no quiet
// look for a light surface yet (asked for in hub-requests.md).
const boardQuietButton =
  'inline-flex items-center justify-center gap-2 min-h-9 pointer-coarse:min-h-11 px-3 border border-ground/45 text-ground ' +
  'font-label uppercase tracking-label text-sm leading-none whitespace-nowrap select-none ' +
  'transition-[background-color,border-color,opacity,transform] duration-150 hover:border-ground hover:bg-ground/10 active:translate-y-px ' +
  'disabled:opacity-45 disabled:pointer-events-none';

interface TakeWorkshopProps {
  story: NewsStory;
  take: HotTake | null;
  takeLoading: boolean;
  takeError: string | null;
  spice: Spice;
  onSpice: (spice: Spice) => void;
  onGetTake: (regenerate?: boolean) => void;
  thread: WorkshopThread;
  onThread: (update: (thread: WorkshopThread) => WorkshopThread) => void;
  onTake: (take: HotTake) => void;
}

// The take and its workshop. The take sits on the letter board: it is the
// one thing the owner writes here. Dalton and Claude hone it together:
// notes in, revisions back. Every revision replaces the draft the dispatch
// panel uses. Undo steps back through earlier versions.
export function TakeWorkshop({
  story,
  take,
  takeLoading,
  takeError,
  spice,
  onSpice,
  onGetTake,
  thread,
  onThread,
  onTake,
}: TakeWorkshopProps) {
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setNote('');
    setError(null);
    setEditing(false);
  }, [story.id]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' });
  }, [thread.messages.length, sending]);

  const base = (): HotTake =>
    take || { summary: story.summary, take: '', post: '', hashtags: [], provider: 'claude', spice };

  const pushVersion = () => {
    if (take?.take) onThread((t) => ({ ...t, versions: [...t.versions.slice(-19), { take: take.take, post: take.post }] }));
  };

  const send = async (text: string) => {
    const clean = text.trim();
    if (!clean || sending) return;
    const messages = [...thread.messages, { role: 'dalton' as const, text: clean }];
    onThread((t) => ({ ...t, messages: [...t.messages, { role: 'dalton', text: clean }] }));
    setNote('');
    setError(null);
    setSending(true);
    try {
      const res = await fetch('/api/news/refine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: story.id,
          story: { title: story.title, source: story.source, summary: story.summary, category: story.category, film: story.film },
          current: { take: take?.take || '', post: take?.post || '' },
          messages,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
      pushVersion();
      onTake({ ...base(), take: data.take, post: data.post, provider: data.provider });
      onThread((t) => ({ ...t, messages: [...t.messages, { role: 'claude', text: data.reply || 'Revised.' }] }));
    } catch (err: any) {
      setError(err.message || 'Claude did not answer.');
    } finally {
      setSending(false);
    }
  };

  const undo = () => {
    const last = thread.versions[thread.versions.length - 1];
    if (!last) return;
    onThread((t) => ({ ...t, versions: t.versions.slice(0, -1) }));
    onTake({ ...base(), take: last.take, post: last.post });
  };

  const saveEdit = () => {
    const text = draft.trim();
    if (text && text !== take?.take) {
      pushVersion();
      onTake({ ...base(), take: text });
      onThread((t) => ({ ...t, messages: [...t.messages, { role: 'dalton', text: `${HAND_EDIT_NOTE} ${text}` }] }));
    }
    setEditing(false);
  };

  const retryLastNote = () => {
    const lastNote = [...thread.messages].reverse().find((m) => m.role === 'dalton');
    if (lastNote) {
      onThread((t) => ({ ...t, messages: t.messages.slice(0, -1) }));
      send(lastNote.text);
    }
  };

  const hasTake = Boolean(take?.take);
  const turnLabel = !take
    ? 'Get the take'
    : take.spice === spice
      ? 'Re-take'
      : `Turn it ${SPICES.findIndex((s) => s.id === spice) > SPICES.findIndex((s) => s.id === take.spice) ? 'up' : 'down'}`;
  const turnIcon = take ? <RefreshCw aria-hidden className="w-4 h-4" /> : <Flame aria-hidden className="w-4 h-4" />;
  const turn = () => onGetTake(Boolean(take && take.spice === spice));

  // The last word on the take was the owner's own: say so, not "Written by Claude".
  const lastMessage = thread.messages[thread.messages.length - 1];
  const editedByHand = Boolean(
    hasTake && lastMessage && lastMessage.role === 'dalton' && lastMessage.text === `${HAND_EDIT_NOTE} ${take!.take}`,
  );
  const byline = take ? (editedByHand ? 'Edited by hand' : PROVIDER_LABEL[take.provider]) : '';

  return (
    <Panel
      level={3}
      title="The take"
      actions={
        <div role="radiogroup" aria-label="Heat level" className="flex gap-1.5">
          {SPICES.map((s) => (
            <Chip
              key={s.id}
              size="sm"
              className="justify-center pointer-coarse:min-w-11"
              role="radio"
              aria-pressed={undefined}
              aria-checked={spice === s.id}
              selected={spice === s.id}
              onClick={() => onSpice(s.id)}
            >
              {s.label}
            </Chip>
          ))}
        </div>
      }
    >
      <div className="space-y-3">
        {takeLoading && <StatusLine tone="busy" word="Writing" detail="Sharpening the knives…" live />}
        {takeError && !takeLoading && <StatusLine tone="error" word="Failed" detail={takeError} live />}

        {take && !take.take && !takeLoading && (
          <div>
            <StatusLine tone="warn" word="No model" />
            <p className="t-meta text-muted mt-1.5 max-w-[72ch]">
              No take this time: the hub couldn't reach Claude or Gemini, and a canned line wouldn't sound like you. Check that
              the Claude CLI is logged in (or add a Gemini key), then hit Re-take.
            </p>
          </div>
        )}

        {hasTake && (
          <LetterBoard
            label={editing ? 'Editing the take' : byline}
            meta={take!.spice}
            className={cx('transition-opacity duration-150', takeLoading && 'opacity-60')}
            footer={
              editing ? (
                <>
                  <Button variant="navy" size="sm" icon={<Check aria-hidden className="w-4 h-4" />} onClick={saveEdit}>
                    Keep it
                  </Button>
                  <button type="button" className={boardQuietButton} onClick={() => setEditing(false)}>
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <Button variant="navy" size="sm" icon={turnIcon} disabled={takeLoading} onClick={turn}>
                    {turnLabel}
                  </Button>
                  <button
                    type="button"
                    className={boardQuietButton}
                    disabled={takeLoading}
                    onClick={() => {
                      setDraft(take!.take);
                      setEditing(true);
                    }}
                  >
                    <PenLine aria-hidden className="w-4 h-4" /> Edit the take yourself
                  </button>
                </>
              )
            }
          >
            {editing ? (
              <LetterBoardText
                aria-label="Edit the take"
                value={draft}
                onChange={(e: any) => setDraft(e.target.value)}
                rows={4}
                autoFocus
              />
            ) : (
              <>
                <p className="font-display italic text-ground text-[1.5rem] leading-[1.18] text-pretty">“{take!.take}”</p>
                {take!.summary && take!.provider !== 'template' && (
                  <p className="mt-3 t-meta text-ground/80">
                    <span className="t-label-sm text-ground mr-2">Straight</span>
                    {take!.summary}
                  </p>
                )}
              </>
            )}
          </LetterBoard>
        )}

        {!hasTake && (
          <Button icon={turnIcon} disabled={takeLoading} onClick={turn}>
            {turnLabel}
          </Button>
        )}
      </div>

      {/* The workshop */}
      <div className="mt-stack border-t border-rule pt-3 space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <Kicker as="h4" tone="ink">
              Workshop
            </Kicker>
            <p className="t-meta text-muted mt-1">
              Hone it with Claude. Notes in, revisions back. Nothing leaves the hub until you send it.
            </p>
          </div>
          <Button
            variant="plain"
            size="sm"
            className="shrink-0"
            icon={<Undo2 aria-hidden className="w-4 h-4" />}
            onClick={undo}
            disabled={!thread.versions.length || sending}
            title="Back to the previous version"
            aria-label="Back to the previous version"
          >
            Previous
          </Button>
        </div>

        {thread.messages.length > 0 && (
          <div ref={logRef} className="max-h-72 overflow-y-auto border-t border-rule">
            {thread.messages.map((m, i) => (
              <div key={i} className="grid grid-cols-[3.75rem_minmax(0,1fr)] gap-3 py-2 border-b border-rule">
                <span className={cx('t-label-sm pt-[3px]', m.role === 'dalton' ? 'text-gold' : 'text-muted')}>
                  {m.role === 'dalton' ? 'You' : 'Claude'}
                </span>
                <p className={cx('t-body whitespace-pre-wrap', m.role === 'dalton' ? 'text-ink' : 'text-muted')}>{m.text}</p>
              </div>
            ))}
          </div>
        )}
        {sending && <StatusLine tone="busy" word="Working" detail="Claude's reworking it…" live />}

        {error && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <StatusLine tone="error" word="Failed" detail={error} live />
            <Button variant="plain" size="sm" onClick={retryLastNote}>
              Try again
            </Button>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {QUICK_NOTES.map((q) => (
            <Chip key={q} size="sm" aria-pressed={undefined} onClick={() => send(q)} disabled={sending}>
              {q}
            </Chip>
          ))}
        </div>

        <div className="flex items-stretch gap-2">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send(note);
              }
            }}
            rows={2}
            placeholder={take?.take ? "Tell Claude what to change, or write the line you'd say…" : 'Give Claude the angle and it drafts the take…'}
            aria-label="Note to Claude"
            className={cx(fieldControlClass(), 'flex-1 min-w-0 py-2.5 leading-snug resize-none')}
          />
          <Button
            variant="outline"
            iconOnly
            className="shrink-0 self-stretch"
            onClick={() => send(note)}
            disabled={!note.trim() || sending}
            loading={sending}
            aria-label="Send note to Claude"
            icon={<Send aria-hidden className="w-4 h-4" />}
          />
        </div>
      </div>
    </Panel>
  );
}
