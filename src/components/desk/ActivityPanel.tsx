import React from 'react';
import { LiveActivity } from '../../types';
import { isSampleId } from '../../data/sample';
import { PlatformIcon } from '../PlatformIcon';
import { EmptyState, Panel, SampleTag, StatusLine, Tag } from '../ui';
import { Switch } from '../ui/Switch';
import { DESK_SECTION, PLATFORM_NAME, SECTION_ANCHOR } from './parts';

// Post activity. Nothing in the Hub measures engagement, so this section
// has no real rows. The demo feed adds invented rows to preview the
// layout. Every row carries a "Demo" or a "Sample" tag, and no invented
// number is shown.

const SHOWN = 6;

interface ActivityPanelProps {
  activities: LiveActivity[];
  /** The demo feed is running. */
  isSimulating: boolean;
  setIsSimulating: (on: boolean) => void;
}

export function ActivityPanel({ activities, isSimulating, setIsSimulating }: ActivityPanelProps) {
  return (
    <Panel
      id={DESK_SECTION.activity}
      className={SECTION_ANCHOR}
      label="Not measured"
      title="Post activity"
      actions={
        <Switch
          label="Demo feed"
          checked={isSimulating}
          onChange={setIsSimulating}
          title="The demo feed adds invented rows, to preview the layout. They are never stored."
        />
      }
    >
      {/* In the body, not in the head: the switch keeps its place in a narrow column. */}
      <p className="t-meta text-muted mb-3 -mt-1.5">Real per-post engagement needs each platform's API. That is not wired up yet.</p>
      {activities.length === 0 ? (
        <EmptyState compact label="No activity" title="Nothing to show.">
          <p>The demo feed adds invented rows, to preview the layout. They are not real data and they are never stored.</p>
        </EmptyState>
      ) : (
        <>
          <StatusLine
            tone="warn"
            word={isSimulating ? 'Demo feed on' : 'Invented rows'}
            detail="Every row here is invented, to preview the layout. It is not real data."
            live
          />
          <ul className="mt-3 border-t border-rule">
            {activities.slice(0, SHOWN).map((act) => (
              <li key={act.id} className="py-2 border-b border-rule">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 t-label">
                  {isSampleId(act.id) ? <SampleTag /> : <Tag tone="warn">Demo</Tag>}
                  <PlatformIcon platform={act.platform} className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-ink">{PLATFORM_NAME[act.platform] ?? act.platform}</span>
                  <span className="text-muted">{act.timestamp}</span>
                </p>
                <p className="mt-1 t-meta text-ink">
                  <span className="text-gold-light">{act.username}</span> {act.postSnippet}
                </p>
                <p className="t-meta text-muted">{act.filmTitle}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}
