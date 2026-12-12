import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Play, Star } from 'lucide-react';
import { HotTake, NewsStory, Spice, WorkshopThread } from '../../types';
import { BillingRow, Button, Kicker, Panel, Tag } from '../ui';
import { TakeWorkshop } from './TakeWorkshop';
import { StoryImage } from './StoryCard';
import { DispatchIntegrations, DispatchPanel } from './DispatchPanel';
import { CATEGORY_META, agoLabel, artCredit, isFresh } from './wire';

interface StoryDetailProps {
  story: NewsStory;
  take: HotTake | null;
  takeLoading: boolean;
  takeError: string | null;
  spice: Spice;
  onSpice: (spice: Spice) => void;
  onGetTake: (regenerate?: boolean) => void;
  saved: boolean;
  onToggleSave: () => void;
  integrations: DispatchIntegrations | null;
  thread: WorkshopThread;
  onThread: (update: (thread: WorkshopThread) => WorkshopThread) => void;
  onTake: (take: HotTake) => void;
}

// Tap-to-play: a still until asked, then the official upload via
// youtube-nocookie (no tracking cookies until you press play).
function TrailerPlayer({ story }: { story: NewsStory }) {
  const [playing, setPlaying] = useState(false);
  useEffect(() => setPlaying(false), [story.id]);
  const trailer = story.trailer!;
  if (playing) {
    return (
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${trailer.youtubeId}?autoplay=1&rel=0&playsinline=1&modestbranding=1`}
        title={trailer.name}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        className="absolute inset-0 w-full h-full"
      />
    );
  }
  return (
    <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0 w-full h-full" aria-label={`Play ${trailer.name}`}>
      <img
        key={trailer.youtubeId}
        src={`https://i.ytimg.com/vi/${trailer.youtubeId}/hqdefault.jpg`}
        alt=""
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
      />
      {/* The scrim keeps the play mark readable on a bright still. */}
      <span aria-hidden className="absolute inset-0 bg-scrim/35 transition-opacity duration-150 group-hover:opacity-60" />
      {/* The play mark sits in a notch cut into the lower-left corner of the frame. */}
      <span className="absolute left-0 bottom-0 flex items-center gap-2.5 bg-ground text-gold pl-3 pr-4 h-12 font-label uppercase tracking-label text-base leading-none transition-colors duration-150 group-hover:text-gold-light">
        <Play aria-hidden className="w-4 h-4 fill-current" /> Play the trailer
      </span>
    </button>
  );
}

// One story, fully opened: the frame, the title card, what the outlet
// reported, the take, the film, the dispatch desk and the ways out.
export function StoryDetail({
  story,
  take,
  takeLoading,
  takeError,
  spice,
  onSpice,
  onGetTake,
  saved,
  onToggleSave,
  integrations,
  thread,
  onThread,
  onTake,
}: StoryDetailProps) {
  const meta = CATEGORY_META[story.category];
  const film = story.film;
  const art = artCredit(story);

  return (
    <div className="@container space-y-stack">
      {/* The frame beside the title card. They stack in a narrow column. */}
      <div className="grid gap-4 @2xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] @2xl:gap-6 @2xl:items-start">
        <figure>
          <div className="relative aspect-video overflow-hidden bg-ground">
            {story.trailer ? <TrailerPlayer story={story} /> : <StoryImage story={story} eager />}
          </div>
          {/* The credit line. It says which image class this is. */}
          <figcaption className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 t-label-sm text-muted">
            {story.trailer ? (
              <>
                <Tag tone="gold">Official trailer</Tag>
                <span>{story.trailer.credit} · official channel</span>
              </>
            ) : art ? (
              <>
                <Tag tone={art.official ? 'gold' : 'plain'}>{art.label}</Tag>
                <span>
                  {art.credit} · {art.rule}
                </span>
              </>
            ) : (
              <span>No art on the wire for this one</span>
            )}
          </figcaption>
        </figure>

        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Kicker as="span">{meta.label}</Kicker>
            {isFresh(story.publishedAt) && (
              <Tag tone="live" dot>
                Just in
              </Tag>
            )}
          </div>
          <h2 className="t-display text-ink text-balance text-[1.75rem] leading-[1.04] @2xl:text-[2.25rem]">{story.title}</h2>
          <BillingRow
            size="sm"
            items={[
              { role: 'Source', value: story.source },
              { role: 'Filed', value: agoLabel(story.publishedAt) },
              { role: 'By', value: story.author },
              { role: 'On', value: story.coverage > 1 ? `${story.coverage} outlets` : '' },
            ]}
          />
        </div>
      </div>

      {/* The facts: the outlet's own words, credited */}
      {story.summary && (
        <section>
          <Kicker as="h3" tone="muted" className="mb-1.5">
            What {story.source} reported
          </Kicker>
          <p className="t-body text-ink max-w-[72ch]">{story.summary}</p>
        </section>
      )}

      <TakeWorkshop
        story={story}
        take={take}
        takeLoading={takeLoading}
        takeError={takeError}
        spice={spice}
        onSpice={onSpice}
        onGetTake={onGetTake}
        thread={thread}
        onThread={onThread}
        onTake={onTake}
      />

      {/* About the film (TMDB) */}
      {film && (
        <Panel
          level={3}
          label="The film"
          title={
            <>
              {film.title}
              {film.year && <span className="text-muted"> ({film.year})</span>}
            </>
          }
          actions={
            <Button
              variant="plain"
              size="sm"
              href={film.tmdbUrl}
              target="_blank"
              rel="noreferrer"
              iconRight={<ArrowUpRight aria-hidden className="w-4 h-4" />}
            >
              TMDB
            </Button>
          }
        >
          <div className="flex gap-4">
            {film.poster && (
              <img
                src={film.poster}
                alt={`${film.title} poster`}
                referrerPolicy="no-referrer"
                className="w-16 aspect-[2/3] object-cover shrink-0 bg-ground"
              />
            )}
            <div className="min-w-0 space-y-2">
              <BillingRow
                size="sm"
                items={[
                  {
                    role: 'Release',
                    value: film.releaseDate
                      ? new Date(`${film.releaseDate}T12:00:00`).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
                      : '',
                  },
                  { role: 'Studio', value: film.studio },
                ]}
              />
              {film.overview && <p className="t-meta text-muted line-clamp-3 max-w-[72ch]">{film.overview}</p>}
            </div>
          </div>
        </Panel>
      )}

      {/* Dispatch */}
      <Panel level={3} title="Dispatch">
        <DispatchPanel story={story} take={take} integrations={integrations} />
      </Panel>

      {/* Exits */}
      <div className="flex flex-wrap gap-2 border-t border-rule pt-4 pb-2">
        <Button
          variant="plain"
          href={story.url}
          target="_blank"
          rel="noreferrer"
          className="flex-1 min-w-[10rem]"
          iconRight={<ArrowUpRight aria-hidden className="w-4 h-4" />}
        >
          {story.kind === 'trailers' ? 'Watch on YouTube' : `Read at ${story.source}`}
        </Button>
        {story.trailer && story.kind !== 'trailers' && (
          <Button
            variant="plain"
            href={story.trailer.url}
            target="_blank"
            rel="noreferrer"
            className="flex-1 min-w-[10rem]"
            iconRight={<ArrowUpRight aria-hidden className="w-4 h-4" />}
          >
            Trailer on YouTube
          </Button>
        )}
        <Button
          onClick={onToggleSave}
          aria-pressed={saved}
          className="flex-1 min-w-[10rem]"
          icon={<Star aria-hidden className={saved ? 'w-4 h-4 fill-current' : 'w-4 h-4'} />}
        >
          {saved ? 'On the shortlist' : 'Shortlist it'}
        </Button>
      </div>
    </div>
  );
}
