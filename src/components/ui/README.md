# Hub UI primitives

These are the building blocks of every Hub screen. Import them from the index:

```tsx
import { Button, Panel, StatusLine } from './ui';          // from src/components
import { Button, Panel, StatusLine } from '../ui';         // from src/components/newsreel
```

See all of them on one sheet: start the app and open
`http://localhost:3000/?specimen`.

## Rules

- A primitive owns its look. Use `className` for layout only: width, margin,
  grid span, order.
- Square corners. A circle is for a dot, a round swipe control or an avatar.
- No text under 12px. Controls use 13px or more.
- One gold button per view. `Button` is an outline button by default.
- No box inside a box. Divide with a `Rule`, or use a `DataTable`.
- A missing value stays missing. `Stamp`, `BillingRow`, `ScreenTitle` counts
  and `Panel` counts all drop a null value. Never pass a default number.
- A `hidden` class cannot hide a primitive that sets its own display (for
  example `Button`). Wrap it: `<span className="hidden md:inline">`.
- This repo has no `@types/react`. A plain `function X(props: P)` gets its
  props checked. A `React.FC<P>` does not. Write plain functions.

## ScreenTitle

The title card at the top of a screen. A label line, a serif title and real
counts. A count with a null value is dropped.

```tsx
<ScreenTitle
  label="Journal"
  title="The Journal"
  em="on the site"
  counts={[{ value: entries.length, label: 'entries' }]}
  lede="Published reviews and dispatches from lunarafilm.com."
  actions={<Button variant="gold" onClick={onOpenNewJournal}>New entry</Button>}
/>
```

Props: `label`, `title`, `em`, `counts`, `meta`, `lede`, `actions`,
`size` (`lg` or `md`), `level` (1 or 2), `rule`.

## Panel

A ruled section with a label, a title and an optional count. It has no box.
`surface` gives one level of fill. Do not put a surface panel in a surface
panel.

```tsx
<Panel label="Site drafts" title="Awaiting review" count={drafts.length}
       actions={<Button size="sm" onClick={refresh}>Refresh</Button>}>
  <DataTable caption="Drafts awaiting review" columns={columns} rows={drafts} rowKey={(d) => d.id} />
</Panel>
```

Props: `label`, `title`, `count`, `note`, `actions`, `rule` (`gold`, `ink`,
`none`), `surface`, `level` (2, 3, 4), `as`, `id`, `bodyClassName`.

## Rule

One hairline. `vertical` makes a divider between items in a row.

```tsx
<Rule tone="gold" />
<Rule vertical className="h-4" />
```

Props: `tone` (`ink`, `strong`, `gold`, `ground`), `vertical`.

## Kicker

A small label in Bebas Neue. Use it for section labels and field labels.

```tsx
<Kicker>What the wire reported</Kicker>
<Kicker as="span" size="sm" tone="muted">Image credit</Kicker>
```

Props: `as`, `size` (`sm` 12px, `md` 13px, `lg` 16px), `tone` (`gold`, `ink`,
`muted`, `faint`, `ground`, `inherit`).

## Button

One button for every action. The default is the outline. Use `gold` for the
one main action of a view. Use `navy` on the gold leaf and the letter board.

```tsx
<Button variant="gold" icon={<Plus className="w-4 h-4" />} onClick={onOpenNewPost}>New post</Button>
<Button loading={saving} loadingLabel="Saving" onClick={save}>Save</Button>
<Button variant="plain" size="sm" iconOnly aria-label="Delete the post" icon={<Trash2 className="w-4 h-4" />} />
<Button href={entry.articleUrl} target="_blank" rel="noreferrer">Open on the site</Button>
```

Props: `variant` (`outline`, `gold`, `plain`, `danger`, `navy`), `size`
(`sm`, `md`, `lg`), `loading`, `loadingLabel`, `icon`, `iconRight`,
`iconOnly`, `block`, `href`, `type`, `disabled`. Other attributes pass
through. A small button grows to 44px on a touch screen.

## Chip and Tag

A `Chip` is a filter the owner can press. A `Tag` is a word that states a
fact. A tag is not a control.

```tsx
<Chip selected={filter === 'trailers'} count={23} onClick={() => setFilter('trailers')}>Trailers</Chip>
<Tag tone="ok" dot>Published</Tag>
<Tag>Review</Tag>
```

Chip props: `selected`, `count`, `icon`, `size` (`sm`, `md`).
Tag props: `tone` (`plain`, `gold`, `solid`, `ok`, `warn`, `bad`, `live`,
`ground`), `dot`.

## Stamp

The gold square with a navy numeral. Use it for a score or a key numeral.
It renders nothing when the value is null, undefined, empty or not a number.
`solid` is a fact. `outline` is an estimate, for example a model's rank.

```tsx
<Stamp value={entry.rating} outOf={5} size="lead" />
<Stamp value={pitch.rank?.score} size="row" variant="outline" srLabel={`Rank ${pitch.rank?.score}, an estimate`} />
```

Props: `value`, `outOf`, `caption`, `size` (`lead` 96px, `card` 56px, `row`
36px), `variant` (`solid`, `outline`), `srLabel`.

## BillingRow

Role and value pairs, like a film's billing block. An item with an empty
value is dropped, so "Directed by" never shows alone.

```tsx
<BillingRow items={[
  { role: 'Directed by', value: entry.director },
  { role: 'Released', value: entry.releaseYear },
  { role: 'Source', value: 'lunarafilm.com', href: entry.articleUrl },
]} />
```

Props: `items` (`role`, `value`, `href`, `title`), `size` (`sm`, `md`),
`valueFace` (`label`, `text`), `stacked` (one ruled line per item),
`onLight`.

## StatusLine

A dot, a state word and a plain sentence. Use it for every real state. The
colour never stands alone: the word says the state.

```tsx
<StatusLine tone="ok" word="Ready" detail="Typefully accepted the key." />
<StatusLine tone="warn" word="Not set" detail="Add TMDB_API_KEY to .env." />
<StatusLine tone="busy" word="Syncing" live />
```

Props: `tone` (`ok`, `warn`, `error`, `idle`, `live`, `busy`), `word`,
`detail`, `live` (announce changes), `size` (`sm`, `md`), `truncate`, `as`.

## Field

A label and a control. The control is an input, a textarea or a select.
The label is always tied to the control.

```tsx
<Field label="Film title" value={title} onChange={(e) => setTitle(e.target.value)} required />
<Field as="textarea" label="Notes" rows={4} hint="Plain text." value={notes} onChange={(e) => setNotes(e.target.value)} />
<Field as="select" label="Platform" value={platform} onChange={(e) => setPlatform(e.target.value)}>
  <option value="x">X</option>
  <option value="instagram">Instagram</option>
</Field>
```

Props: `as`, `label`, `hint`, `error`, `counter`, `dense`, `hideLabel`,
`controlClassName`, `id`, `required`, `value`, `onChange`. Other attributes
go to the control. `fieldControlClass()` gives the control class for a
custom control.

## Modal

The one dialog frame. It traps focus, closes on Escape, locks page scroll
and returns focus to the opener. It is a bottom sheet on a phone.

```tsx
{isOpen && (
  <Modal
    onClose={onClose}
    label="New"
    title="Journal entry"
    footer={<>
      <Button variant="plain" onClick={onClose}>Cancel</Button>
      <Button variant="gold" onClick={save}>Save the entry</Button>
    </>}
  >
    <Field label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
  </Modal>
)}
```

Props: `open`, `onClose`, `title`, `label`, `size` (`sm`, `md`, `lg`, `xl`),
`subhead`, `footer`, `initialFocusRef`, `closeOnBackdrop`, `padded`.

## EmptyState

What a view shows when it has nothing, or when it failed. Say the reason
and the next step.

```tsx
<EmptyState label="No pitches" title="The inbox is clear." action={<Button onClick={refresh}>Refresh</Button>}>
  Dispatch files new pitches when it finds a story.
</EmptyState>
<EmptyState tone="error" label="Error" title="The wire did not load.">{error}</EmptyState>
```

Props: `title`, `label`, `action`, `tone` (`plain`, `warn`, `error`),
`align` (`left`, `center`), `compact`.

## DataTable

A ruled table. Use it in place of a grid of cards. On a phone each row
becomes a ruled block: the `primary` column first, then head and value
pairs.

```tsx
const columns: Array<Column<SocialPost>> = [
  { key: 'title', head: 'Film', primary: true, cell: (p) => p.filmTitle },
  { key: 'when', head: 'Date', width: '7rem', cell: (p) => formatDay(p.scheduledTime) },
  { key: 'state', head: 'State', width: '8rem', cell: (p) => <Tag>{p.status}</Tag> },
];

<DataTable caption="Planned posts" columns={columns} rows={posts} rowKey={(p) => p.id}
           empty={<EmptyState compact title="No posts yet." />} />
```

Props: `columns`, `rows`, `rowKey`, `caption`, `empty`, `onRowClick`,
`rowClassName`, `dense`. Column: `key`, `head`, `cell`, `align`, `width`,
`numeric`, `primary`, `hideOnPhone`, `headHidden`.

## GoldLeaf

The solid gold band with navy ink. It holds the real totals of a screen as
doors. Use it once per screen at most. A missing value shows a dash, and
`detail` says why.

```tsx
<GoldLeaf
  label="The desk"
  doors={[
    { value: pitches?.length, label: 'Pitches waiting', verb: 'Open the pitches', onClick: openPitches },
    { value: drafts?.length, label: 'Drafts to review', detail: draftsError },
  ]}
/>
```

Props: `label`, `doors` (`value`, `label`, `verb`, `detail`, `onClick`,
`href`), `note`, `bleed`, `children`.

## LetterBoard

The light surface with navy ink. It holds the one thing the owner writes on
a screen: a take, a draft or post copy. Use it once per screen at most.

```tsx
<LetterBoard label="Post copy" meta={`${copy.length} / 280`}
             footer={<Button variant="navy" onClick={send}>Send to Typefully</Button>}>
  <LetterBoardText aria-label="Post copy" value={copy} onChange={(e) => setCopy(e.target.value)} rows={5} />
</LetterBoard>
```

LetterBoard props: `label`, `meta`, `footer`, `as`.
LetterBoardText props: `aria-label` (needed), `value`, `onChange`, `rows`.
`boardTextClass` is the text class for read-only copy on the board.

## Tabs

A tab row inside a screen, for views and sub-sections. Arrow keys move
between tabs. The main six tabs are in `Header.tsx`, not here.

```tsx
<Tabs
  ariaLabel="Planner views"
  value={view}
  onChange={setView}
  items={[
    { id: 'board', label: 'Board', count: posts.length },
    { id: 'list', label: 'List' },
    { id: 'calendar', label: 'Calendar' },
  ]}
/>
```

Props: `items` (`id`, `label`, `count`, `icon`, `disabled`), `value`,
`onChange`, `ariaLabel`, `idBase`, `size` (`sm`, `md`), `onLight`.

## SampleBanner and SampleTag

The label that bundled sample data must carry. The words are fixed:
"Sample data: not from your site". The shell shows the banner at the top of
a screen that has sample rows. A screen does not render it again. Use
`SampleTag` to mark one sample row or card.

```tsx
<SampleBanner detail="5 posts on this screen are bundled examples." />
{isSampleId(post.id) && <SampleTag />}
```

## ErrorBoundary

Catches a render error in one part of the app and shows an honest error
with a retry. The shell wraps each screen and each dialog.

```tsx
<ErrorBoundary name="The Planner">
  <SocialPlanner />
</ErrorBoundary>
```

## cx

Joins class names and drops empty values.

```tsx
<div className={cx('t-meta', isLate && 'text-warn', className)} />
```
