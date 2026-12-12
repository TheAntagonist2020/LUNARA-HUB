import React, { useState } from 'react';
import { Check, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  BillingRow,
  Button,
  Chip,
  Column,
  DataTable,
  EmptyState,
  Field,
  GoldLeaf,
  Kicker,
  LetterBoard,
  LetterBoardText,
  Modal,
  Panel,
  Rule,
  SampleBanner,
  SampleTag,
  ScreenTitle,
  Stamp,
  StatusLine,
  Tabs,
  Tag,
} from './index';

// The specimen sheet. It shows every primitive once, for engineers.
// Open it at http://localhost:3000/?specimen (see src/main.tsx).
// Every value here is an example. The sheet says so at the top.

interface Row {
  id: string;
  title: string;
  kind: string;
  date: string;
  words: number;
  state: 'ok' | 'warn';
}

const ROWS: Row[] = [
  { id: 'a', title: 'Example headline one, set in the display face', kind: 'Review', date: 'Dec 1', words: 1240, state: 'ok' },
  { id: 'b', title: 'Example headline two', kind: 'Journal', date: 'Nov 28', words: 410, state: 'warn' },
  { id: 'c', title: 'Example headline three, a longer line that wraps on a phone', kind: 'Journal', date: 'Nov 20', words: 388, state: 'ok' },
];

const COLUMNS: Array<Column<Row>> = [
  { key: 'title', head: 'Title', primary: true, cell: (r) => <span className="t-subhead">{r.title}</span> },
  { key: 'kind', head: 'Kind', width: '7rem', cell: (r) => <Tag>{r.kind}</Tag> },
  { key: 'date', head: 'Date', width: '6rem', cell: (r) => r.date },
  { key: 'words', head: 'Words', width: '6rem', numeric: true, cell: (r) => r.words.toLocaleString() },
  {
    key: 'state',
    head: 'State',
    width: '9rem',
    cell: (r) => <StatusLine as="span" size="sm" tone={r.state} word={r.state === 'ok' ? 'Ready' : 'Needs art'} />,
  },
  {
    key: 'do',
    head: 'Actions',
    headHidden: true,
    width: '3rem',
    align: 'right',
    cell: () => <Button variant="plain" size="sm" iconOnly aria-label="Delete the example row" icon={<Trash2 className="w-4 h-4" />} />,
  },
];

function Block({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <section className="py-stack border-t border-rule">
      <Kicker tone="faint" size="sm" className="mb-3">
        {name}
      </Kicker>
      {children}
    </section>
  );
}

export default function Specimen() {
  const [tab, setTab] = useState<'one' | 'two' | 'three'>('one');
  const [chip, setChip] = useState('all');
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('An example line of post copy, set on the letter board.');
  const [name, setName] = useState('');

  return (
    <div className="hub-container py-6 pb-24">
      <SampleBanner detail="Every value on this sheet is an example for engineers." />

      <ScreenTitle
        className="mt-6"
        label="UI primitives"
        title="Specimen"
        em="sheet"
        counts={[
          { value: 18, label: 'primitives' },
          { value: null, label: 'dropped when null' },
        ]}
        lede="One of each. Import them from src/components/ui."
        actions={
          <>
            <Button variant="outline" icon={<RefreshCw className="w-4 h-4" />}>
              Refresh
            </Button>
            <Button variant="gold" icon={<Plus className="w-4 h-4" />}>
              New post
            </Button>
          </>
        }
      />

      <Block name="GoldLeaf">
        <GoldLeaf
          label="The desk tonight"
          doors={[
            { value: 12, label: 'Pitches waiting', verb: 'Open the pitches', onClick: () => {} },
            { value: 3, label: 'Drafts to review', verb: 'Open the drafts', onClick: () => {} },
            { value: null, label: 'Posts queued', detail: 'Buffer is not connected' },
            { value: 40, label: 'Journal entries', verb: 'Open the Journal', onClick: () => {} },
          ]}
          note="A missing value shows a dash and its reason."
        />
      </Block>

      <Block name="Panel, BillingRow, Stamp, Tag">
        <div className="grid gap-gutter md:grid-cols-2">
          <Panel
            label="Section label"
            title="A ruled panel"
            count={3}
            note="A panel is a ruled section. It has no box."
            actions={<Button variant="outline" size="sm">Action</Button>}
          >
            <div className="flex items-start gap-4">
              <Stamp value={4.5} outOf={5} size="lead" />
              <div className="min-w-0 space-y-3">
                <p className="t-headline">An example headline</p>
                <BillingRow
                  items={[
                    { role: 'Directed by', value: 'Example Name' },
                    { role: 'Released', value: '2026' },
                    { role: 'Dropped', value: '' },
                    { role: 'Source', value: 'lunarafilm.com', href: 'https://lunarafilm.com' },
                  ]}
                />
                <p className="flex flex-wrap gap-2">
                  <Tag>Plain</Tag>
                  <Tag tone="gold">Gold</Tag>
                  <Tag tone="solid">Solid</Tag>
                  <Tag tone="ok" dot>Ready</Tag>
                  <Tag tone="warn" dot>Waiting</Tag>
                  <Tag tone="bad" dot>Failed</Tag>
                  <Tag tone="live" dot>Live</Tag>
                  <SampleTag />
                </p>
              </div>
            </div>
          </Panel>
          <Panel surface rule="ink" label="Surface panel" title="One level of fill" level={3}>
            <BillingRow
              stacked
              size="sm"
              items={[
                { role: 'Site', value: 'lunarafilm.com' },
                { role: 'AI', value: 'Claude' },
                { role: 'Wire', value: '9 feeds' },
              ]}
            />
            <div className="mt-4 flex items-center gap-3">
              <Stamp value={7} size="row" />
              <Stamp value={82} size="card" variant="outline" srLabel="Rank 82, an estimate" />
              <Stamp value={null} />
              <span className="t-meta text-muted">Row, card outline, and a null stamp that renders nothing.</span>
            </div>
          </Panel>
        </div>
      </Block>

      <Block name="Button">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="gold">Gold</Button>
          <Button>Outline</Button>
          <Button variant="plain">Plain</Button>
          <Button variant="danger">Danger</Button>
          <Button size="sm">Small</Button>
          <Button variant="gold" size="lg">
            Large
          </Button>
          <Button variant="gold" loading loadingLabel="Saving">
            Save
          </Button>
          <Button disabled>Disabled</Button>
          <Button variant="outline" iconOnly aria-label="Confirm" icon={<Check className="w-4 h-4" />} />
          <Button variant="outline" href="https://lunarafilm.com" target="_blank" rel="noreferrer">
            A link
          </Button>
        </div>
      </Block>

      <Block name="Tabs, Chip">
        <Tabs
          ariaLabel="Example views"
          value={tab}
          onChange={setTab}
          items={[
            { id: 'one', label: 'Board', count: 5 },
            { id: 'two', label: 'List' },
            { id: 'three', label: 'Calendar', disabled: true },
          ]}
        />
        <div className="mt-4 flex flex-wrap gap-2">
          {[
            ['all', 'All', 122],
            ['trailers', 'Trailers', 23],
            ['casting', 'Casting', 12],
            ['none', 'No count', null],
          ].map(([id, label, count]) => (
            <Chip key={id as string} selected={chip === id} count={count as number | null} onClick={() => setChip(id as string)}>
              {label}
            </Chip>
          ))}
        </div>
      </Block>

      <Block name="StatusLine, Kicker, Rule">
        <div className="grid gap-2 md:grid-cols-2">
          <StatusLine tone="ok" word="Ready" detail="Typefully accepted the key." />
          <StatusLine tone="warn" word="Not set" detail="Add TMDB_API_KEY to .env." />
          <StatusLine tone="error" word="Failed" detail="The site did not answer." />
          <StatusLine tone="idle" word="Off" detail="Buffer has no key." />
          <StatusLine tone="live" word="Live" detail="The wire refreshed 2 minutes ago." />
          <StatusLine tone="busy" word="Syncing" detail="Reading the site." live />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <Kicker size="sm">Small label</Kicker>
          <Rule vertical className="h-4" />
          <Kicker>Label</Kicker>
          <Rule vertical className="h-4" />
          <Kicker size="lg" tone="ink">
            Large label
          </Kicker>
        </div>
        <Rule tone="gold" className="mt-4" />
        <Rule tone="strong" className="mt-2" />
        <Rule className="mt-2" />
      </Block>

      <Block name="Type roles">
        <p className="t-display text-6xl">Display, sized by the screen</p>
        <p className="t-title">Title</p>
        <p className="t-headline">Headline, for a story or an entry</p>
        <p className="t-subhead">Subhead, for a row title</p>
        <p className="t-numeral text-gold">1,240</p>
        <p className="t-read max-w-measure">Reading text, 17px. Use it for a take, a draft, and any copy the owner edits.</p>
        <p className="t-body">Body text, 15px. Use it in panels.</p>
        <p className="t-meta text-muted">Metadata, 13px. Dates, sources, credits.</p>
        <p className="t-label-xl">Label XL</p>
        <p className="t-label-lg">Label LG</p>
        <p className="t-label">Label</p>
        <p className="t-label-sm">Label SM, the 12px floor</p>
        <p className="t-code">WP_APP_PASSWORD, the code face</p>
      </Block>

      <Block name="DataTable">
        <DataTable caption="Example entries" columns={COLUMNS} rows={ROWS} rowKey={(r) => r.id} />
        <div className="mt-6">
          <DataTable
            caption="An empty example"
            columns={COLUMNS}
            rows={[]}
            rowKey={(r) => r.id}
            empty={
              <EmptyState compact label="No drafts" title="Nothing is waiting.">
                Drafts from Dispatch show here after the next run.
              </EmptyState>
            }
          />
        </div>
      </Block>

      <Block name="Field">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Film title" placeholder="Type a title" value={name} onChange={(e) => setName(e.target.value)} hint="Help text sits under the control." />
          <Field as="select" label="Platform" defaultValue="x">
            <option value="x">X</option>
            <option value="instagram">Instagram</option>
          </Field>
          <Field label="Link" error="The link must start with https://" defaultValue="lunarafilm" counter="10 / 280" />
          <Field as="textarea" label="Notes" rows={3} className="md:col-span-2" placeholder="A few notes" />
          <Field dense label="Dense field" placeholder="36px high on desktop" />
        </div>
      </Block>

      <Block name="LetterBoard">
        <LetterBoard
          label="Post copy"
          meta={`${text.length} / 280`}
          footer={
            <>
              <Button variant="navy">Send to Typefully</Button>
              <StatusLine as="span" tone="idle" word="Not sent" className="text-ground" />
            </>
          }
        >
          <LetterBoardText aria-label="Post copy" value={text} onChange={(e) => setText(e.target.value)} rows={3} />
        </LetterBoard>
      </Block>

      <Block name="EmptyState">
        <div className="grid gap-gutter md:grid-cols-3">
          <EmptyState label="No pitches" title="The inbox is clear." action={<Button variant="outline">Refresh</Button>}>
            Dispatch files new pitches when it finds a story.
          </EmptyState>
          <EmptyState tone="warn" label="Not set" title="The site needs a password.">
            Add WP_USERNAME and WP_APP_PASSWORD to .env, then restart.
          </EmptyState>
          <EmptyState tone="error" label="Error" title="The wire did not load." action={<Button variant="gold">Try again</Button>}>
            The server answered 503.
          </EmptyState>
        </div>
      </Block>

      <Block name="Modal">
        <Button variant="outline" onClick={() => setOpen(true)} data-open-modal>
          Open the dialog
        </Button>
        {open && (
          <Modal
            onClose={() => setOpen(false)}
            label="New"
            title="An example dialog"
            subhead={<StatusLine tone="ok" word="Ready" detail="The form is an example." />}
            footer={
              <>
                <Button variant="plain" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button variant="gold" onClick={() => setOpen(false)}>
                  Save
                </Button>
              </>
            }
          >
            <div className="grid gap-4">
              <Field label="Title" placeholder="Type a title" />
              <Field as="textarea" label="Notes" rows={4} />
            </div>
          </Modal>
        )}
      </Block>
    </div>
  );
}
