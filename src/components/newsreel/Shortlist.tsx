import React from 'react';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { HotTake, NewsStory } from '../../types';
import { Button, EmptyState, Panel, Tag, cx } from '../ui';
import { StoryImage } from './StoryCard';
import { CATEGORY_META, agoLabel } from './wire';

// The shortlist: the stories the owner printed, as ruled rows.

interface ShortlistProps {
  saved: NewsStory[];
  takes: Record<string, HotTake>;
  /** The story open in the side pane, to mark its row. null on a phone. */
  currentId: string | null;
  onOpen: (story: NewsStory) => void;
  onRemove: (story: NewsStory) => void;
  onBack: () => void;
}

export function Shortlist({ saved, takes, currentId, onOpen, onRemove, onBack }: ShortlistProps) {
  return (
    <Panel
      className="flex-1 min-h-0 flex flex-col"
      bodyClassName="flex-1 min-h-0 overflow-y-auto"
      rule="none"
      title="Shortlist"
      count={saved.length}
      note="Printed stories wait here for the social desk."
    >
      {saved.length === 0 ? (
        <EmptyState
          label="Empty"
          title="Nothing printed yet."
          action={
            <Button icon={<ArrowLeft aria-hidden className="w-4 h-4" />} onClick={onBack}>
              Back to the reel
            </Button>
          }
        >
          Swipe right on a story and it lands here — your shortlist for the social desk.
        </EmptyState>
      ) : (
        <ul className="border-t border-rule">
          {saved.map((s) => {
            const current = currentId === s.id;
            const ago = agoLabel(s.publishedAt);
            return (
              <li
                key={s.id}
                className={cx(
                  'flex items-center gap-1 border-b border-rule lg:border-l-2 transition-colors duration-150',
                  current ? 'border-l-gold bg-raised' : 'border-l-transparent hover:bg-raised/60',
                )}
              >
                <button
                  type="button"
                  onClick={() => onOpen(s)}
                  aria-current={current ? 'true' : undefined}
                  className="flex items-start gap-3 flex-1 min-w-0 text-left py-2.5 lg:pl-2.5"
                >
                  <span className="block w-24 aspect-video overflow-hidden shrink-0 bg-ground">
                    <StoryImage story={s} />
                  </span>
                  <span className="block min-w-0">
                    <span className="block t-label-sm text-muted truncate">
                      <span className="text-gold">{CATEGORY_META[s.category].label}</span> · {s.source}
                      {ago ? ` · ${ago}` : ''}
                    </span>
                    <span className="mt-1 font-display text-ink text-[1.1875rem] leading-[1.14] line-clamp-3">{s.title}</span>
                    {takes[s.id]?.take && (
                      <Tag tone="gold" className="mt-1.5">
                        Take written
                      </Tag>
                    )}
                  </span>
                </button>
                <Button
                  variant="plain"
                  size="sm"
                  iconOnly
                  className="shrink-0 lg:mr-1"
                  onClick={() => onRemove(s)}
                  aria-label={`Remove “${s.title}” from the shortlist`}
                  title="Remove from the shortlist"
                  icon={<Trash2 aria-hidden className="w-4 h-4" />}
                />
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
