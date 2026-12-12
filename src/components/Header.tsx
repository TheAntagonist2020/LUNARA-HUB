import React from 'react';
import { BarChart3, BookOpen, BookPlus, CalendarDays, Film, Inbox, Plug, Plus, Sparkles } from 'lucide-react';
import { TabId } from '../types';
import { aiProviderLabel, formatClock, useHub } from '../data/hub';
import { Button, StatusLine, cx } from './ui';
import type { StatusTone } from './ui';

// The masthead. One row from 1280px: wordmark left, six tabs as Bebas text
// with a gold bar under the current one, state and actions right. From 768px
// to 1279px the tabs sit on a second row. A phone gets the wordmark row and
// a bottom tab bar.
//
// The header height is var(--hub-chrome) (src/index.css). The bar sets its
// own height from that variable, so a full-height calc can trust it.

const TABS: Array<{ id: TabId; label: string; short: string; Icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'newsreel', label: 'Newsreel', short: 'Reel', Icon: Film },
  { id: 'command', label: 'Desk', short: 'Desk', Icon: Inbox },
  { id: 'planner', label: 'Planner', short: 'Plan', Icon: CalendarDays },
  { id: 'journal', label: 'Journal', short: 'Journal', Icon: BookOpen },
  { id: 'analytics', label: 'Stats', short: 'Stats', Icon: BarChart3 },
  { id: 'copilot', label: 'Copilot', short: 'Copilot', Icon: Sparkles },
];

interface HeaderProps {
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  onOpenNewPost: () => void;
  onOpenNewJournal: () => void;
  onOpenConnectionsModal: () => void;
  /** Real counts shown beside a tab name. Leave a tab out when its data is sample data. */
  counts?: Partial<Record<TabId, number>>;
  /** The pointer or the focus is on a tab: a chance to load its code early. */
  onTabIntent?: (tab: TabId) => void;
}

interface HeaderState {
  /** `short` is the phone form of the word. */
  ai: { tone: StatusTone; word: string; short: string };
  site: { tone: StatusTone; word: string };
  /** Full sentences for screen readers and the tooltip. */
  spoken: string;
}

// Real state only: the AI provider comes from GET /api/health, the sync
// state from the last journal sync in this session.
function useHeaderState(): HeaderState {
  const { health, healthError, sync } = useHub();

  let ai: HeaderState['ai'];
  if (healthError && !health) ai = { tone: 'error', word: 'Server offline', short: 'Offline' };
  else if (!health) ai = { tone: 'busy', word: 'Checking', short: 'Checking' };
  else if (health.aiProviderOrder?.[0] === 'template') ai = { tone: 'warn', word: 'AI: templates only', short: 'No AI' };
  else {
    const name = aiProviderLabel(health) || '';
    ai = { tone: healthError ? 'warn' : 'ok', word: `AI: ${name}`, short: name };
  }

  let site: HeaderState['site'];
  if (sync.state === 'syncing') site = { tone: 'busy', word: 'Syncing' };
  else if (sync.state === 'failed') site = { tone: 'error', word: 'Sync failed' };
  else if (sync.state === 'ok' && sync.at) site = { tone: 'ok', word: `Synced ${formatClock(sync.at)}` };
  else site = { tone: 'idle', word: 'Not synced' };

  const siteName = health?.integrations?.wordpressSite || 'the site';
  const aiSpoken =
    ai.tone === 'error'
      ? 'The Hub server does not answer.'
      : !health
        ? 'Checking the Hub server.'
        : health.aiProviderOrder?.[0] === 'template'
          ? 'No AI model is reachable. Only offline templates work.'
          : `AI provider: ${aiProviderLabel(health)}.`;
  const siteSpoken =
    sync.state === 'syncing'
      ? `Syncing with ${siteName}.`
      : sync.state === 'failed'
        ? `The sync with ${siteName} failed${sync.error ? `: ${sync.error}` : '.'}`
        : sync.state === 'ok' && sync.at
          ? `Synced with ${siteName} at ${formatClock(sync.at)}.`
          : `Not synced with ${siteName} yet.`;

  return { ai, site, spoken: `${aiSpoken} ${siteSpoken}` };
}

export function Header({
  activeTab,
  setActiveTab,
  onOpenNewPost,
  onOpenNewJournal,
  onOpenConnectionsModal,
  counts,
  onTabIntent,
}: HeaderProps) {
  const state = useHeaderState();

  return (
    <>
      <header className="sticky top-0 z-40 h-chrome bg-ground border-b border-rule">
        <div
          className={cx(
            'hub-container h-full grid items-stretch gap-x-3',
            'grid-cols-[minmax(0,1fr)_auto]',
            'md:grid-rows-[3.25rem_minmax(0,1fr)]',
            'xl:grid-rows-1 xl:grid-cols-[auto_minmax(0,1fr)_auto] xl:gap-x-8',
          )}
        >
          {/* Wordmark. Text only: the site logo is never redrawn here. */}
          <div className="col-start-1 row-start-1 min-w-0 flex flex-col justify-center">
            <button
              type="button"
              onClick={() => setActiveTab('newsreel')}
              aria-label="LUNARA FILM Hub. Go to the Newsreel."
              className="flex items-center gap-2.5 min-w-0 text-left max-md:py-1 max-md:-my-1 md:min-h-11"
            >
              <span className="font-display text-[1.375rem] md:text-[1.625rem] leading-none tracking-[0.03em] text-gold whitespace-nowrap">
                LUNARA FILM
              </span>
              <span className="max-[379px]:hidden t-label text-gold border border-gold/50 px-1.5 pt-[3px] pb-[2px]">Hub</span>
            </button>
            {/* Phone: the state line sits under the wordmark. */}
            <p className="md:hidden mt-1 flex items-center gap-3 min-w-0 overflow-hidden whitespace-nowrap" title={state.spoken}>
              <StatusLine as="span" size="sm" tone={state.ai.tone} word={state.ai.short} className="shrink-0" />
              <StatusLine as="span" size="sm" tone={state.site.tone} word={state.site.word} className="shrink-0" />
            </p>
          </div>

          {/* Tabs (from 768px; a phone gets the bottom bar). */}
          <nav
            aria-label="Sections"
            className="hidden md:flex items-stretch gap-6 lg:gap-7 min-w-0 overflow-x-auto scrollbar-none col-span-2 row-start-2 border-t border-rule xl:border-t-0 xl:col-span-1 xl:col-start-2 xl:row-start-1"
          >
            {TABS.map(({ id, label }) => {
              const on = activeTab === id;
              const count = counts?.[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  onPointerEnter={() => onTabIntent?.(id)}
                  onFocus={() => onTabIntent?.(id)}
                  aria-current={on ? 'page' : undefined}
                  className={cx(
                    'relative shrink-0 inline-flex items-center gap-1.5 font-label uppercase text-[1.0625rem] leading-none tracking-label whitespace-nowrap transition-colors duration-150',
                    on ? 'text-ink' : 'text-muted hover:text-ink',
                  )}
                >
                  {label}
                  {typeof count === 'number' && <span className="text-gold text-sm tabular-nums">{count}</span>}
                  <span
                    aria-hidden
                    className={cx(
                      'absolute inset-x-0 -bottom-px h-[3px] bg-gold origin-left transition-transform duration-200',
                      on ? 'scale-x-100' : 'scale-x-0',
                    )}
                  />
                </button>
              );
            })}
          </nav>

          {/* State and actions. */}
          <div className="col-start-2 row-start-1 xl:col-start-3 flex items-center gap-1.5 md:gap-2 shrink-0">
            {/* From 768px the state is the door to Connections. */}
            <button
              type="button"
              onClick={onOpenConnectionsModal}
              title={`${state.spoken} Open Connections.`}
              aria-label={`Connections. ${state.spoken}`}
              className="hidden md:inline-flex items-center gap-3.5 min-h-9 px-3 border border-rule hover:border-rule-strong hover:bg-raised transition-colors duration-150"
            >
              <Plug aria-hidden className="w-4 h-4 text-gold shrink-0" />
              <StatusLine as="span" tone={state.ai.tone} word={state.ai.word} />
              <StatusLine as="span" tone={state.site.tone} word={state.site.word} />
            </button>

            <span className="md:hidden inline-flex">
              <Button variant="plain" size="sm" iconOnly onClick={onOpenConnectionsModal} aria-label={`Connections. ${state.spoken}`}>
                <Plug aria-hidden className="w-[1.125rem] h-[1.125rem] text-gold" />
              </Button>
            </span>
            {/* Under 360px there is no room for this one. The Journal screen has the same action. */}
            <span className="max-[359px]:hidden inline-flex">
              <Button variant="plain" size="sm" iconOnly onClick={onOpenNewJournal} aria-label="New journal entry" title="New journal entry">
                <BookPlus aria-hidden className="w-[1.125rem] h-[1.125rem] text-gold" />
              </Button>
            </span>
            {/* Phone: the plus alone. From 768px: the plus and the words.
                One button: a `hidden` class cannot hide a Button, which sets its own display. */}
            <Button
              variant="gold"
              size="sm"
              onClick={onOpenNewPost}
              aria-label="New post"
              icon={<Plus aria-hidden className="w-5 h-5 md:w-4 md:h-4" />}
              className="max-md:w-11 max-md:px-0"
            >
              <span className="hidden md:inline">New post</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Phone tab bar. Thumb reach, clear of the home indicator.
          Its height is var(--hub-tabbar). */}
      <nav aria-label="Sections" className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-ground border-t border-rule pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-6 h-14">
          {TABS.map(({ id, short, Icon }) => {
            const on = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                onTouchStart={() => onTabIntent?.(id)}
                aria-current={on ? 'page' : undefined}
                className={cx(
                  'relative flex flex-col items-center justify-center gap-1 min-w-0 t-label-sm transition-colors duration-150',
                  on ? 'text-gold' : 'text-muted active:text-ink',
                )}
              >
                <span
                  aria-hidden
                  className={cx(
                    'absolute top-0 inset-x-2 h-[3px] bg-gold origin-center transition-transform duration-200',
                    on ? 'scale-x-100' : 'scale-x-0',
                  )}
                />
                <Icon className="w-5 h-5" />
                <span>{short}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
