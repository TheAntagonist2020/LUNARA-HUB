import React from 'react';
import { SocialPost } from '../../types';
import { isSampleId } from '../../data/sample';
import { PlatformIcon } from '../PlatformIcon';
import { BillingRow, SampleTag } from '../ui';
import { PostActions, PostTools, STATUS_COLUMN, STATUS_EMPTY, STATUS_ORDER, SendButtons, SendStatus, filmTitleOf, formatPlan, sortByPlan } from './parts';

// The board: one ruled column for each state. A post is a ruled row, not
// a card. The count beside a column name counts real posts only. Bundled
// sample posts carry a tag and are not counted.

const TAGS_SHOWN = 3;

function BoardRow({ post, actions }: { post: SocialPost; actions: PostActions }) {
  const title = filmTitleOf(post);
  const tags = post.hashtags ?? [];
  const when = formatPlan(post);

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 min-w-0 text-ink">
          <PlatformIcon platform={post.platform} showLabel />
          {isSampleId(post.id) && <SampleTag />}
        </p>
        <PostTools post={post} actions={actions} className="-mr-2" />
      </div>

      {title && <h3 className="font-display text-[1.375rem] leading-[1.1] text-ink mt-0.5 break-words">{title}</h3>}
      <p className="t-body text-ink/85 mt-1.5 line-clamp-4 break-words">{post.content}</p>

      {tags.length > 0 && (
        <p className="t-meta text-faint mt-1.5 break-words">
          {tags.slice(0, TAGS_SHOWN).join(' ')}
          {tags.length > TAGS_SHOWN && ` +${tags.length - TAGS_SHOWN}`}
        </p>
      )}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <BillingRow size="sm" items={[{ role: 'Planned for', value: when || 'No date' }]} />
        <SendButtons post={post} actions={actions} />
      </div>
      <SendStatus post={post} actions={actions} className="mt-2" />
    </>
  );
}

export function PostBoard({ posts, actions }: { posts: SocialPost[]; actions: PostActions }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-x-8 gap-y-section">
      {STATUS_ORDER.map((status) => {
        // What comes next is on top. The newest is on top of the published column.
        const rows = sortByPlan(
          posts.filter((p) => p.status === status),
          status === 'published',
        );
        const real = rows.filter((p) => !isSampleId(p.id)).length;
        const onlySamples = rows.length > 0 && real === 0;
        const headId = `planner-column-${status}`;

        return (
          <section key={status} aria-labelledby={headId} className="min-w-0">
            <header className="flex items-baseline justify-between gap-3 border-t border-rule-gold pt-3 pb-2.5 border-b border-b-rule-strong">
              <h2 id={headId} className="t-label-xl text-ink">
                {STATUS_COLUMN[status]}
              </h2>
              {!onlySamples && (
                <span className="t-label-xl text-gold tabular-nums" aria-label={`${real} in this column`}>
                  {real}
                </span>
              )}
            </header>

            {rows.length === 0 ? (
              <p className="t-meta text-faint py-3">{STATUS_EMPTY[status]}</p>
            ) : (
              <ul>
                {rows.map((post) => (
                  <li key={post.id} id={`planner-post-${post.id}`} className="py-3 border-b border-rule">
                    <BoardRow post={post} actions={actions} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
