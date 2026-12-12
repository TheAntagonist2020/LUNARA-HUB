import React from 'react';
import { RefreshCw } from 'lucide-react';
import { HubHealth, SiteSync } from '../../types';
import { BillingRow, EmptyState, Kicker, Stamp, StatusLine } from '../ui';
import { BusyButton } from './parts';
import { clockFromIso, integrationRows, providerChain, syncValue } from './model';

// The Status view: what GET /api/health reports, one ruled row for each
// integration. The state word, the exact .env key and what the key arms.

interface StatusPanelProps {
  /** The last good answer of GET /api/health. null before the first one. */
  health: HubHealth | null;
  /** Set when the last health request failed. */
  error: string | null;
  /** A health request is running. */
  checking: boolean;
  onCheck: () => void;
  /** The journal sync state from the shell. */
  sync: SiteSync;
}

// One grid for the head and the rows, so the columns line up.
const GRID = 'grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[8.5rem_7rem_minmax(0,1fr)] gap-x-4';

export function StatusPanel({ health, error, checking, onCheck, sync }: StatusPanelProps) {
  const checkButton = (
    <BusyButton size="sm" busy={checking} busyLabel="Checking" icon={<RefreshCw aria-hidden className="w-4 h-4" />} onClick={onCheck}>
      Check again
    </BusyButton>
  );

  // No answer yet.
  if (!health) {
    if (error) {
      return (
        <EmptyState tone="error" label="Hub server" title="The Hub server did not answer." action={checkButton}>
          <p>{error}</p>
          <p>
            Is the Hub server running? Start it with <code className="t-code text-ink">npm run dev</code>.
          </p>
        </EmptyState>
      );
    }
    return <StatusLine live tone="busy" word="Checking" detail="Asking the Hub server what is armed." />;
  }

  const rows = integrationRows(health);
  const armed = rows.filter((row) => row.armed).length;
  const checkedAt = clockFromIso(health.timestamp);

  return (
    <div>
      {/* The summary: a real count on the stamp, then the facts of the answer. */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 items-center">
        <Stamp value={armed} size="card" srLabel={`${armed} of ${rows.length} integrations armed`} className="sm:row-span-2 sm:self-start" />
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span aria-hidden className="t-label-xl text-ink">
              of {rows.length} armed
            </span>
            {checkedAt && <span className="t-label-sm text-muted">Checked {checkedAt}</span>}
          </p>
          {checkButton}
        </div>
        <BillingRow
          size="sm"
          className="col-span-2 sm:col-span-1 sm:col-start-2 sm:grid sm:grid-cols-[auto_auto_minmax(0,1fr)]"
          items={[
            { role: 'Site', value: health.integrations.wordpressSite },
            { role: 'Journal sync', value: syncValue(sync) },
            { role: 'AI in use', value: providerChain(health.aiProviderOrder) },
            { role: 'News feeds', value: health.newsreel?.newsFeeds },
            { role: 'Trailer channels', value: health.newsreel?.trailerChannels },
          ]}
        />
      </div>

      {error && (
        <div className="mt-3">
          <StatusLine live tone="error" word="No answer" />
          <p className="t-meta text-muted mt-1">
            The Hub server did not answer the last check ({error.replace(/[.\s]+$/, '')}).{' '}
            {checkedAt ? `The rows show the answer from ${checkedAt}.` : 'The rows show the last answer.'}
          </p>
        </div>
      )}
      {sync.state === 'failed' && sync.error && (
        <div className="mt-3">
          <StatusLine tone="error" word="Sync failed" />
          <p className="t-meta text-muted mt-1">{sync.error}</p>
        </div>
      )}

      {/* The table head. On a phone each row says its own parts. */}
      <div aria-hidden className={`${GRID} hidden sm:grid mt-5 pb-2 border-b border-rule-strong`}>
        <Kicker as="span" size="sm" tone="muted">
          Integration
        </Kicker>
        <Kicker as="span" size="sm" tone="muted">
          State
        </Kicker>
        <Kicker as="span" size="sm" tone="muted">
          Key in .env, and what it arms
        </Kicker>
      </div>

      <ul aria-label="Integrations" className="mt-4 sm:mt-0 border-t border-rule-strong sm:border-t-0">
        {rows.map((row) => (
          <li key={row.id} className={`${GRID} gap-y-1.5 sm:gap-y-0 items-baseline py-3 sm:py-1.5 border-b border-rule`}>
            <h3 className="font-display text-xl leading-[1.1] text-ink">{row.name}</h3>
            <StatusLine as="span" tone={row.tone} word={row.word} />
            <div className="col-span-2 sm:col-span-1 min-w-0">
              <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                {row.keys.map((key, i) => (
                  <React.Fragment key={key}>
                    {i > 0 && (
                      <span aria-hidden className="t-meta text-faint">
                        +
                      </span>
                    )}
                    <code className="t-code text-ink">{key}</code>
                  </React.Fragment>
                ))}
                {row.keyNote && <span className="t-meta text-faint">{row.keyNote}</span>}
              </p>
              {/* A refused key: the reason matters more than the purpose. */}
              {row.problem ? (
                <p className="t-meta text-bad mt-0.5 break-words">Google says: {row.problem}</p>
              ) : (
                <p className="t-meta text-muted mt-0.5">{row.arms}</p>
              )}
            </div>
          </li>
        ))}
      </ul>

      <p className="t-meta text-faint mt-3">
        Armed means the key is set. For Gemini, Google must also accept it. Live test checks the Typefully key.
        <span className="sm:hidden">
          {' '}
          Keys live in <code className="t-code text-muted">.env</code> on the Hub computer. Restart the Hub after a change.
        </span>
      </p>
    </div>
  );
}
