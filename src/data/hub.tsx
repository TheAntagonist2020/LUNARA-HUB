import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { HubHealth, PlatformType, SiteSync } from '../types';

// Shared Hub state for every screen. App.tsx fills it. A screen reads it
// with a hook and does not need a new prop:
//
//   const { health } = useHubHealth();      // GET /api/health, kept fresh
//   const sample = useSampleData();         // is bundled sample data on screen?
//   const { sync, syncNow } = useHub();     // journal sync with the site
//
// GET /api/health is the single source of truth for integration state.

export interface SampleData {
  /** Sample journal entries are on screen. */
  journal: boolean;
  /** Sample social posts are on screen. */
  posts: boolean;
  /** Sample activity rows are on screen. */
  activities: boolean;
  /** Any of the three. */
  any: boolean;
  /** The demo activity feed is running. It invents rows: label them. */
  simulating: boolean;
  /** Removes every bundled sample record. */
  clear: () => void;
}

// A post handed from the Planner to Copilot's Copy Polisher.
export interface CopilotDraft {
  text: string;
  platform?: PlatformType;
  filmTitle?: string;
  /** Id of the Planner post the text came from. */
  postId?: string;
}

export interface HubValue {
  /** Last good answer of GET /api/health. null before the first answer. */
  health: HubHealth | null;
  /** Set when the last health request failed. The server is not reachable. */
  healthError: string | null;
  /** Asks the server again. */
  refreshHealth: () => Promise<void>;
  /** State of the journal sync with the site. */
  sync: SiteSync;
  /** Runs the sync. Resolves to the count of new entries. Rejects on failure. */
  syncNow: () => Promise<number>;
  sample: SampleData;
  /** Set when the Planner's polish control was used. Copilot reads it once, then clears it. */
  copilotDraft: CopilotDraft | null;
  clearCopilotDraft: () => void;
}

const NO_SAMPLE: SampleData = {
  journal: false,
  posts: false,
  activities: false,
  any: false,
  simulating: false,
  clear: () => {},
};

const DEFAULT: HubValue = {
  health: null,
  healthError: null,
  refreshHealth: async () => {},
  sync: { state: 'idle', at: null, error: null },
  syncNow: async () => 0,
  sample: NO_SAMPLE,
  copilotDraft: null,
  clearCopilotDraft: () => {},
};

const HubContext = createContext<HubValue>(DEFAULT);

export const HubProvider = HubContext.Provider;

/** Everything the shell shares. */
export function useHub(): HubValue {
  return useContext(HubContext);
}

/** Integration state from GET /api/health. */
export function useHubHealth(): { health: HubHealth | null; error: string | null; refresh: () => Promise<void> } {
  const { health, healthError, refreshHealth } = useContext(HubContext);
  return { health, error: healthError, refresh: refreshHealth };
}

/** Whether bundled sample data is on screen. The shell already shows the banner. */
export function useSampleData(): SampleData {
  return useContext(HubContext).sample;
}

const HEALTH_EVERY_MS = 2 * 60 * 1000;

/** App.tsx only: loads GET /api/health, then again every 2 minutes and when the tab comes back. */
export function useHealthLoader(): { health: HubHealth | null; healthError: string | null; refreshHealth: () => Promise<void> } {
  const [health, setHealth] = useState<HubHealth | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const lastAt = useRef(0);

  const refreshHealth = useCallback(async () => {
    lastAt.current = Date.now();
    try {
      const res = await fetch('/api/health');
      if (!res.ok) throw new Error(`The Hub server answered ${res.status}.`);
      const data = (await res.json()) as HubHealth;
      setHealth(data);
      setHealthError(null);
    } catch (err: any) {
      setHealthError(err?.message || 'The Hub server did not answer.');
    }
  }, []);

  useEffect(() => {
    refreshHealth();
    const timer = window.setInterval(refreshHealth, HEALTH_EVERY_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastAt.current > 30_000) refreshHealth();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refreshHealth]);

  return { health, healthError, refreshHealth };
}

/** Plain name of the active AI provider. */
export function aiProviderLabel(health: HubHealth | null): string | null {
  const first = health?.aiProviderOrder?.[0];
  if (!first) return null;
  if (first === 'claude') return 'Claude';
  if (first === 'gemini') return 'Gemini';
  return 'Templates only';
}

/** Clock time for a status line: "2:01 AM". */
export function formatClock(date: Date): string {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
