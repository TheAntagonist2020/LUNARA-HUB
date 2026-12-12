import React, { useState } from 'react';
import { Eye, Pencil, Send, Sparkles, Trash2 } from 'lucide-react';
import { PlatformType, PostStatus, SocialPost } from '../../types';
import { Button, StatusLine, Tag, cx } from '../ui';
import type { TagTone } from '../ui';

// Shared pieces of the Planner screen.
//
// The Planner keeps social posts in this browser. It posts nothing by
// itself. One real send exists: the post copy goes to Typefully as a draft.
// "Mark as published" changes a label here and sends nothing.

// The platforms the Planner offers, in the order of the filter.
export const PLATFORMS: PlatformType[] = ['twitter', 'instagram', 'letterboxd', 'tiktok', 'threads'];

// The four states, in the order of the board.
export const STATUS_ORDER: PostStatus[] = ['draft', 'queued', 'scheduled', 'published'];

export const STATUS_WORD: Record<PostStatus, string> = {
  draft: 'Draft',
  queued: 'Queued',
  scheduled: 'Scheduled',
  published: 'Published',
};

// The head of a board column.
export const STATUS_COLUMN: Record<PostStatus, string> = {
  draft: 'Drafts',
  queued: 'Queued',
  scheduled: 'Scheduled',
  published: 'Published',
};

// What an empty board column says.
export const STATUS_EMPTY: Record<PostStatus, string> = {
  draft: 'No drafts.',
  queued: 'Nothing queued.',
  scheduled: 'Nothing scheduled.',
  published: 'Nothing marked as published.',
};

const STATUS_TONE: Record<PostStatus, TagTone> = {
  draft: 'plain',
  queued: 'gold',
  scheduled: 'gold',
  published: 'ok',
};

/** The state of a post, as a word with a dot. The state is a label in the Hub only. */
export function StateTag({ status }: { status: PostStatus }) {
  return (
    <Tag tone={STATUS_TONE[status] ?? 'plain'} dot>
      {STATUS_WORD[status] ?? status}
    </Tag>
  );
}

// ── Titles ──────────────────────────────────────────────────────────────

// The shell stores this text when a post is saved with no film title.
// It names no film, so the Planner shows no title for it.
const NO_TITLE_TEXT = 'General Film Feature';

/** The film or topic of a post. Empty when the owner gave none. */
export function filmTitleOf(post: Pick<SocialPost, 'filmTitle'>): string {
  const title = (post.filmTitle || '').trim();
  return title === NO_TITLE_TEXT ? '' : title;
}

// ── Dates ───────────────────────────────────────────────────────────────

/** The planned time of a post. null when the stored value is not a date. */
export function postDate(post: Pick<SocialPost, 'scheduledTime'>): Date | null {
  if (!post.scheduledTime) return null;
  const date = new Date(post.scheduledTime);
  return Number.isNaN(date.getTime()) ? null : date;
}

// A date of another year shows its year. A date of this year does not.
const yearPart = (date: Date): { year?: 'numeric' } => (date.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' });

/** "Dec 12", or "Dec 12, 2025" for another year. */
export function formatDay(date: Date): string {
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', ...yearPart(date) });
}

/** "9:30 PM". */
export function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

/** "Dec 12, 9:30 PM". Empty when the post has no valid date. */
export function formatPlan(post: Pick<SocialPost, 'scheduledTime'>): string {
  const date = postDate(post);
  return date ? `${formatDay(date)}, ${formatTime(date)}` : '';
}

/** Posts in the order of their planned time. Posts with no valid date go last. */
export function sortByPlan(posts: SocialPost[], newestFirst = false): SocialPost[] {
  const at = (post: SocialPost) => postDate(post)?.getTime() ?? null;
  return [...posts].sort((a, b) => {
    const ta = at(a);
    const tb = at(b);
    if (ta === null && tb === null) return 0;
    if (ta === null) return 1;
    if (tb === null) return -1;
    return newestFirst ? tb - ta : ta - tb;
  });
}

/** "1 post", "3 posts". */
export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

// ── Copy length ─────────────────────────────────────────────────────────

// Caption limits that the platforms publish. A platform with no entry gets
// a plain count and no limit.
const COPY_LIMIT: Partial<Record<PlatformType, number>> = {
  twitter: 280,
  threads: 500,
  instagram: 2200,
};

/** The length of post copy as the platform counts it, and the limit when one is known. */
export function copyLength(platform: PlatformType, text: string): { count: number; limit: number | null; over: number } {
  // X counts every link as 23 characters, whatever its real length.
  const counted = platform === 'twitter' ? text.replace(/https?:\/\/\S+/g, 'x'.repeat(23)) : text;
  const count = Array.from(counted).length;
  const limit = COPY_LIMIT[platform] ?? null;
  return { count, limit, over: limit !== null && count > limit ? count - limit : 0 };
}

/** "212 / 280", or "212 characters" when the platform has no known limit. */
export function copyCounter(platform: PlatformType, text: string): string {
  const { count, limit } = copyLength(platform, text);
  return limit !== null ? `${count} / ${limit.toLocaleString()}` : plural(count, 'character', 'characters');
}

/** Puts text on the clipboard. Resolves to false when the browser refuses. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the selection path below.
  }
  // The clipboard API needs a secure page. The Hub on a LAN address is not
  // one, so a phone takes this path.
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const done = document.execCommand('copy');
    area.remove();
    return done;
  } catch {
    return false;
  }
}

// ── Actions ─────────────────────────────────────────────────────────────

export type TypefullyState = 'sending' | 'sent';

/** What a view may do with a post. The screen owns the state. */
export interface PostActions {
  onPreview: (post: SocialPost) => void;
  onPolish: (post: SocialPost) => void;
  onEdit: (post: SocialPost) => void;
  onDelete: (postId: string) => void;
  /** Marks the post as published in this browser. It sends nothing. */
  onMarkPublished: (postId: string) => void;
  /** Sends the post copy to the Typefully drafts. */
  onSendToTypefully: (post: SocialPost) => void;
  typefully: Record<string, TypefullyState>;
  /** The server's error text for a send that failed, by post id. */
  sendError: Record<string, string>;
  /** True when GET /api/health says the Typefully key is not set. */
  typefullyOff: boolean;
}

// A quiet square icon control. 32px with a mouse, 44px on a touch screen.
function Tool({ label, onClick, danger = false, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cx(
        'inline-flex items-center justify-center shrink-0 w-8 h-9 pointer-coarse:w-11 pointer-coarse:h-11 text-muted',
        'transition-colors duration-150 hover:bg-raised',
        danger ? 'hover:text-bad' : 'hover:text-gold-light',
      )}
    >
      {children}
    </button>
  );
}

/**
 * The four tools of a post: look, polish, edit, delete. Delete asks once
 * more, in words: a post lives only in this browser and has no undo.
 */
export function PostTools({ post, actions, className }: { post: SocialPost; actions: PostActions; className?: string }) {
  const [confirming, setConfirming]: [boolean, (next: boolean) => void] = useState(false);
  const name = filmTitleOf(post) || 'this post';

  if (confirming) {
    return (
      <div role="group" aria-label={`Delete the post for ${name}?`} className={cx('flex items-center gap-1.5 shrink-0', className)}>
        <Button variant="danger" size="sm" onClick={() => actions.onDelete(post.id)}>
          Delete
        </Button>
        <Button variant="plain" size="sm" autoFocus onClick={() => setConfirming(false)}>
          Keep
        </Button>
      </div>
    );
  }

  return (
    <div className={cx('flex items-center shrink-0', className)}>
      <Tool label={`Look at the copy for ${name}`} onClick={() => actions.onPreview(post)}>
        <Eye aria-hidden className="w-4 h-4" />
      </Tool>
      <Tool label={`Polish the copy for ${name} in Copilot`} onClick={() => actions.onPolish(post)}>
        <Sparkles aria-hidden className="w-4 h-4" />
      </Tool>
      <Tool label={`Edit the post for ${name}`} onClick={() => actions.onEdit(post)}>
        <Pencil aria-hidden className="w-4 h-4" />
      </Tool>
      <Tool label={`Delete the post for ${name}`} danger onClick={() => setConfirming(true)}>
        <Trash2 aria-hidden className="w-4 h-4" />
      </Tool>
    </div>
  );
}

/**
 * The two ways out of the Planner for a post that is not published:
 * send the copy to Typefully, or mark it as published by hand.
 * Renders nothing for a published post.
 */
export function SendButtons({ post, actions, className }: { post: SocialPost; actions: PostActions; className?: string }) {
  if (post.status === 'published') return null;
  const state = actions.typefully[post.id];

  return (
    <div className={cx('flex flex-wrap items-center gap-2', className)}>
      {!actions.typefullyOff && state !== 'sent' && (
        <Button
          size="sm"
          icon={<Send aria-hidden className="w-3.5 h-3.5" />}
          loading={state === 'sending'}
          loadingLabel="Sending"
          onClick={() => actions.onSendToTypefully(post)}
          title="Sends this copy to your Typefully drafts. Tags and the image link stay in the Hub."
        >
          Typefully
        </Button>
      )}
      <Button variant="plain" size="sm" onClick={() => actions.onMarkPublished(post.id)} title="Changes the label in this browser. Nothing is sent.">
        Mark as published
      </Button>
    </div>
  );
}

/** The result of a Typefully send, in words. Renders nothing when no send ran. */
export function SendStatus({ post, actions, className }: { post: SocialPost; actions: PostActions; className?: string }) {
  const state = actions.typefully[post.id];
  const error = actions.sendError[post.id];
  if (state !== 'sent' && !error) return null;

  return (
    <div className={cx('space-y-1.5', className)}>
      {state === 'sent' && <StatusLine live size="sm" tone="ok" word="Sent" detail="In your Typefully drafts. Marked as scheduled here." />}
      {error && <StatusLine live size="sm" tone="error" word="Not sent" detail={error} />}
    </div>
  );
}
