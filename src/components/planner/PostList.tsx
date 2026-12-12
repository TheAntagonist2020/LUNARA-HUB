import React from 'react';
import { SocialPost } from '../../types';
import { isSampleId } from '../../data/sample';
import { PlatformIcon } from '../PlatformIcon';
import { DataTable, SampleTag } from '../ui';
import type { Column } from '../ui';
import { PostActions, PostTools, StateTag, filmTitleOf, formatDay, formatTime, postDate, sortByPlan } from './parts';

// The list: every post as one ruled row, in the order of the planned
// time. From 1024px it is a table. Below that each post is a ruled row
// with the day and the state on top, then the title.

function Day({ post }: { post: SocialPost }) {
  const date = postDate(post);
  if (!date) return <span className="t-meta text-faint">No date</span>;
  return (
    <span className="flex lg:flex-col items-baseline gap-x-2 whitespace-nowrap">
      <span className="t-label-lg text-ink">{formatDay(date)}</span>
      <span className="t-meta text-muted">{formatTime(date)}</span>
    </span>
  );
}

export function PostList({ posts, actions }: { posts: SocialPost[]; actions: PostActions }) {
  const rows = sortByPlan(posts);

  const columns: Array<Column<SocialPost>> = [
    {
      key: 'when',
      head: 'Planned for',
      width: '8.5rem',
      cell: (post) => <Day post={post} />,
    },
    {
      key: 'platform',
      head: 'Platform',
      width: '8.5rem',
      cell: (post) => (
        <span className="flex items-center text-ink min-h-6">
          <PlatformIcon platform={post.platform} showLabel />
        </span>
      ),
    },
    {
      key: 'post',
      head: 'Post',
      primary: true,
      cell: (post) => {
        const title = filmTitleOf(post);
        return (
          <div className="min-w-0">
            {(title || isSampleId(post.id)) && (
              <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mb-0.5">
                {title && <span className="font-display text-xl leading-[1.15] text-ink break-words">{title}</span>}
                {isSampleId(post.id) && <SampleTag />}
              </p>
            )}
            <p className="t-meta text-muted line-clamp-2 break-words max-w-[78ch]">{post.content}</p>
          </div>
        );
      },
    },
    {
      key: 'state',
      head: 'State',
      width: '7.5rem',
      cell: (post) => <StateTag status={post.status} />,
    },
    {
      key: 'tools',
      head: 'Tools',
      headHidden: true,
      align: 'right',
      // Four tools at 44px on a touch screen.
      width: '11.5rem',
      cell: (post) => <PostTools post={post} actions={actions} className="justify-end -mr-2" />,
    },
  ];

  return (
    <>
      <div className="hidden lg:block">
        <DataTable caption="Planned posts, by planned time" columns={columns} rows={rows} rowKey={(post) => post.id} />
      </div>

      {/* Phone and tablet. The table primitive keeps the column order, so the title would come third. */}
      <ul className="lg:hidden border-t border-rule-strong" aria-label="Planned posts, by planned time">
        {rows.map((post) => {
          const title = filmTitleOf(post);
          return (
            <li key={post.id} className="py-3 border-b border-rule">
              <div className="flex items-center justify-between gap-3">
                <Day post={post} />
                <span className="flex items-center gap-1.5 shrink-0">
                  {isSampleId(post.id) && <SampleTag />}
                  <StateTag status={post.status} />
                </span>
              </div>
              {title && <h2 className="font-display text-[1.375rem] leading-[1.1] text-ink mt-1.5 break-words">{title}</h2>}
              <p className="t-body text-ink/85 line-clamp-2 break-words mt-1">{post.content}</p>
              <div className="flex items-center justify-between gap-2 mt-1">
                <span className="flex items-center min-w-0 text-ink">
                  <PlatformIcon platform={post.platform} showLabel />
                </span>
                <PostTools post={post} actions={actions} className="-mr-2" />
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
