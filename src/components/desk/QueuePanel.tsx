import React from 'react';
import { PostStatus, SocialPost } from '../../types';
import { isSampleId } from '../../data/sample';
import { PlatformIcon } from '../PlatformIcon';
import { Button, EmptyState, Panel, SampleTag, Tag } from '../ui';
import type { TagTone } from '../ui';
import { DESK_SECTION, PLATFORM_NAME, SECTION_ANCHOR, dayAndTime } from './parts';

// The queue: the first social posts of the Planner. The posts live in this
// browser. "Mark as published" changes the label only. Real sends go
// through Typefully and Buffer.

const SHOWN = 5;

const STATUS_WORD: Record<PostStatus, string> = {
  draft: 'Draft',
  queued: 'Queued',
  scheduled: 'Scheduled',
  published: 'Published',
};

const STATUS_TONE: Record<PostStatus, TagTone> = {
  draft: 'plain',
  queued: 'gold',
  scheduled: 'gold',
  published: 'ok',
};

interface QueuePanelProps {
  posts: SocialPost[];
  /** Count of posts that are not bundled samples. null when only samples are on screen. */
  realCount: number | null;
  onGoToPlanner: () => void;
  onOpenNewPost: () => void;
  /** Marks a post as published in this browser. It sends nothing. */
  onMarkPublished: (postId: string) => void;
}

export function QueuePanel({ posts, realCount, onGoToPlanner, onOpenNewPost, onMarkPublished }: QueuePanelProps) {
  return (
    <Panel
      id={DESK_SECTION.queue}
      className={SECTION_ANCHOR}
      label="Social posts"
      title="The queue"
      count={realCount}
      actions={
        <Button variant="plain" size="sm" onClick={onGoToPlanner}>
          Open the Planner
        </Button>
      }
    >
      {/* In the body, not in the head: the action keeps its place in a narrow column. */}
      <p className="t-meta text-muted mb-3 -mt-1.5">Kept in this browser. Marking a post as published changes its label and sends nothing.</p>
      {posts.length === 0 ? (
        <EmptyState
          compact
          label="No posts"
          title="The queue is empty."
          action={
            <Button size="sm" onClick={onOpenNewPost}>
              Write a post
            </Button>
          }
        >
          <p>
            Pick an entry under From the journal and choose Draft social posts. Copilot drafts the copy. Then add it to the queue,
            or send it to Typefully.
          </p>
        </EmptyState>
      ) : (
        <>
          <ul className="border-t border-rule">
            {posts.slice(0, SHOWN).map((post) => {
              const when = dayAndTime(post.scheduledTime);
              return (
                <li key={post.id} className="py-row border-b border-rule">
                  <div className="flex items-center justify-between gap-3">
                    <p className="flex items-center gap-2 min-w-0 t-label">
                      <PlatformIcon platform={post.platform} className="w-4 h-4 shrink-0" />
                      <span className="text-ink shrink-0">{PLATFORM_NAME[post.platform] ?? post.platform}</span>
                      {post.filmTitle && <span className="text-gold truncate">{post.filmTitle}</span>}
                    </p>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {isSampleId(post.id) && <SampleTag />}
                      <Tag tone={STATUS_TONE[post.status] ?? 'plain'} dot>
                        {STATUS_WORD[post.status] ?? post.status}
                      </Tag>
                    </span>
                  </div>
                  <h3 className="mt-1.5 t-body text-ink line-clamp-2">{post.content}</h3>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                    <p className="t-meta text-muted">{when ? `Set for ${when}` : 'No time set'}</p>
                    {post.status !== 'published' && (
                      <Button
                        variant="plain"
                        size="sm"
                        onClick={() => onMarkPublished(post.id)}
                        title="Changes the label in this browser. Nothing is sent."
                      >
                        Mark as published
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {posts.length > SHOWN && (
            <p className="t-meta text-muted mt-3">
              The first {SHOWN} of {posts.length}. The Planner has them all.
            </p>
          )}
        </>
      )}
    </Panel>
  );
}
