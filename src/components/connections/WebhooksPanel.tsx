import React from 'react';
import { RefreshCw } from 'lucide-react';
import { SiteSync } from '../../types';
import { formatClock } from '../../data/hub';
import { EmptyState, Panel, StatusLine } from '../ui';
import { BusyButton } from './parts';
import type { StatusTone } from '../ui';

// The Webhooks view: there are none. The Hub pulls from the site. This
// view says so, shows the real state of the last pull, and can run one.

interface WebhooksPanelProps {
  /** The site the Hub reads, from GET /api/health. Empty before the first answer. */
  site: string;
  /** The journal sync state from the shell. */
  sync: SiteSync;
  onSync: () => void;
}

function syncLine(sync: SiteSync): { tone: StatusTone; word: string; detail: string } {
  if (sync.state === 'syncing') return { tone: 'busy', word: 'Syncing', detail: 'Reading the published posts from the site.' };
  if (sync.state === 'failed') return { tone: 'error', word: 'Sync failed', detail: sync.error || 'The site did not answer.' };
  if (sync.state === 'ok') {
    return { tone: 'ok', word: 'Synced', detail: sync.at ? `The last pull was at ${formatClock(sync.at)}.` : 'The last pull worked.' };
  }
  return { tone: 'idle', word: 'Not synced', detail: 'No pull has run in this session.' };
}

export function WebhooksPanel({ site, sync, onSync }: WebhooksPanelProps) {
  const line = syncLine(sync);
  const from = site ? `${site}'s` : "the site's";

  return (
    <div className="space-y-6">
      <EmptyState compact label="Webhooks" title="No webhooks are configured.">
        <p>
          The Hub syncs by pulling from {from} public REST API. It pulls on startup, and when you press the sync button on the
          Journal tab or here.
        </p>
        <p>Real-time push webhooks are a possible future addition. They are not an active feature.</p>
      </EmptyState>

      <Panel
        rule="ink"
        level={3}
        label="In place of webhooks"
        title="Journal sync"
        actions={
          <BusyButton
            busy={sync.state === 'syncing'}
            busyLabel="Syncing"
            icon={<RefreshCw aria-hidden className="w-4 h-4" />}
            onClick={onSync}
          >
            Sync with the site now
          </BusyButton>
        }
      >
        <StatusLine live tone={line.tone} word={line.word} />
        <p className="t-body text-muted mt-1.5 break-words">{line.detail}</p>
      </Panel>
    </div>
  );
}
