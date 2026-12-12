import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SocialPost } from '../../types';
import { isSampleId } from '../../data/sample';
import { PlatformIcon, platformLabel } from '../PlatformIcon';
import { Button, Kicker, SampleTag, Stamp, cx } from '../ui';
import { PostActions, STATUS_WORD, filmTitleOf, formatTime, plural, postDate } from './parts';

// The calendar: one real week, Monday to Sunday. A post sits on the day
// and at the time of its own planned date. Nothing is placed by guess.
// The week opens on today. The owner can step a week at a time.

/** Monday 00:00 of the week that holds the date, in local time. */
function startOfWeek(date: Date): Date {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day;
}

function addDays(date: Date, count: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + count);
  return next;
}

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** "December 7 to 13, 2026", "December 28 to January 3, 2027". */
function weekTitle(first: Date, last: Date): string {
  const month = (d: Date) => d.toLocaleDateString([], { month: 'long' });
  if (first.getFullYear() !== last.getFullYear()) {
    return `${month(first)} ${first.getDate()}, ${first.getFullYear()} to ${month(last)} ${last.getDate()}, ${last.getFullYear()}`;
  }
  if (first.getMonth() !== last.getMonth()) {
    return `${month(first)} ${first.getDate()} to ${month(last)} ${last.getDate()}, ${last.getFullYear()}`;
  }
  return `${month(first)} ${first.getDate()} to ${last.getDate()}, ${last.getFullYear()}`;
}

interface Dated {
  post: SocialPost;
  date: Date;
}

function DayPost({ item, actions }: { item: Dated; actions: PostActions }) {
  const { post, date } = item;
  const title = filmTitleOf(post);
  return (
    <button
        type="button"
        onClick={() => actions.onPreview(post)}
        aria-label={`${formatTime(date)}, ${platformLabel(post.platform)}, ${title || 'post'}, ${STATUS_WORD[post.status] ?? post.status}. Look at the copy.`}
        className="block w-full text-left py-2.5 lg:px-2 lg:-mx-2 lg:w-[calc(100%+1rem)] hover:bg-raised/70 transition-colors duration-150"
      >
        <span className="flex items-center gap-1.5 t-label text-gold">
          <PlatformIcon platform={post.platform} className="w-3.5 h-3.5 shrink-0" />
          <span className="tabular-nums">{formatTime(date)}</span>
        </span>
        {title && <span className="block font-display text-lg leading-[1.15] text-ink mt-1 break-words">{title}</span>}
        {/* No display class here: line-clamp sets its own. */}
        <span className={cx('t-meta text-muted mt-0.5 break-words', title ? 'line-clamp-2' : 'line-clamp-3')}>{post.content}</span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5">
          <span className="t-label-sm text-muted">{STATUS_WORD[post.status] ?? post.status}</span>
          {isSampleId(post.id) && <SampleTag />}
        </span>
      </button>
  );
}

export function PostCalendar({ posts, actions }: { posts: SocialPost[]; actions: PostActions }) {
  const today = new Date();
  const thisWeek = startOfWeek(today);
  const [weekStart, setWeekStart]: [Date, (next: Date) => void] = useState(() => startOfWeek(new Date()));

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekEnd = addDays(weekStart, 7);
  const isThisWeek = sameDay(weekStart, thisWeek);

  const dated: Dated[] = [];
  let undated = 0;
  for (const post of posts) {
    const date = postDate(post);
    if (date) dated.push({ post, date });
    else undated += 1;
  }
  dated.sort((a, b) => a.date.getTime() - b.date.getTime());

  const inWeek = dated.filter((d) => d.date >= weekStart && d.date < weekEnd);
  const earlier = dated.filter((d) => d.date < weekStart);
  const later = dated.filter((d) => d.date >= weekEnd);

  // The nearest week that has a post: the next one, else the last one before.
  const nearest = later[0]?.date ?? earlier[earlier.length - 1]?.date ?? null;

  const elsewhere: string[] = [];
  if (earlier.length > 0) elsewhere.push(`${earlier.length} earlier`);
  if (later.length > 0) elsewhere.push(`${later.length} later`);

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 mb-4">
        <div className="min-w-0">
          <Kicker className="mb-1.5">{isThisWeek ? 'This week' : 'Week of'}</Kicker>
          <h2 className="t-headline text-ink">
            {weekTitle(days[0], days[6])}
          </h2>
          <p className="t-meta text-muted mt-1.5">
            {inWeek.length === 0 ? 'Nothing is planned for this week.' : `${plural(inWeek.length, 'post', 'posts')} planned for this week.`}
            {elsewhere.length > 0 && ` ${elsewhere.join(', ')}.`}
            {undated > 0 && ` ${plural(undated, 'post has', 'posts have')} no date and ${undated === 1 ? 'is' : 'are'} in the list only.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {inWeek.length === 0 && nearest && (
            <Button size="sm" onClick={() => setWeekStart(startOfWeek(nearest))}>
              Go to the nearest post
            </Button>
          )}
          <Button variant="plain" size="sm" icon={<ChevronLeft aria-hidden className="w-4 h-4" />} onClick={() => setWeekStart(addDays(weekStart, -7))}>
            Earlier
          </Button>
          <Button variant="plain" size="sm" disabled={isThisWeek} onClick={() => setWeekStart(thisWeek)}>
            This week
          </Button>
          <Button variant="plain" size="sm" iconRight={<ChevronRight aria-hidden className="w-4 h-4" />} onClick={() => setWeekStart(addDays(weekStart, 7))}>
            Later
          </Button>
        </div>
      </header>

      {/* Phone: seven ruled rows. From 1024px: seven ruled columns. */}
      <ol className="border-t border-rule-strong lg:grid lg:grid-cols-7">
        {days.map((day, i) => {
          const isToday = sameDay(day, today);
          const items = inWeek.filter((d) => sameDay(d.date, day));
          const dayName = day.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
          return (
            <li
              key={day.getTime()}
              aria-label={`${dayName}${isToday ? ', today' : ''}`}
              className={cx(
                'flex gap-4 border-b border-rule py-2.5 min-w-0',
                'lg:flex-col lg:gap-0 lg:py-0 lg:px-3 lg:min-h-72 lg:border-b-rule-strong',
                i > 0 && 'lg:border-l lg:border-l-rule',
                i === 0 && 'lg:pl-0',
                i === 6 && 'lg:pr-0',
              )}
            >
              <div className="flex items-center justify-between gap-2 w-[5.25rem] shrink-0 self-start h-9 lg:w-auto lg:self-auto lg:h-[3.25rem] lg:border-b lg:border-rule">
                {/* Today has the word under the weekday, at every width. */}
                <span className={cx('t-label-lg', isToday ? 'text-gold' : 'text-muted')}>
                  {day.toLocaleDateString([], { weekday: 'short' })}
                  {isToday && <span className="block t-label-sm leading-none mt-0.5">Today</span>}
                </span>
                {isToday ? (
                  <Stamp value={day.getDate()} size="row" srLabel={`Today, ${dayName}`} />
                ) : (
                  <span aria-hidden className="font-display text-[1.75rem] leading-none text-ink tabular-nums">
                    {day.getDate()}
                  </span>
                )}
              </div>

              {items.length === 0 ? (
                // A phone row says it in words. A desktop column stays blank.
                <p className="flex-1 t-meta text-faint self-center lg:sr-only">Nothing planned</p>
              ) : (
                <ul className="flex-1 min-w-0 -my-2.5 lg:my-0">
                  {items.map((item) => (
                    <li key={item.post.id} className="border-b border-rule last:border-b-0">
                      <DayPost item={item} actions={actions} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
