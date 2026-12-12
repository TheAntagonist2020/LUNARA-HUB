import { AiProviderName, HubHealth, SiteSync } from '../../types';
import { formatClock } from '../../data/hub';
import type { StatusTone } from '../ui';

// The Connections dialog shows what GET /api/health reports. This file
// turns that answer into rows. It adds no state of its own: a row is
// armed only when the server says so.

export type CheckState = 'idle' | 'testing' | 'success' | 'error';

export interface IntegrationRow {
  id: string;
  name: string;
  /** The server reports this integration as armed. */
  armed: boolean;
  tone: StatusTone;
  /** The state word: "Armed", "Not armed", "Rejected". */
  word: string;
  /** The exact names of the .env keys that arm it. */
  keys: string[];
  /** A few words after the keys. */
  keyNote?: string;
  /** What the integration does in the Hub. One or two plain sentences. */
  arms: string;
  /** The server's own text when the key was refused. */
  problem?: string | null;
}

function state(armed: boolean): Pick<IntegrationRow, 'armed' | 'tone' | 'word'> {
  return armed ? { armed: true, tone: 'ok', word: 'Armed' } : { armed: false, tone: 'idle', word: 'Not armed' };
}

/** One row for each integration in the health answer. */
export function integrationRows(health: HubHealth): IntegrationRow[] {
  const it = health.integrations;
  const geminiProblem = it.geminiKeyProblem || null;

  return [
    {
      id: 'wordpressWrite',
      name: 'Site login',
      ...state(Boolean(it.wordpressWrite)),
      keys: ['WP_USERNAME', 'WP_APP_PASSWORD'],
      keyNote: it.wordpressWrite ? undefined : 'An Application Password.',
      arms: 'Site drafts on the Desk. Featured images, with a vault backup.',
    },
    {
      id: 'pitchInbox',
      name: 'Pitch inbox',
      ...state(Boolean(it.pitchInbox)),
      keys: ['WP_USERNAME', 'WP_APP_PASSWORD'],
      keyNote: it.pitchInbox ? undefined : 'The same site login.',
      arms: 'The pitches on the Desk. The site needs Dispatch 3.3.0 or later.',
    },
    {
      id: 'claudeCli',
      name: 'Claude',
      ...state(Boolean(it.claudeCli)),
      keys: ['CLAUDE_CLI'],
      keyNote: 'Optional path. The CLI login arms it, not a key.',
      arms: 'Claude Code writes takes, pitch ranks and social copy.',
    },
    {
      id: 'geminiKey',
      name: 'Gemini',
      ...(geminiProblem ? { armed: false, tone: 'error' as StatusTone, word: 'Rejected' } : state(Boolean(it.geminiKey))),
      keys: ['GEMINI_API_KEY'],
      keyNote: it.geminiKey || geminiProblem ? undefined : 'Free from Google AI Studio.',
      arms: 'The second model, for when Claude does not answer.',
      problem: geminiProblem,
    },
    {
      id: 'typefullyKey',
      name: 'Typefully',
      ...state(Boolean(it.typefullyKey)),
      keys: ['TYPEFULLY_API_KEY'],
      keyNote: it.typefullyKey ? undefined : 'A v2 key from Typefully: Settings, API.',
      arms: 'Drafts from the Newsreel, the Planner and Copilot.',
    },
    {
      id: 'bufferKey',
      name: 'Buffer',
      ...state(Boolean(it.bufferKey)),
      keys: ['BUFFER_API_KEY'],
      keyNote: it.bufferKey ? undefined : 'From Buffer: Settings, API.',
      arms: 'Queues posts from the Newsreel. It never publishes at once.',
    },
    {
      id: 'tmdbKey',
      name: 'TMDB',
      ...state(Boolean(it.tmdbKey)),
      keys: ['TMDB_API_KEY'],
      keyNote: it.tmdbKey ? undefined : 'Free from themoviedb.org.',
      arms: 'Official key art and trailers in the Newsreel.',
    },
  ];
}

const PROVIDER_WORD: Record<AiProviderName, string> = {
  claude: 'Claude',
  gemini: 'Gemini',
  template: 'Templates',
};

/** The provider order in words: "Claude, then Gemini, then templates". */
export function providerChain(order: AiProviderName[] | undefined): string | null {
  if (!order || order.length === 0) return null;
  if (order.length === 1 && order[0] === 'template') return 'Templates only';
  return order.map((name, i) => (i === 0 ? PROVIDER_WORD[name] : PROVIDER_WORD[name].toLowerCase())).join(', then ');
}

/** The last journal sync, as a short value for a billing row. */
export function syncValue(sync: SiteSync): string {
  if (sync.state === 'syncing') return 'Running';
  if (sync.state === 'failed') return 'Failed';
  if (sync.state === 'ok') return sync.at ? formatClock(sync.at) : 'Done';
  return 'Not run yet';
}

/** A clock time from an ISO string, or null when the string is not a date. */
export function clockFromIso(iso: string | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : formatClock(date);
}

// ── The site snippet ───────────────────────────────────────────────────────

/** Post types the snippet always covers. */
export const SNIPPET_FIXED_TYPES = ['reviews', 'journal', 'post', 'review'];

/** Quick choices for the post type field. */
export const SNIPPET_PRESETS = ['review', 'reviews', 'journal', 'post', 'film_review'];

/** The meta fields the snippet registers. */
export const SNIPPET_FIELDS = [
  'lunara_section',
  'lunara_feature_homepage',
  'lunara_feature_priority',
  'lunara_signal_context_kicker',
  'lunara_article_details_kicker',
  'lunara_journal_cta_label',
  'lunara_journal_cta_url',
  'lunara_trailer_url',
  'lunara_trailer_placement',
  'lunara_trailer_label',
  'lunara_source_credit',
  'lunara_editorial_note',
  'lunara_provenance_json',
];

/** A WordPress post type key: lowercase letters, digits, dashes, underscores. 20 at most. */
export function cleanPostType(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 20);
}

/** The post types in the snippet, the owner's first, with no repeat. */
export function snippetPostTypes(postType: string): string[] {
  const own = cleanPostType(postType);
  return Array.from(new Set([own, ...SNIPPET_FIXED_TYPES].filter(Boolean)));
}

/** The PHP that registers the meta fields for the REST API. */
export function buildSnippet(postType: string): string {
  const types = snippetPostTypes(postType)
    .map((type) => `'${type}'`)
    .join(', ');
  const fields = SNIPPET_FIELDS.map((field) => `        '${field}',`).join('\n');

  return `<?php
/**
 * LUNARA FILM: journal and review meta fields for the REST API.
 * Add it to functions.php, a snippets plugin or an mu-plugin.
 */

add_action('rest_api_init', function () {
    // Post types that get the fields.
    $post_types = [${types}];

    // The meta fields to register.
    $meta_fields = [
${fields}
    ];

    foreach ($post_types as $pt) {
        foreach ($meta_fields as $field) {
            register_post_meta($pt, $field, [
                'show_in_rest' => true,
                'single'       => true,
                'type'         => 'string',
            ]);
        }
    }
});
`;
}
