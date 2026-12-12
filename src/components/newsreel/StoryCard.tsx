import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { Play } from 'lucide-react';
import { HotTake, NewsStory } from '../../types';
import { BillingRow, Kicker, Tag, cx } from '../ui';
import { CATEGORY_META, agoLabel, artCredit, isFresh } from './wire';

export interface StoryCardHandle {
  fling: (dir: 1 | -1) => void;
}

interface StoryCardProps {
  story: NewsStory;
  take?: HotTake | null;
  depth: number; // 0 = the card on top of the deck
  enterFrom?: 1 | -1 | 0; // slides back in from this side after an undo
  onDecide: (dir: 1 | -1) => void;
  onOpen: () => void;
  // React 19 passes the ref as a prop. The deck calls fling() through it.
  ref?: React.Ref<StoryCardHandle>;
  // The deck keys each card by story id. (The repo has no React types, so a
  // plain function component must name the key itself.)
  key?: string;
}

const SWIPE_POWER = 120;

// The frame ratio follows the shape of the card: 3:2 on a tall card, 16:9
// as a rule, scope (2.39:1) on a short one. The bands do not overlap, so
// the order of the rules does not matter. The frame never takes more than
// 55% of the card (40% of a very short one), so the billing block stays in view.
const FRAME =
  'relative shrink-0 w-full max-h-[55cqh] overflow-hidden bg-ground aspect-video ' +
  '[@container_(max-aspect-ratio:0.7199)]:aspect-[3/2] ' +
  '[@container_(min-aspect-ratio:0.9)]:aspect-[2.39/1] ' +
  '[@container_(max-height:16rem)]:max-h-[40cqh]';

// The headline gives up a line on a short card, so the billing block stays in view.
const HEADLINE =
  'shrink-0 t-headline text-ink text-balance mt-1.5 line-clamp-4 ' +
  '[@container_(min-height:20.001rem)_and_(max-height:26rem)]:line-clamp-3 ' +
  '[@container_(max-height:20rem)]:line-clamp-2';

// Whole lines only. Each band of free height shows one more line (8px
// above; 18px lines for the summary, 24px lines for the take). With room
// for four larger lines, the summary is set at 15px.
const SUMMARY_LINES =
  'hidden pt-2 font-text text-[0.8125rem] leading-[1.125rem] text-muted ' +
  '[@container_(min-height:1.625rem)_and_(max-height:2.749rem)]:line-clamp-1 ' +
  '[@container_(min-height:2.75rem)_and_(max-height:3.874rem)]:line-clamp-2 ' +
  '[@container_(min-height:3.875rem)_and_(max-height:4.999rem)]:line-clamp-3 ' +
  '[@container_(min-height:5rem)_and_(max-height:7.374rem)]:line-clamp-4 ' +
  '[@container_(min-height:7.375rem)]:line-clamp-5 ' +
  '[@container_(min-height:6rem)]:text-[0.9375rem] [@container_(min-height:6rem)]:leading-[1.375rem]';
const TAKE_LINES =
  'hidden pt-2 font-display italic text-gold-light text-[1.1875rem] leading-6 ' +
  '[@container_(min-height:2rem)_and_(max-height:3.499rem)]:line-clamp-1 ' +
  '[@container_(min-height:3.5rem)_and_(max-height:4.999rem)]:line-clamp-2 ' +
  '[@container_(min-height:5rem)_and_(max-height:6.499rem)]:line-clamp-3 ' +
  '[@container_(min-height:6.5rem)]:line-clamp-4';

// The typographic plate: stands in for a story with no usable art. Never a
// stock photo. The type scales with the frame, so it also works in a thumb.
export function PosterFallback({ story, className = '' }: { story: NewsStory; className?: string }) {
  return (
    <div className={cx('relative w-full h-full overflow-hidden bg-raised [container-type:inline-size]', className)}>
      <div aria-hidden className="absolute inset-[4cqw] border border-rule-gold" />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-[2cqw] px-[9cqw] text-center">
        <span className="font-display italic text-gold leading-[1.02] line-clamp-3 text-[clamp(0.8125rem,9cqw,3rem)]">
          {story.film?.title || story.source}
        </span>
        <span className="font-label uppercase tracking-label text-muted leading-none text-[clamp(0.75rem,3cqw,0.875rem)] [@container_(max-width:11rem)]:hidden">
          No art on the wire
        </span>
      </div>
    </div>
  );
}

export function StoryImage({ story, className = '', eager }: { story: NewsStory; className?: string; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [story.image?.url]);
  if (!story.image || failed) return <PosterFallback story={story} className={className} />;
  return (
    <img
      key={story.image.url} // fresh element per image: never show the last story's photo while this one loads
      src={story.image.url}
      alt={story.film ? `${story.film.title} — ${story.image.credit}` : story.title}
      referrerPolicy="no-referrer"
      loading={eager ? 'eager' : 'lazy'}
      draggable={false}
      onError={() => setFailed(true)}
      className={cx('w-full h-full object-cover', className)}
    />
  );
}

// One story as a title card: the frame in a film ratio, a notch with the
// desk word, the headline, then the billing block with the credit line.
export function StoryCard({ story, take, depth, enterFrom = 0, onDecide, onOpen, ref }: StoryCardProps) {
  const reduceMotion = useReducedMotion();
  const x = useMotionValue(enterFrom ? enterFrom * 520 : 0);
  const rotate = useTransform(x, [-360, 0, 360], [-10, 0, 10]);
  const printOpacity = useTransform(x, [24, SWIPE_POWER], [0, 1]);
  const cutOpacity = useTransform(x, [-SWIPE_POWER, -24], [1, 0]);
  const flinging = useRef(false);
  const dragged = useRef(0);

  useEffect(() => {
    if (enterFrom) animate(x, 0, { type: 'spring', stiffness: 260, damping: 28 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fling = useCallback(
    (dir: 1 | -1) => {
      if (flinging.current) return;
      flinging.current = true;
      const distance = (typeof window !== 'undefined' ? window.innerWidth : 900) * 0.8 + 320;
      animate(x, dir * distance, { duration: reduceMotion ? 0.12 : 0.3, ease: [0.32, 0.72, 0, 1] }).then(() =>
        onDecide(dir)
      );
    },
    [x, onDecide, reduceMotion]
  );

  useImperativeHandle(ref, () => ({ fling }), [fling]);

  const isTop = depth === 0;
  const meta = CATEGORY_META[story.category];
  const art = artCredit(story);

  return (
    <motion.article
      aria-hidden={!isTop}
      aria-label={isTop ? `${meta.label} from ${story.source}: ${story.title}` : undefined}
      drag={isTop ? 'x' : false}
      dragMomentum={false}
      onPointerDown={() => {
        dragged.current = 0;
      }}
      onDrag={(_, info) => {
        dragged.current = Math.max(dragged.current, Math.abs(info.offset.x));
      }}
      onDragEnd={(_, info) => {
        const power = info.offset.x + info.velocity.x * 0.2;
        if (power > SWIPE_POWER) fling(1);
        else if (power < -SWIPE_POWER) fling(-1);
        else animate(x, 0, { type: 'spring', stiffness: 380, damping: 30 });
      }}
      onClick={() => {
        if (isTop && dragged.current < 6) onOpen();
      }}
      style={{ x: isTop ? x : 0, rotate: isTop ? rotate : 0, zIndex: 10 - depth }}
      initial={false}
      animate={{ scale: 1 - depth * 0.045, y: depth * 16, opacity: depth > 2 ? 0 : 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      className={cx(
        'reel-card absolute inset-0 flex flex-col overflow-hidden bg-surface border border-rule select-none [container-type:size]',
        isTop ? 'cursor-grab active:cursor-grabbing touch-pan-y shadow-lift' : 'pointer-events-none',
      )}
    >
      {/* The frame, in a film ratio picked by the shape of the card. */}
      <div className={FRAME}>
        <div className="absolute inset-0">
          <StoryImage story={story} eager={depth < 2} />
        </div>

        {/* Swipe stamps */}
        {isTop && (
          <>
            <motion.div
              aria-hidden
              style={{ opacity: printOpacity }}
              className="absolute top-14 left-4 -rotate-6 px-3 pt-1.5 pb-1 border-2 border-gold bg-ground text-gold font-label uppercase text-3xl leading-none tracking-label"
            >
              Print it
            </motion.div>
            <motion.div
              aria-hidden
              style={{ opacity: cutOpacity }}
              className="absolute top-14 right-4 rotate-6 px-3 pt-1.5 pb-1 border-2 border-bad bg-ground text-bad font-label uppercase text-3xl leading-none tracking-label"
            >
              Cut
            </motion.div>
          </>
        )}
      </div>

      {/* The title card */}
      <div className="relative flex-1 min-h-0 flex flex-col px-4 sm:px-5">
        {/* The notch: the desk word, cut into the lower-left corner of the frame. */}
        <div className="shrink-0 self-start -ml-4 sm:-ml-5 pl-4 sm:pl-5 pr-3 -mt-8 h-8 flex items-center gap-2 bg-surface max-w-[calc(100%+1rem)]">
          <Kicker as="span">{meta.label}</Kicker>
          {isFresh(story.publishedAt) && (
            <Tag tone="live" dot>
              Just in
            </Tag>
          )}
          {story.trailer && (
            <Tag tone="gold">
              <Play aria-hidden className="w-2.5 h-2.5 fill-current" /> Trailer
            </Tag>
          )}
        </div>

        <h2 className={cx(HEADLINE, story.title.length > 96 && 'sm:text-[1.75rem]')}>{story.title}</h2>

        {/* The take, or the outlet's summary. It gets the room that is left
            and shows as many whole lines as fit. */}
        <div className="flex-1 min-h-0 overflow-hidden [container-type:size]">
          {take?.take ? (
            <p className={TAKE_LINES}>“{take.take}”</p>
          ) : (
            story.summary && <p className={SUMMARY_LINES}>{story.summary}</p>
          )}
        </div>

        {/* The billing block, at the same place on every card: who filed it
            and when, then the credit line with the image class in words. */}
        <div className="shrink-0 border-t border-rule pt-2.5 pb-3 space-y-2">
          <BillingRow
            size="sm"
            items={[
              { role: 'Source', value: story.source },
              { role: 'Filed', value: agoLabel(story.publishedAt) },
              { role: 'On', value: story.coverage > 1 ? `${story.coverage} outlets` : '' },
            ]}
          />
          <p className="flex items-center gap-2 min-w-0 t-label-sm text-muted">
            {art ? (
              <>
                <Tag tone={art.official ? 'gold' : 'plain'} className="shrink-0">
                  {art.label}
                </Tag>
                <span className="truncate">
                  {art.credit} · {art.rule}
                </span>
              </>
            ) : (
              <span>No art on the wire</span>
            )}
          </p>
        </div>
      </div>

      {/* Cards waiting in the stack sit in shade (opaque, so they never bleed through) */}
      <motion.div
        aria-hidden
        initial={false}
        animate={{ opacity: depth === 0 ? 0 : Math.min(0.75, 0.35 + depth * 0.2) }}
        className="absolute inset-0 z-20 bg-scrim pointer-events-none"
      />
    </motion.article>
  );
}
