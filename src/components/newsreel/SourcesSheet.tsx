import React from 'react';
import { RefreshCw } from 'lucide-react';
import { WireSourceStatus } from '../../types';
import { Button, EmptyState, Kicker, Modal, StatusLine } from '../ui';

// The sources of the wire, with the real result of the last check. It is a
// dialog on a desktop and a sheet on a phone, so it never shrinks the deck.

interface SourcesSheetProps {
  onClose: () => void;
  sources: WireSourceStatus[];
  /** Clock time of the last check, or null before the first answer. */
  checkedAt: string | null;
  /** TMDB art state from the feed. null before the first answer. */
  tmdbOn: boolean | null;
  loading: boolean;
  onRefresh: () => void;
}

function SourceRows({ title, rows }: { title: string; rows: WireSourceStatus[] }) {
  if (rows.length === 0) return null;
  return (
    <section>
      <div className="flex items-baseline justify-between gap-4 border-b border-rule-strong pb-1.5">
        <Kicker as="h3" tone="ink">
          {title}
        </Kicker>
        <Kicker as="span" size="sm" tone="muted">
          Stories on the wire
        </Kicker>
      </div>
      <ul className="sm:columns-2 sm:gap-x-8">
        {rows.map((s) => (
          <li
            key={`${s.kind}-${s.id}`}
            className="flex items-baseline justify-between gap-3 py-2 border-b border-rule break-inside-avoid"
            title={s.error || `${s.count} stories`}
          >
            <span className={s.ok ? 't-meta text-ink min-w-0 truncate' : 't-meta text-muted min-w-0 truncate'}>{s.label}</span>
            {s.ok ? (
              <span className="t-label text-ink tabular-nums shrink-0">
                {s.count}
                <span className="sr-only"> stories</span>
              </span>
            ) : (
              <span className="shrink-0 flex items-baseline gap-1.5">
                <span className="t-label-sm text-bad">Failed</span>
                <span className="t-meta text-muted">{s.error}</span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SourcesSheet({ onClose, sources, checkedAt, tmdbOn, loading, onRefresh }: SourcesSheetProps) {
  const live = sources.filter((s) => s.ok).length;
  const tone = sources.length === 0 ? 'idle' : live === sources.length ? 'ok' : live === 0 ? 'error' : 'warn';

  return (
    <Modal
      onClose={onClose}
      size="lg"
      label="The wire"
      title="Sources"
      subhead={
        <StatusLine
          className="pb-3"
          tone={tone}
          word={sources.length ? `${live} of ${sources.length} answered` : 'No check yet'}
          detail={checkedAt ? `Last check ${checkedAt}.` : undefined}
        />
      }
      footer={
        <>
          <Button variant="plain" onClick={onClose}>
            Close
          </Button>
          <Button
            loading={loading}
            loadingLabel="Checking"
            onClick={onRefresh}
            icon={<RefreshCw aria-hidden className="w-4 h-4" />}
          >
            Check the wire
          </Button>
        </>
      }
    >
      <div className="space-y-stack">
        {sources.length === 0 ? (
          <EmptyState compact label="No sources" title="The wire has not answered yet.">
            The list shows here after the first check.
          </EmptyState>
        ) : (
          <>
            <SourceRows title="Trades" rows={sources.filter((s) => s.kind === 'news')} />
            <SourceRows title="Official studio channels" rows={sources.filter((s) => s.kind === 'trailers')} />
          </>
        )}

        <div className="space-y-2">
          {tmdbOn === false && (
            <StatusLine
              tone="warn"
              word="TMDB off"
              detail={
                <>
                  Official key art and trailers via TMDB are off — add a free <code className="text-xs">TMDB_API_KEY</code> to <code className="text-xs">.env</code> to turn them on.
                </>
              }
            />
          )}
          <p className="t-meta text-muted">
            Trades + official studio channels, all free. The wire reads only; site drafts stay with the Dispatch plugin.
          </p>
        </div>
      </div>
    </Modal>
  );
}
