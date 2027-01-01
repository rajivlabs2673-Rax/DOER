/**
 * Blocking settings shared with DOER in the browser (synced through your account).
 * They decide what the browser extension blocks, on your computer and in Safari on this iPhone.
 * Same shape and rules as `SharedSettings` in the extension (lib/storage.ts there).
 */
import { useSyncExternalStore } from 'react';

import Native from '../modules/app-blocker';

export type CategoryId = 'adult' | 'social' | 'music' | 'streaming' | 'youtube' | 'google' | 'news' | 'shopping' | 'vpn' | 'custom';
export type YoutubeMode = 'focus' | 'study' | 'block';

export type SharedSettings = {
  categories: Record<CategoryId, boolean>;
  youtubeMode: YoutubeMode;
  customDomains: string[];
  /** Lock length in minutes, the same on this iPhone and in the browser. */
  lockMinutes: number;
  theme: string;
  backUrl: string;
  testMode: boolean;
};

export const CATEGORIES: { id: CategoryId; name: string; blurb: string }[] = [
  { id: 'adult', name: 'Adult content', blurb: 'Porn, cam and adult story sites. Always blocked, can’t be turned off.' },
  { id: 'social', name: 'Social media', blurb: 'X, TikTok, Instagram, Reddit, Facebook, Snapchat, Threads…' },
  { id: 'music', name: 'Music', blurb: 'Spotify, Apple Music, YouTube Music, SoundCloud (web players)' },
  { id: 'streaming', name: 'Video & streaming', blurb: 'Netflix, Twitch, Prime Video, Disney+, Hulu, Kick…' },
  { id: 'youtube', name: 'YouTube', blurb: 'Focus mode (study and work videos only), Shorts only, or all of YouTube' },
  { id: 'google', name: 'Google Search', blurb: 'Search, Images and Lens. Classroom, Drive, Gmail stay open' },
  { id: 'news', name: 'News', blurb: 'News sites and aggregators' },
  { id: 'shopping', name: 'Shopping', blurb: 'Amazon, Flipkart, eBay, Myntra, AliExpress…' },
  { id: 'vpn', name: 'VPN & proxies', blurb: 'VPN and web-proxy sites' },
  { id: 'custom', name: 'Your own sites', blurb: 'The sites you add below' },
];

export const YOUTUBE_MODES: { id: YoutubeMode; name: string }[] = [
  { id: 'focus', name: 'Focus (study only)' },
  { id: 'study', name: 'No Shorts' },
  { id: 'block', name: 'Block all' },
];

/** Lock lengths, in minutes: 3, 5, 8 and 12 hours. The browser extension offers the same. */
export const LOCK_LENGTHS = [180, 300, 480, 720];

export const THEMES: { id: string; name: string; colors: [string, string] }[] = [
  { id: 'midnight', name: 'Midnight', colors: ['#2a2a2a', '#0d0d0d'] },
  { id: 'ember', name: 'Ember', colors: ['#7a1d12', '#0d0605'] },
  { id: 'ocean', name: 'Deep Ocean', colors: ['#12395c', '#06101c'] },
  { id: 'forest', name: 'Forest', colors: ['#1d4a2b', '#07120b'] },
  { id: 'dusk', name: 'Dusk', colors: ['#c4566f', '#1c1030'] },
  { id: 'grid', name: 'LED Grid', colors: ['#1a1a1a', '#0a0a0a'] },
];

export const DEFAULTS: SharedSettings = {
  categories: {
    adult: true,
    social: true,
    music: true,
    streaming: true,
    youtube: true,
    google: true,
    news: true,
    shopping: true,
    vpn: true,
    custom: true,
  },
  youtubeMode: 'focus',
  customDomains: [],
  lockMinutes: 300,
  theme: 'midnight',
  backUrl: '',
  testMode: false,
};

export function normalizeDomain(input: string): string | null {
  let s = input.trim().toLowerCase();
  if (!s) return null;
  s = s.replace(/^[a-z]+:\/\//, '').replace(/^www\./, '');
  s = s.split(/[/?#:]/)[0] ?? '';
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s)) return null;
  return s;
}

/** Settings from storage or another device, checked field by field. Porn Shield stays on. */
export function clean(base: SharedSettings, data: unknown): SharedSettings {
  const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const next: SharedSettings = { ...base, categories: { ...base.categories } };
  if (d.categories && typeof d.categories === 'object') {
    for (const c of CATEGORIES) {
      const v = (d.categories as Record<string, unknown>)[c.id];
      if (typeof v === 'boolean') next.categories[c.id] = v;
    }
  }
  if (d.youtubeMode === 'focus' || d.youtubeMode === 'study' || d.youtubeMode === 'block') next.youtubeMode = d.youtubeMode;
  if (Array.isArray(d.customDomains)) {
    const list = d.customDomains.map((x) => (typeof x === 'string' ? normalizeDomain(x) : null)).filter((x): x is string => !!x);
    next.customDomains = [...new Set(list)].slice(0, 500);
  }
  if (typeof d.lockMinutes === 'number' && LOCK_LENGTHS.includes(d.lockMinutes)) next.lockMinutes = d.lockMinutes;
  // "custom" (a picture uploaded in the browser) is kept, so it isn't lost on the computer.
  if (typeof d.theme === 'string' && (d.theme === 'custom' || THEMES.some((t) => t.id === d.theme))) next.theme = d.theme;
  if (typeof d.backUrl === 'string') next.backUrl = d.backUrl.slice(0, 500);
  if (typeof d.testMode === 'boolean') next.testMode = d.testMode;
  next.categories.adult = true;
  return next;
}

// ── Stored on this iPhone ───────────────────────────────────────────────

type Stored = { settings: SharedSettings; /** When last changed (here or synced), ms. 0 = never. */ editedAt: number };

function load(): Stored {
  try {
    const raw = JSON.parse(Native.getItem('settings') ?? 'null');
    return { settings: clean(DEFAULTS, raw?.settings), editedAt: Number(raw?.editedAt) || 0 };
  } catch {
    return { settings: DEFAULTS, editedAt: 0 };
  }
}

let stored: Stored = load();
const listeners = new Set<() => void>();
let onLocalChange: (() => void) | null = null;

function save(next: Stored) {
  stored = next;
  Native.setItem('settings', JSON.stringify(next));
  listeners.forEach((l) => l());
}

/** Called after every change made on this phone (used to sync soon after). */
export function setOnSettingsChange(fn: (() => void) | null) {
  onLocalChange = fn;
}

export const getStoredSettings = () => stored;

export function useSettings() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => stored,
  ).settings;
}

/** A change made on this iPhone. The caller makes sure no lock is running. */
export function updateSettings(fn: (s: SharedSettings) => SharedSettings) {
  save({ settings: clean(DEFAULTS, fn(stored.settings)), editedAt: Date.now() });
  onLocalChange?.();
}

/** Newer settings from another device. */
export function adoptSettings(data: unknown, editedAt: number) {
  if (editedAt <= stored.editedAt) return;
  save({ settings: clean(stored.settings, data), editedAt });
}
