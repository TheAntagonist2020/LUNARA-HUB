import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { FilmJournalEntry } from '../types';
import { useHub, useHubHealth } from '../data/hub';
import { Button, Modal, Tabs } from './ui';
import { StatusPanel } from './connections/StatusPanel';
import { LiveTestPanel } from './connections/LiveTestPanel';
import type { TestPart } from './connections/LiveTestPanel';
import { SnippetPanel } from './connections/SnippetPanel';
import type { CopyState } from './connections/SnippetPanel';
import { WebhooksPanel } from './connections/WebhooksPanel';
import { buildSnippet, cleanPostType, integrationRows } from './connections/model';
import type { CheckState } from './connections/model';

// The Connections dialog. It shows what the Hub server reports and runs two
// real checks. It holds no credentials and saves nothing: the keys live in
// the .env file on the Hub computer.
//
// GET /api/health is the single source of truth. The Status view reads it
// from the shell (useHubHealth). The live test asks the server again.

interface InstanceConnectionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Part of the frozen props. This dialog does not use it. */
  journalEntries: FilmJournalEntry[];
}

type ConnectionsTab = 'status' | 'test' | 'code' | 'webhooks';

export function InstanceConnectionsModal({ isOpen, onClose }: InstanceConnectionsModalProps) {
  const [activeTab, setActiveTab] = useState<ConnectionsTab>('status');
  const tabsId = useId();

  // Shell state. The shell keeps the health answer fresh for every screen.
  const { health, error: healthError, refresh } = useHubHealth();
  const { sync, syncNow } = useHub();
  const [checking, setChecking] = useState(false);

  // Live test: Hub server and site sync.
  const [testStatus, setTestStatus] = useState<CheckState>('idle');
  const [testParts, setTestParts] = useState<TestPart[]>([]);
  const [testNote, setTestNote] = useState('');
  const [testOutput, setTestOutput] = useState('');

  // Live test: the Typefully key.
  const [typefullyTestStatus, setTypefullyTestStatus] = useState<CheckState | 'missing'>('idle');
  const [typefullyTestResult, setTypefullyTestResult] = useState('');

  // The site snippet.
  const [customPostType, setCustomPostType] = useState('review');
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const copyTimer = useRef<number | undefined>(undefined);
  const phpFunctionsSnippet = useMemo(() => buildSnippet(customPostType), [customPostType]);

  const checkHealth = useCallback(async () => {
    setChecking(true);
    try {
      await refresh();
    } finally {
      setChecking(false);
    }
  }, [refresh]);

  // Ask the server again when the dialog opens. The owner often opens it
  // right after a key change.
  useEffect(() => {
    if (isOpen) refresh();
  }, [isOpen, refresh]);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  // Real end-to-end test: Hub server health, then a live read of the site's published posts.
  const handleTestConnection = async () => {
    setTestStatus('testing');
    setTestParts([]);
    setTestNote('');
    setTestOutput('');

    try {
      const healthRes = await fetch('/api/health');
      const liveHealth = await healthRes.json();

      const wpRes = await fetch('/api/wordpress/journal');
      const wp = await wpRes.json();

      const siteGood = wpRes.ok && !wp.error;
      const allGood = healthRes.ok && siteGood;
      const rows = healthRes.ok && liveHealth?.integrations ? integrationRows(liveHealth) : null;

      setTestStatus(allGood ? 'success' : 'error');
      setTestParts([
        healthRes.ok
          ? {
              name: 'Hub server',
              tone: 'ok',
              word: 'OK',
              detail: rows
                ? `The server answered. ${rows.filter((row) => row.armed).length} of ${rows.length} integrations armed.`
                : 'The server answered.',
            }
          : { name: 'Hub server', tone: 'error', word: 'Failed', detail: `The server answered HTTP ${healthRes.status}.` },
        siteGood
          ? { name: 'Site sync', tone: 'ok', word: 'OK', detail: `${wp.count} published posts readable from ${wp.site}.` }
          : { name: 'Site sync', tone: 'error', word: 'Failed', detail: wp.error || `The server answered HTTP ${wpRes.status}.` },
      ]);
      setTestOutput(
        JSON.stringify(
          {
            hubServer: healthRes.ok ? 'OK' : `HTTP ${healthRes.status}`,
            aiProviderOrder: liveHealth.aiProviderOrder,
            integrations: liveHealth.integrations,
            wordpressSync: siteGood
              ? `OK: ${wp.count} published posts readable from ${wp.site}`
              : `FAILED: ${wp.error || `HTTP ${wpRes.status}`}`,
            note: 'Keys live in the Hub .env (WP_USERNAME, WP_APP_PASSWORD, TYPEFULLY_API_KEY). wordpressWrite=true means the featured-image pipeline is armed.',
          },
          null,
          2,
        ),
      );
    } catch (err: any) {
      setTestStatus('error');
      setTestNote(`The test did not finish: ${err.message}\nIs the Hub server running? Start it with npm run dev.`);
    }
  };

  // A real call to Typefully's v2 API through the Hub. The key stays on the server.
  const handleTestTypefully = async () => {
    setTypefullyTestStatus('testing');
    setTypefullyTestResult('Asking Typefully which social set and platforms this key can post to.');
    try {
      const res = await fetch('/api/typefully/status');
      const data = await res.json();
      const armed = res.ok && !data.error;
      // 503 means the server has no key. That is a missing key, not a failed one.
      setTypefullyTestStatus(armed ? 'success' : res.status === 503 ? 'missing' : 'error');
      setTypefullyTestResult(
        armed
          ? `Connected to "${data.label}" (social set ${data.socialSetId}). Drafts go to: ${data.platforms.join(', ')}. The send buttons in the Newsreel, the Planner and Copilot are live.`
          : res.status === 503
            ? 'TYPEFULLY_API_KEY is not in the Hub .env. Add it (Typefully: Settings, API), restart the Hub, and check again.'
            : data.error,
      );
    } catch (err: any) {
      setTypefullyTestStatus('error');
      setTypefullyTestResult(`Could not reach the Hub server: ${err.message}`);
    }
  };

  const copyCode = async () => {
    window.clearTimeout(copyTimer.current);
    try {
      // The clipboard needs a secure page. The Hub on a LAN address is not one.
      if (!navigator.clipboard) throw new Error('No clipboard on this page.');
      await navigator.clipboard.writeText(phpFunctionsSnippet);
      setCopyState('copied');
      copyTimer.current = window.setTimeout(() => setCopyState('idle'), 2000);
    } catch {
      setCopyState('failed');
    }
  };

  // The shell keeps the result and the error text of the sync.
  const handleSync = () => {
    syncNow().catch(() => {});
  };

  if (!isOpen) return null;

  return (
    <Modal
      onClose={onClose}
      size="lg"
      label="LUNARA FILM Hub"
      title="Connections"
      subhead={
        <Tabs<ConnectionsTab>
          ariaLabel="Parts of Connections"
          idBase={tabsId}
          size="sm"
          className="-mb-px"
          value={activeTab}
          onChange={setActiveTab}
          items={[
            { id: 'status', label: 'Status' },
            { id: 'test', label: 'Live test' },
            { id: 'code', label: 'Snippet' },
            { id: 'webhooks', label: 'Webhooks' },
          ]}
        />
      }
      footer={
        <>
          <Button variant="plain" onClick={onClose}>
            Close
          </Button>
          <p className="hidden sm:block t-meta text-muted sm:order-first sm:mr-auto">
            Keys live in <code className="t-code text-ink">.env</code> on the Hub computer. Restart the Hub after a change.
          </p>
        </>
      }
    >
      {/* One height for every view, so the tab row and the footer do not move.
          The numbers are the height of the Modal frame around the body: header,
          tabs, footer and padding. 235px on a phone sheet, 227px from 640px. */}
      <div
        key={activeTab}
        role="tabpanel"
        aria-labelledby={`${tabsId}-${activeTab}`}
        className="animate-fade-in min-h-[calc(92dvh_-_235px_-_env(safe-area-inset-bottom))] sm:min-h-[min(36rem,calc(88dvh_-_227px))]"
      >
        {activeTab === 'status' && (
          <StatusPanel health={health} error={healthError} checking={checking} onCheck={checkHealth} sync={sync} />
        )}

        {activeTab === 'test' && (
          <LiveTestPanel
            testStatus={testStatus}
            testParts={testParts}
            testNote={testNote}
            testOutput={testOutput}
            onRunTest={handleTestConnection}
            typefullyStatus={typefullyTestStatus}
            typefullyResult={typefullyTestResult}
            onCheckTypefully={handleTestTypefully}
          />
        )}

        {activeTab === 'code' && (
          <SnippetPanel
            postType={customPostType}
            onPostType={(value) => setCustomPostType(cleanPostType(value))}
            snippet={phpFunctionsSnippet}
            copyState={copyState}
            onCopy={copyCode}
          />
        )}

        {activeTab === 'webhooks' && <WebhooksPanel site={health?.integrations?.wordpressSite || ''} sync={sync} onSync={handleSync} />}
      </div>
    </Modal>
  );
}
