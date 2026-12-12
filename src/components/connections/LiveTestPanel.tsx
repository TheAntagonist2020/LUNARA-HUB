import React from 'react';
import { ChevronRight, Play, Send } from 'lucide-react';
import { Kicker, Panel, StatusLine } from '../ui';
import { BusyButton } from './parts';
import type { StatusTone } from '../ui';
import type { CheckState } from './model';

// The Live test view: two real checks. Each one makes real requests when
// the owner presses its button. Nothing here is shown before a check ran.

/** One part of the test result, said as a state. */
export interface TestPart {
  name: string;
  tone: StatusTone;
  word: string;
  detail: string;
}

interface LiveTestPanelProps {
  testStatus: CheckState;
  /** The parts of the last server and site test. */
  testParts: TestPart[];
  /** A plain message, when the test could not run at all. */
  testNote: string;
  /** The full answer of the last test, as JSON text. */
  testOutput: string;
  onRunTest: () => void;

  /** `missing` means the server has no Typefully key. */
  typefullyStatus: CheckState | 'missing';
  /** The result of the last Typefully check, in words. */
  typefullyResult: string;
  onCheckTypefully: () => void;
}

const TEST_LINE: Record<Exclude<CheckState, 'idle'>, { tone: StatusTone; word: string; detail?: string }> = {
  testing: { tone: 'busy', word: 'Testing', detail: 'Checking the Hub server and the site sync.' },
  success: { tone: 'ok', word: 'Passed' },
  error: { tone: 'error', word: 'Failed' },
};

const TYPEFULLY_LINE: Record<Exclude<CheckState, 'idle'> | 'missing', { tone: StatusTone; word: string }> = {
  testing: { tone: 'busy', word: 'Checking' },
  success: { tone: 'ok', word: 'Connected' },
  missing: { tone: 'warn', word: 'No key' },
  error: { tone: 'error', word: 'Not connected' },
};

export function LiveTestPanel({
  testStatus,
  testParts,
  testNote,
  testOutput,
  onRunTest,
  typefullyStatus,
  typefullyResult,
  onCheckTypefully,
}: LiveTestPanelProps) {
  return (
    <div className="space-y-8">
      <Panel
        rule="none"
        level={3}
        label="Hub server and site"
        title="Can the Hub read the site?"
        note="Asks the Hub server what is armed. Then reads the published posts from the site, as the journal sync does. It writes nothing."
        actions={
          <BusyButton
            variant="gold"
            busy={testStatus === 'testing'}
            busyLabel="Testing"
            icon={<Play aria-hidden className="w-4 h-4" />}
            onClick={onRunTest}
          >
            Run the test
          </BusyButton>
        }
      >
        {testStatus === 'idle' ? (
          <StatusLine tone="idle" word="Not run" detail="No test has run in this dialog yet." />
        ) : (
          <StatusLine live {...TEST_LINE[testStatus]} />
        )}

        {testNote && <p className="t-body text-muted mt-2 whitespace-pre-line">{testNote}</p>}

        {testParts.length > 0 && (
          <ul aria-label="Test result" className="mt-3 border-t border-rule-strong">
            {testParts.map((part) => (
              <li
                key={part.name}
                className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[8.5rem_7rem_minmax(0,1fr)] gap-x-4 gap-y-1 items-baseline py-2 border-b border-rule"
              >
                <Kicker as="span" size="lg" tone="ink">
                  {part.name}
                </Kicker>
                <StatusLine as="span" tone={part.tone} word={part.word} />
                <span className="col-span-2 sm:col-span-1 t-meta text-muted min-w-0 break-words">{part.detail}</span>
              </li>
            ))}
          </ul>
        )}

        {testOutput && (
          <details className="group mt-2">
            <summary className="inline-flex items-center gap-1.5 min-h-9 pointer-coarse:min-h-11 t-label text-gold hover:text-gold-light list-none [&::-webkit-details-marker]:hidden">
              <ChevronRight aria-hidden className="w-4 h-4 transition-transform duration-150 group-open:rotate-90" />
              The full answer
            </summary>
            <pre className="mt-1 bg-ground p-3 t-code text-muted whitespace-pre-wrap break-words">{testOutput}</pre>
          </details>
        )}
      </Panel>

      <Panel
        rule="ink"
        level={3}
        label="Typefully"
        title="Does Typefully accept the key?"
        note="Asks Typefully which social set and platforms the key can post to. It sends no post. The key stays on the Hub server. The Hub speaks Typefully API v2: a v1 key does not work."
        actions={
          <BusyButton
            busy={typefullyStatus === 'testing'}
            busyLabel="Checking"
            icon={<Send aria-hidden className="w-4 h-4" />}
            onClick={onCheckTypefully}
          >
            Check the key
          </BusyButton>
        }
      >
        {typefullyStatus === 'idle' ? (
          <StatusLine tone="idle" word="Not run" detail="The key has not been checked in this dialog yet." />
        ) : (
          <>
            <StatusLine live {...TYPEFULLY_LINE[typefullyStatus]} />
            {typefullyResult && <p className="t-body text-muted mt-2 break-words">{typefullyResult}</p>}
          </>
        )}
      </Panel>
    </div>
  );
}
