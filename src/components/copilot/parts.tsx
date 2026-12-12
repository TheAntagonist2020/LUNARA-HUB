import React from 'react';
import { PlatformType } from '../../types';
import { StatusLine, cx } from '../ui';

// Shared pieces of the Copilot screen.
//
// The Copilot drafts social copy through the server's provider chain:
// Claude, then Gemini, then fixed templates. It names the provider that
// answered. It posts nothing: a draft goes to the Planner queue in this
// browser, or to the Typefully drafts.

// The platforms a draft can be written for, in the order of the tabs.
export const DRAFT_PLATFORMS: PlatformType[] = ['twitter', 'instagram', 'letterboxd', 'tiktok'];

// The key of each platform's copy in the answer of POST /api/ai/generate-social.
export const VARIANT_KEY: Record<string, string> = {
  twitter: 'twitterCopy',
  instagram: 'instagramCaption',
  letterboxd: 'letterboxdReview',
  tiktok: 'tikTokScript',
};

// What each draft is. The TikTok one is a script outline, not a caption.
export const VARIANT_NAME: Record<string, string> = {
  twitter: 'X post',
  instagram: 'Instagram caption',
  letterboxd: 'Letterboxd review',
  tiktok: 'TikTok script',
};

// Tones. `value` goes to the server as it always did. `label` is on screen.
export const TONES: Array<{ value: string; label: string }> = [
  { value: 'Cinephile Editorial', label: 'Editorial' },
  { value: 'Hot Take / Viral', label: 'Hot take' },
  { value: 'Festival Buzz', label: 'Festival buzz' },
  { value: 'Box Office Breakdown', label: 'Box office' },
];

// The three versions in the answer of POST /api/ai/polish-copy.
export type PolishKey = 'concise' | 'editorial' | 'provocative';
export const POLISH_VERSIONS: Array<{ id: PolishKey; label: string }> = [
  { id: 'concise', label: 'Short' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'provocative', label: 'Hot take' },
];

/** True when a model wrote the answer. False for the templates and for an unknown provider. */
export function isModel(provider: string | null): boolean {
  return provider === 'claude' || provider === 'gemini';
}

/** "Claude", "Gemini" or "Template". */
export function providerName(provider: string | null): string {
  if (provider === 'claude') return 'Claude';
  if (provider === 'gemini') return 'Gemini';
  if (provider === 'template') return 'Template';
  return provider || 'Unknown';
}

/** A score from an entry as field text. Empty when there is no real score. */
export function scoreText(rating: number | null | undefined): string {
  return typeof rating === 'number' && Number.isFinite(rating) && rating > 0 ? String(rating) : '';
}

/** A rough count of lines, for a text area in a browser that cannot size to its text. */
export function lineEstimate(text: string, perLine = 56): number {
  return text.split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(line.length / perLine)), 0);
}

// A quiet button on the letter board. The Button primitive has no quiet
// look for a light surface yet (asked for in hub-requests.md).
export const boardQuietButton =
  'inline-flex items-center justify-center gap-2 min-h-9 pointer-coarse:min-h-11 px-3 border border-ground/45 text-ground ' +
  'font-label uppercase tracking-label text-sm leading-none whitespace-nowrap select-none ' +
  'transition-[background-color,border-color,opacity,transform] duration-150 hover:border-ground hover:bg-ground/10 active:translate-y-px ' +
  'disabled:opacity-45 disabled:pointer-events-none';

/**
 * Who wrote the copy on the board, said plainly. A template answer is not
 * a rewrite and not in the owner's voice, so it says so.
 */
export function ProviderNote({ provider, kind }: { provider: string | null; kind: 'drafts' | 'polish' }) {
  if (isModel(provider)) {
    return (
      <StatusLine
        tone="ok"
        word={providerName(provider)}
        detail={kind === 'drafts' ? 'wrote these drafts. Read each one before it goes out.' : 'wrote these versions. Read each one before it goes out.'}
      />
    );
  }
  if (provider === 'template') {
    return (
      <div>
        <StatusLine tone="warn" word="Template" detail="No model answered." />
        <p className="t-meta text-muted mt-1 max-w-[64ch]">
          {kind === 'drafts'
            ? 'These drafts are fixed lines filled with your title, notes, score and link. No model wrote them and they are not in your voice.'
            : 'The short version is your text cut to 140 characters. The other two add a fixed opening or closing line. This is not a rewrite.'}
        </p>
      </div>
    );
  }
  return <StatusLine tone="idle" word="Provider not named" detail="The server did not say what wrote this copy." />;
}

/** One ruled line of the facts under the board: a role word, then the value. */
export function FactRow({ role, children, className }: { role: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cx('grid grid-cols-1 sm:grid-cols-[8.5rem_minmax(0,1fr)] gap-x-4 gap-y-1.5 py-3 border-b border-rule', className)}>
      <dt className="t-label-sm text-muted pt-[3px]">{role}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}
