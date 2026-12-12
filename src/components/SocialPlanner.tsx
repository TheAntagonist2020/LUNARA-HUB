import React, { useEffect, useState } from 'react';
import { SocialPost, PlatformType, PostStatus } from '../types';
import { useHubHealth } from '../data/hub';
import { isSampleId } from '../data/sample';
import { PlatformIcon, platformLabel } from './PlatformIcon';
import { Button, Chip, EmptyState, Field, ScreenTitle, StatusLine, Tabs } from './ui';
import { PostBoard } from './planner/PostBoard';
import { PostCalendar } from './planner/PostCalendar';
import { PostList } from './planner/PostList';
import { PostPreview } from './planner/PostPreview';
import { PLATFORMS, PostActions, STATUS_COLUMN, STATUS_ORDER, TypefullyState } from './planner/parts';

// The Planner: the social posts the owner plans, kept in this browser.
// Three views of the same posts: a board by state, a list by planned
// time, and a real week. The Hub posts nothing by itself. The one real
// send here puts the post copy in the Typefully drafts.

interface SocialPlannerProps {
  posts: SocialPost[];
  onOpenNewPost: () => void;
  onEditPost: (post: SocialPost) => void;
  onDeletePost: (postId: string) => void;
  onUpdateStatus: (postId: string, status: PostStatus) => void;
  onPolishWithAI: (post: SocialPost) => void;
}

type ViewMode = 'kanban' | 'list' | 'calendar';

const VIEW_ID_BASE = 'planner-view';

/** A copy of the record without one key. */
function without<T>(record: Record<string, T>, key: string): Record<string, T> {
  const next = { ...record };
  delete next[key];
  return next;
}

export function SocialPlanner({ posts, onOpenNewPost, onEditPost, onDeletePost, onUpdateStatus, onPolishWithAI }: SocialPlannerProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('kanban');
  const [platformFilter, setPlatformFilter] = useState<PlatformType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<PostStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewPost, setPreviewPost] = useState<SocialPost | null>(null);
  const [typefullyState, setTypefullyState] = useState<Record<string, TypefullyState>>({});
  const [sendError, setSendError] = useState<Record<string, string>>({});

  // The post of the last good send. Its row moves to the Scheduled column.
  const [followId, setFollowId] = useState<string | null>(null);

  const { health } = useHubHealth();

  // Bring the moved row into view, so the result of the send can be read.
  // 72px is the room the masthead and the phone tab bar take.
  useEffect(() => {
    if (!followId) return;
    const row = document.getElementById(`planner-post-${followId}`);
    if (row) {
      const box = row.getBoundingClientRect();
      if (box.top < 72 || box.bottom > window.innerHeight - 72) {
        const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        row.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
      }
    }
    setFollowId(null);
  }, [followId]);

  // GET /api/health is the source of truth. null means no answer yet.
  const typefullyOff = health ? !health.integrations.typefullyKey : false;

  const handleSendToTypefully = async (post: SocialPost) => {
    if (typefullyState[post.id]) return;
    setSendError((prev: Record<string, string>) => without(prev, post.id));
    setTypefullyState((prev: Record<string, TypefullyState>) => ({ ...prev, [post.id]: 'sending' }));
    try {
      const res = await fetch('/api/typefully/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: post.content, scheduleToNextSlot: false }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Typefully dispatch failed');
      }
      setTypefullyState((prev: Record<string, TypefullyState>) => ({ ...prev, [post.id]: 'sent' }));
      onUpdateStatus(post.id, 'scheduled');
      setFollowId(post.id);
    } catch (err: any) {
      setTypefullyState((prev: Record<string, TypefullyState>) => without(prev, post.id));
      setSendError((prev: Record<string, string>) => ({ ...prev, [post.id]: err?.message || 'Typefully dispatch failed' }));
    }
  };

  // The board has one column for each state, so the state filter is for
  // the list and the calendar only.
  const activeStatus: PostStatus | 'all' = viewMode === 'kanban' ? 'all' : statusFilter;
  const query = searchQuery.trim().toLowerCase();

  const filteredPosts = posts.filter((post) => {
    const matchesPlatform = platformFilter === 'all' || post.platform === platformFilter;
    const matchesStatus = activeStatus === 'all' || post.status === activeStatus;
    const matchesSearch =
      query === '' || post.content.toLowerCase().includes(query) || (post.filmTitle ? post.filmTitle.toLowerCase().includes(query) : false);
    return matchesPlatform && matchesStatus && matchesSearch;
  });

  const filtersOn = platformFilter !== 'all' || activeStatus !== 'all' || query !== '';
  const clearFilters = () => {
    setPlatformFilter('all');
    setStatusFilter('all');
    setSearchQuery('');
  };

  // Real posts only. Bundled sample posts are never counted.
  const realPosts = posts.filter((p) => !isSampleId(p.id));
  const notOut = realPosts.filter((p) => p.status !== 'published').length;

  // A post with a platform outside the usual five still gets its filter.
  const platforms: PlatformType[] = [...PLATFORMS];
  for (const post of posts) {
    if (!platforms.includes(post.platform)) platforms.push(post.platform);
  }

  // The dialog shows the post as it is now, not as it was when it opened.
  const openPreview: SocialPost | null = previewPost ? (posts.find((p) => p.id === previewPost.id) ?? null) : null;

  const actions: PostActions = {
    onPreview: setPreviewPost,
    onPolish: onPolishWithAI,
    onEdit: onEditPost,
    onDelete: onDeletePost,
    // The shell marks the post as published in this browser. Nothing is sent.
    onMarkPublished: (postId: string) => onUpdateStatus(postId, 'published'),
    onSendToTypefully: handleSendToTypefully,
    typefully: typefullyState,
    sendError,
    typefullyOff,
  };

  return (
    <div className="space-y-stack animate-rise">
      <ScreenTitle
        label="Social posts"
        title="The Planner"
        em="in this browser"
        counts={
          realPosts.length > 0
            ? [
                { value: realPosts.length, label: realPosts.length === 1 ? 'post' : 'posts' },
                { value: notOut, label: 'not yet out' },
              ]
            : undefined
        }
        lede={
          <>
            The Hub posts nothing by itself. Mark as published only changes the label here.
            {health &&
              (typefullyOff ? (
                <StatusLine
                  as="span"
                  className="mt-2"
                  tone="idle"
                  word="Typefully off"
                  detail={
                    <>
                      Add <code className="t-code text-ink">TYPEFULLY_API_KEY</code> to <code className="t-code text-ink">.env</code> to send drafts
                      from here.
                    </>
                  }
                />
              ) : (
                <StatusLine as="span" className="mt-2" tone="ok" word="Typefully key set" detail="A send puts the copy of a post in your Typefully drafts." />
              ))}
          </>
        }
      />

      {posts.length === 0 ? (
        // No posts: no views and no filters. One honest empty state.
        <EmptyState label="No posts" title="Nothing is planned." action={<Button onClick={onOpenNewPost}>Write a post</Button>}>
          <p>Posts are kept in this browser. Write one here, or let Copilot draft one from a journal entry and add it to the Planner.</p>
        </EmptyState>
      ) : (
        <>
          {/* One toolbar. From 1280px the views and the filters share a row and a rule. */}
          <div className="xl:flex xl:items-end">
            <Tabs
              className="xl:flex-1"
              ariaLabel="Planner views"
              idBase={VIEW_ID_BASE}
              value={viewMode}
              onChange={(id: ViewMode) => setViewMode(id)}
              items={[
                { id: 'kanban', label: 'Board' },
                { id: 'list', label: 'List' },
                { id: 'calendar', label: 'Week' },
              ]}
            />

            <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2.5 xl:mt-0 xl:pl-6 xl:pb-1 xl:border-b xl:border-rule">
              <Field
                dense
                hideLabel
                label="Search the posts"
                type="search"
                value={searchQuery}
                onChange={(e: any) => setSearchQuery(e.target.value)}
                placeholder="Search the posts"
                className={viewMode === 'kanban' ? 'sm:w-60' : 'col-span-2 sm:w-60'}
              />

              {/* Phone: one select. From 640px: a chip for each platform. */}
              <Field
                as="select"
                dense
                hideLabel
                label="Platform"
                value={platformFilter}
                onChange={(e: any) => setPlatformFilter(e.target.value as PlatformType | 'all')}
                className="sm:hidden"
              >
                <option value="all">All platforms</option>
                {platforms.map((pf) => (
                  <option key={pf} value={pf}>
                    {platformLabel(pf)}
                  </option>
                ))}
              </Field>
              <div role="group" aria-label="Platform" className="hidden sm:flex flex-wrap items-center gap-1.5">
                <Chip size="sm" selected={platformFilter === 'all'} onClick={() => setPlatformFilter('all')}>
                  All
                </Chip>
                {platforms.map((pf) => (
                  <Chip
                    key={pf}
                    size="sm"
                    selected={platformFilter === pf}
                    onClick={() => setPlatformFilter(pf)}
                    icon={<PlatformIcon platform={pf} mono={platformFilter === pf} className="w-3.5 h-3.5" />}
                  >
                    {platformLabel(pf)}
                  </Chip>
                ))}
              </div>

              {viewMode !== 'kanban' && (
                <Field
                  as="select"
                  dense
                  hideLabel
                  label="State"
                  value={statusFilter}
                  onChange={(e: any) => setStatusFilter(e.target.value as PostStatus | 'all')}
                  className="sm:w-40"
                >
                  <option value="all">All states</option>
                  {STATUS_ORDER.map((status) => (
                    <option key={status} value={status}>
                      {STATUS_COLUMN[status]}
                    </option>
                  ))}
                </Field>
              )}
            </div>
          </div>

          <p className="sr-only" role="status">
            {filtersOn ? `${filteredPosts.length} of ${posts.length} posts shown.` : ''}
          </p>

          <div role="tabpanel" aria-labelledby={`${VIEW_ID_BASE}-${viewMode}`}>
            {filteredPosts.length === 0 ? (
              <EmptyState
                compact
                label="No match"
                title="No post matches the filters."
                action={
                  <Button size="sm" onClick={clearFilters}>
                    Clear the filters
                  </Button>
                }
              />
            ) : viewMode === 'kanban' ? (
              <PostBoard posts={filteredPosts} actions={actions} />
            ) : viewMode === 'list' ? (
              <PostList posts={filteredPosts} actions={actions} />
            ) : (
              <PostCalendar posts={filteredPosts} actions={actions} />
            )}
          </div>
        </>
      )}

      {openPreview && <PostPreview post={openPreview} actions={actions} onClose={() => setPreviewPost(null)} />}
    </div>
  );
}
