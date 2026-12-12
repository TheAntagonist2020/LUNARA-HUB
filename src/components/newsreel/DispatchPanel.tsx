import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Send } from 'lucide-react';
import { HotTake, NewsStory } from '../../types';
import { useHubHealth } from '../../data/hub';
import { Button, Chip, Field, Kicker, StatusLine, Tag, cx } from '../ui';
import { composePost, loadJson, saveJson, xLength } from './wire';

export interface DispatchIntegrations {
  typefully: boolean;
  buffer: boolean;
}

interface BufferChannel {
  id: string;
  name: string;
  handle: string;
  service: string;
  avatar?: string;
  queuePaused: boolean;
  usable: boolean;
}

type SendState = { state: 'idle' | 'sending' | 'done' | 'error'; message?: string };

interface DispatchPanelProps {
  story: NewsStory;
  take: HotTake | null;
  integrations: DispatchIntegrations | null;
}

// Channels only load once per session — every open sheet shares them.
let bufferChannelsPromise: Promise<{ channels: BufferChannel[]; defaultChannelIds: string[] }> | null = null;
function loadBufferChannels() {
  if (!bufferChannelsPromise) {
    bufferChannelsPromise = fetch('/api/buffer/channels')
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
        return data;
      })
      .catch((err) => {
        bufferChannelsPromise = null;
        throw err;
      });
  }
  return bufferChannelsPromise;
}

const BUFFER_MODES: Array<{ id: 'queue' | 'next' | 'draft'; label: string }> = [
  { id: 'queue', label: 'Queue' },
  { id: 'next', label: 'Share next' },
  { id: 'draft', label: 'Draft' },
];

// The state of one service, in words. `armed` comes from GET /api/health.
function ServiceState({ armed, envKey, note, unreachable }: { armed: boolean | null; envKey: string; note?: string; unreachable: string | null }) {
  if (armed === null) {
    return unreachable ? (
      <StatusLine size="sm" tone="error" word="No answer" detail={unreachable} />
    ) : (
      <StatusLine size="sm" tone="busy" word="Checking" detail="Reading the connection state." />
    );
  }
  if (armed) return <StatusLine size="sm" tone="ok" word="Ready" />;
  return (
    <StatusLine
      size="sm"
      tone="warn"
      word="Not set"
      detail={
        <>
          Add <code className="text-xs">{envKey}</code>
          {note ? ` ${note}` : ''} to <code className="text-xs">.env</code>
        </>
      }
    />
  );
}

// The result of a send, in words.
function SendResult({ status }: { status: SendState }) {
  if (status.state !== 'done' && status.state !== 'error') return null;
  const ok = status.state === 'done';
  return <StatusLine tone={ok ? 'ok' : 'error'} word={ok ? 'Done' : 'Problem'} detail={status.message} live />;
}

// The post copy and the two ways out of the Hub: Typefully and Buffer.
export function DispatchPanel({ story, take, integrations }: DispatchPanelProps) {
  const { error: healthError } = useHubHealth();
  const [text, setText] = useState(() => composePost(story, take));
  const edited = useRef(false);
  const officialArt = story.image?.official ? story.image : null;
  const [attachArt, setAttachArt] = useState(Boolean(officialArt));
  const [typefully, setTypefully] = useState<SendState>({ state: 'idle' });
  const [buffer, setBuffer] = useState<SendState>({ state: 'idle' });
  const [copied, setCopied] = useState(false);

  const [channels, setChannels] = useState<BufferChannel[] | null>(null);
  const [channelsError, setChannelsError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>(() => loadJson('lunara_buffer_channels', [] as string[]));
  const [bufferMode, setBufferMode] = useState<'queue' | 'next' | 'draft'>('queue');

  // New story, or a fresh take arrived before any hand edits: re-draft.
  useEffect(() => {
    edited.current = false;
    setText(composePost(story, take));
    setAttachArt(Boolean(story.image?.official));
    setTypefully({ state: 'idle' });
    setBuffer({ state: 'idle' });
  }, [story.id]);

  useEffect(() => {
    if (!edited.current) setText(composePost(story, take));
  }, [take]);

  useEffect(() => {
    if (!integrations?.buffer) return;
    loadBufferChannels()
      .then((data) => {
        setChannels(data.channels);
        const usable = (id: string) => data.channels.some((c) => c.id === id && c.usable);
        setSelected((prev) => {
          const valid = prev.filter(usable);
          return valid.length ? valid : data.defaultChannelIds.filter(usable);
        });
      })
      .catch((err) => setChannelsError(err.message));
  }, [integrations?.buffer]);

  const counts = useMemo(() => ({ x: xLength(text), real: text.length }), [text]);
  const imageUrl = attachArt && officialArt ? officialArt.url : undefined;
  const imageAlt = story.film ? `${story.film.title} — official art (${officialArt?.credit})` : story.title;
  const aiWritten = Boolean(take && take.provider !== 'template');

  const sendTypefully = async (scheduleToNextSlot: boolean) => {
    setTypefully({ state: 'sending' });
    try {
      const res = await fetch('/api/typefully/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: text, scheduleToNextSlot, imageUrl, imageAlt, title: story.title }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
      const where = scheduleToNextSlot ? 'the next free slot' : 'your drafts';
      const art = imageUrl ? (data.mediaAttached ? ' with key art' : ` — sent without art (${data.mediaNote})`) : '';
      setTypefully({
        state: 'done',
        message: `Landed in ${where} on ${data.platforms?.join(', ') || 'Typefully'}${art}.`,
      });
    } catch (err: any) {
      setTypefully({ state: 'error', message: err.message });
    }
  };

  const sendBuffer = async () => {
    setBuffer({ state: 'sending' });
    saveJson('lunara_buffer_channels', selected);
    try {
      const res = await fetch('/api/buffer/post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, channelIds: selected, mode: bufferMode, imageUrl, aiAssisted: aiWritten }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || `HTTP ${res.status}`);
      const ok = data.results.filter((r: any) => r.ok).length;
      const failed = data.results.filter((r: any) => !r.ok);
      const verb = bufferMode === 'draft' ? 'Saved as a draft' : bufferMode === 'next' ? 'Up next' : 'Queued';
      setBuffer({
        state: failed.length ? 'error' : 'done',
        message: `${verb} on ${ok} channel${ok === 1 ? '' : 's'}.${
          failed.length ? ` ${failed.length} refused: ${failed.map((f: any) => f.error).join(' · ')}` : ''
        }`,
      });
    } catch (err: any) {
      setBuffer({ state: 'error', message: err.message });
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const usableChannels = (channels || []).filter((c) => c.usable);
  const overX = counts.x > 280;
  const overBluesky = counts.real > 300;
  const typefullyArmed = integrations ? integrations.typefully : null;
  const bufferArmed = integrations ? integrations.buffer : null;

  return (
    <div className="space-y-4">
      <div>
        <Field
          as="textarea"
          label="Post copy"
          rows={6}
          value={text}
          onChange={(e: any) => {
            edited.current = true;
            setText(e.target.value);
          }}
          counter={
            <>
              <span className={overX ? 'text-warn' : undefined}>
                X {counts.x}/280{overX && ' · too long'}
              </span>
              <span aria-hidden> · </span>
              <span className={overBluesky ? 'text-warn' : undefined}>
                Bluesky {counts.real}/300{overBluesky && ' · too long'}
              </span>
            </>
          }
        />

        {/* The art line. Only official art can go on a post. */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {officialArt ? (
            <label className="flex items-center gap-3 min-h-11 min-w-0 cursor-pointer">
              <input
                type="checkbox"
                checked={attachArt}
                onChange={(e) => setAttachArt(e.target.checked)}
                className="accent-gold w-5 h-5 shrink-0"
              />
              <img src={officialArt.url} alt="" referrerPolicy="no-referrer" className="w-16 aspect-video object-cover shrink-0 bg-ground" />
              <span className="t-meta text-ink min-w-0">
                Attach official art <span className="text-muted">· {officialArt.credit} · vault backup included</span>
              </span>
            </label>
          ) : (
            <p className="flex-1 min-w-[14rem] t-meta text-muted">
              {story.image && (
                <Tag className="mr-2 align-[1px]">Outlet photo</Tag>
              )}
              Outlet photos stay with the outlet — the link preview does the visual work on this one.
            </p>
          )}
          <Button
            variant="plain"
            size="sm"
            className="shrink-0"
            onClick={copy}
            icon={copied ? <Check aria-hidden className="w-4 h-4" /> : <Copy aria-hidden className="w-4 h-4" />}
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
      </div>

      {/* Typefully */}
      <section className="border-t border-rule pt-3 space-y-3">
        <div className="flex flex-col gap-1.5 @md:flex-row @md:items-center @md:justify-between @md:gap-4">
          <Kicker as="h4" tone="ink" size="lg">
            Typefully
          </Kicker>
          <ServiceState armed={typefullyArmed} envKey="TYPEFULLY_API_KEY" note="(v2)" unreachable={healthError} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="plain" disabled={!integrations?.typefully || typefully.state === 'sending'} onClick={() => sendTypefully(false)}>
            Save draft
          </Button>
          <Button
            disabled={!integrations?.typefully || typefully.state === 'sending'}
            loading={typefully.state === 'sending'}
            onClick={() => sendTypefully(true)}
            icon={<Send aria-hidden className="w-4 h-4" />}
          >
            Next free slot
          </Button>
        </div>
        <SendResult status={typefully} />
      </section>

      {/* Buffer */}
      <section className="border-t border-rule pt-3 space-y-3">
        <div className="flex flex-col gap-1.5 @md:flex-row @md:items-center @md:justify-between @md:gap-4">
          <Kicker as="h4" tone="ink" size="lg">
            Buffer
          </Kicker>
          <ServiceState armed={bufferArmed} envKey="BUFFER_API_KEY" unreachable={healthError} />
        </div>

        {integrations?.buffer && (
          <>
            {channelsError && <StatusLine tone="error" word="Failed" detail={channelsError} />}
            {!channels && !channelsError && <StatusLine tone="busy" word="Loading" detail="Loading channels…" />}
            {channels && usableChannels.length === 0 && (
              <p className="t-meta text-muted">
                No text-friendly channels connected (X, Threads, Bluesky, Mastodon, LinkedIn, Facebook).
              </p>
            )}
            {usableChannels.length > 0 && (
              <div role="group" aria-label="Buffer channels" className="flex flex-wrap gap-1.5">
                {usableChannels.map((c) => {
                  const on = selected.includes(c.id);
                  return (
                    <Chip
                      key={c.id}
                      selected={on}
                      onClick={() => setSelected((prev) => (on ? prev.filter((id) => id !== c.id) : [...prev, c.id]))}
                      title={c.queuePaused ? 'Queue paused in Buffer' : `${c.service} · ${c.handle}`}
                      icon={
                        c.avatar ? (
                          <img src={c.avatar} alt="" referrerPolicy="no-referrer" className="w-5 h-5 rounded-full" />
                        ) : (
                          <span aria-hidden className={cx('w-5 h-5 rounded-full', on ? 'bg-ground/25' : 'bg-raised')} />
                        )
                      }
                    >
                      {c.name} <span className="opacity-70">· {c.service}</span>
                    </Chip>
                  );
                })}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <div role="radiogroup" aria-label="Buffer scheduling" className="flex gap-1.5">
                {BUFFER_MODES.map((m) => (
                  <Chip
                    key={m.id}
                    role="radio"
                    aria-pressed={undefined}
                    aria-checked={bufferMode === m.id}
                    selected={bufferMode === m.id}
                    onClick={() => setBufferMode(m.id)}
                  >
                    {m.label}
                  </Chip>
                ))}
              </div>
              <Button
                className="flex-1 min-w-[8rem]"
                disabled={!selected.length || buffer.state === 'sending'}
                loading={buffer.state === 'sending'}
                onClick={sendBuffer}
                icon={<Send aria-hidden className="w-4 h-4" />}
              >
                Send · {selected.length}
              </Button>
            </div>
          </>
        )}
        {!integrations?.buffer && (
          <Button block disabled icon={<Send aria-hidden className="w-4 h-4" />}>
            Send
          </Button>
        )}
        <SendResult status={buffer} />
      </section>
    </div>
  );
}
