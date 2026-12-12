import React from 'react';
import { RefreshCw } from 'lucide-react';
import { Button, DataTable, EmptyState, Panel, StatusLine, Tag } from '../ui';
import type { Column } from '../ui';
import { DESK_SECTION, EnvText, SECTION_ANCHOR, failureKind, shortDay } from './parts';

// Awaiting review: the site drafts that Dispatch and Claude wrote.
// The list comes from GET /api/wordpress/drafts. The Desk loads it and
// passes it in, because the Desk title shows the same count.

// One row of GET /api/wordpress/drafts.
export interface SiteDraft {
  id: number;
  title: string;
  postType: string;
  modified: string;
  editUrl: string;
  previewUrl: string;
}

const TYPE_LABEL: Record<string, string> = { review: 'Review', journal: 'Journal', posts: 'Post', post: 'Post' };
const SHOWN = 8;

interface DraftsPanelProps {
  /** null while loading, and when the request failed. */
  drafts: SiteDraft[] | null;
  /** The server's own words when the request failed. */
  error: string | null;
  /** HTTP status of the failed request. */
  errorStatus: number | null;
  loading: boolean;
  onRefresh: () => void;
}

const columns: Array<Column<SiteDraft>> = [
  {
    key: 'title',
    head: 'Draft',
    primary: true,
    cell: (d) => <h3 className="t-subhead text-ink">{d.title}</h3>,
  },
  {
    key: 'type',
    head: 'Type',
    width: '6.5rem',
    cell: (d) => <Tag tone="gold">{TYPE_LABEL[d.postType] || d.postType}</Tag>,
  },
  {
    key: 'changed',
    head: 'Changed',
    width: '6rem',
    cell: (d) => {
      const day = shortDay(d.modified);
      return day ? <span className="t-meta text-muted whitespace-nowrap">{day}</span> : null;
    },
  },
  {
    key: 'open',
    head: 'Open',
    headHidden: true,
    align: 'right',
    width: '11.5rem',
    cell: (d) => (
      <span className="inline-flex gap-1.5">
        <Button variant="plain" size="sm" href={d.previewUrl} target="_blank" rel="noreferrer" aria-label={`Preview: ${d.title}`}>
          Preview
        </Button>
        <Button size="sm" href={d.editUrl} target="_blank" rel="noreferrer" aria-label={`Edit on the site: ${d.title}`}>
          Edit
        </Button>
      </span>
    ),
  },
];

export function DraftsPanel({ drafts, error, errorStatus, loading, onRefresh }: DraftsPanelProps) {
  const failure = failureKind(errorStatus);

  return (
    <Panel
      id={DESK_SECTION.drafts}
      className={SECTION_ANCHOR}
      label="Site drafts"
      title="Awaiting review"
      count={drafts !== null ? drafts.length : null}
      note="Drafts from Dispatch and Claude. Review each one on the site, then publish it there."
      actions={
        <Button
          variant="plain"
          size="sm"
          iconOnly
          loading={loading}
          onClick={onRefresh}
          aria-label="Refresh drafts"
          title="Refresh drafts"
          icon={<RefreshCw aria-hidden className="w-4 h-4" />}
        />
      }
    >
      {error && (
        <EmptyState compact tone={failure.tone} label={failure.label} title="The drafts did not load.">
          <p>
            <EnvText text={error} />
          </p>
        </EmptyState>
      )}

      {drafts === null && !error && <StatusLine tone="busy" word="Loading" detail="Asking the site for drafts." live />}

      {drafts !== null && (
        <>
          <DataTable
            caption="Site drafts awaiting review"
            columns={columns}
            rows={drafts.slice(0, SHOWN)}
            rowKey={(d) => `${d.postType}-${d.id}`}
            empty={
              <EmptyState compact label="No drafts" title="The desk is clear.">
                <p>Nothing is awaiting review.</p>
              </EmptyState>
            }
          />
          {drafts.length > SHOWN && (
            <p className="t-meta text-muted mt-3">
              The {SHOWN} newest of {drafts.length} drafts. The rest are in wp-admin.
            </p>
          )}
        </>
      )}
    </Panel>
  );
}
