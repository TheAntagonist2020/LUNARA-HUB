import React from 'react';
import { Check, Copy } from 'lucide-react';
import { Button, Chip, Field, Kicker, StatusLine } from '../ui';
import { SNIPPET_FIELDS, SNIPPET_PRESETS, snippetPostTypes } from './model';

// The Snippet view: optional PHP for the site. The Hub only shows it and
// copies it. It does not install it and it does not read these fields.

export type CopyState = 'idle' | 'copied' | 'failed';

interface SnippetPanelProps {
  /** The owner's post type slug. It goes first in the snippet's list. */
  postType: string;
  onPostType: (value: string) => void;
  /** The PHP text. */
  snippet: string;
  copyState: CopyState;
  onCopy: () => void;
}

export function SnippetPanel({ postType, onPostType, snippet, copyState, onCopy }: SnippetPanelProps) {
  const types = snippetPostTypes(postType);

  return (
    <div>
      <p className="t-body text-muted max-w-[68ch]">
        Optional PHP for the site. It registers {SNIPPET_FIELDS.length} meta fields for the REST API on {types.length} post types. The
        Hub does not install it.
      </p>
      <div className="mt-2">
        <StatusLine tone="warn" word="Check first" />
        <p className="t-meta text-muted mt-1 max-w-[68ch]">
          The Hub does not read these fields. The site's own trailer fields have other names, such as{' '}
          <code className="t-code text-ink">_lunara_trailer_url</code>. See <code className="t-code text-ink">PUBLISHING-PLAYBOOK.md</code>{' '}
          before you add the snippet.
        </p>
      </div>

      <div className="mt-5 grid gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:items-end">
        <Field
          label="Post type slug"
          value={postType}
          onChange={(e) => onPostType(e.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          style={{ fontFamily: 'var(--font-mono)' }}
        />
        <div role="group" aria-label="Post type presets" className="flex flex-wrap gap-1.5">
          {SNIPPET_PRESETS.map((preset) => (
            <Chip
              key={preset}
              selected={postType === preset}
              onClick={() => onPostType(preset)}
              className="pointer-coarse:min-w-11 justify-center"
            >
              {preset}
            </Chip>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <Kicker size="sm" tone="muted">
            For functions.php, a snippets plugin or an mu-plugin
          </Kicker>
          {copyState === 'failed' && (
            <div role="alert" className="mt-1.5">
              <StatusLine tone="error" word="Not copied" />
              <p className="t-meta text-muted mt-0.5">The browser blocked the copy. Select the code and copy it by hand.</p>
            </div>
          )}
        </div>
        <Button
          size="sm"
          icon={copyState === 'copied' ? <Check aria-hidden className="w-4 h-4" /> : <Copy aria-hidden className="w-4 h-4" />}
          onClick={onCopy}
        >
          {copyState === 'copied' ? 'Copied' : 'Copy the code'}
        </Button>
      </div>
      {/* Announce the copy to a screen reader. The button word changes for the eye. */}
      <span role="status" className="sr-only">
        {copyState === 'copied' ? 'The code is copied.' : ''}
      </span>
      {/* From 640px the code scrolls in its own well, so the controls stay in view.
          On a phone it runs its full length and the sheet scrolls. */}
      <pre
        tabIndex={0}
        aria-label="The PHP snippet"
        className="mt-2 bg-ground p-3 t-code text-muted overflow-x-auto sm:overflow-y-auto sm:max-h-[17.5rem] whitespace-pre"
      >
        {snippet}
      </pre>
    </div>
  );
}
