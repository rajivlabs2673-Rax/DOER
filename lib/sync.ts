/**
 * Cloud sync with DOER in the browser (Supabase), shared with the DOER browser extension.
 *
 * - Lock: one per account. Whichever device's lock ends later wins, so a lock started
 *   on either one applies to both. Nothing can shorten it (the server refuses that too).
 * - Tasks: every device keeps the full list; the newest edit of each task wins.
 * - Goals, plan, focus sessions, gym and runs, proof (DOER 2): the same, one table each.
 *   Claude changes goals and the plan from chat by writing to those tables; the app picks it up live.
 */
import 'react-native-url-polyfill/auto';

import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import * as WebBrowser from 'expo-web-browser';
import { useSyncExternalStore } from 'react';

import Native from '../modules/app-blocker';
import { sessions } from './focus';
import { goals, plan } from './goals';
import { habits } from './habits';
import { proofs } from './proof';
import { adoptSettings, getStoredSettings } from './settings';
import { cleanTask, dayOffset, getTasks, today, updateTasks, type Task } from './tasks';

const SUPABASE_URL = 'https://hlkguanglyxyuihmcjgh.supabase.co';
// Public by design: it only allows what the database rules allow (each person sees only their own rows).
const SUPABASE_KEY = 'sb_publishable_ReQbNRyMRx-I3U2BRkCfTg_OOH8z7SW';
const REDIRECT = 'doer://auth-callback';
const TIMEOUT_MS = 15_000;
const KEEP_DAYS = 90;
const CURSOR_OVERLAP_MS = 2 * 60_000;
const MAX_LOCK_MS = 12 * 60 * 60_000; // the server refuses locks longer than 12 hours

// ── Account status (shown on screen) ───────────────────────────────────

export type Account = { email: string | null; lastSync: number | null; error: string | null; busy: boolean };

function loadAccount(): Account {
  try {
    const a = JSON.parse(Native.getItem('account') ?? '{}');
    return { email: a.email ?? null, lastSync: a.lastSync ?? null, error: a.error ?? null, busy: false };
  } catch {
    return { email: null, lastSync: null, error: null, busy: false };
  }
}

let account: Account = loadAccount();
const listeners = new Set<() => void>();

function setAccount(patch: Partial<Account>) {
  account = { ...account, ...patch };
  const { busy: _busy, ...saved } = account;
  Native.setItem('account', JSON.stringify(saved));
  listeners.forEach((l) => l());
}

export function useAccount() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => account,
  );
}

// ── Supabase client ─────────────────────────────────────────────────────

const authStorage = {
  getItem: async (k: string) => Native.getItem(`sb.${k}`),
  setItem: async (k: string, v: string) => Native.setItem(`sb.${k}`, v),
  removeItem: async (k: string) => Native.removeItem(`sb.${k}`),
};

/** Every request gives up after 15 seconds, so a bad connection never hangs the app. */
const timedFetch: typeof fetch = (input, init) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  init?.signal?.addEventListener?.('abort', () => controller.abort());
  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
};

let client: SupabaseClient | null = null;
export function sb() {
  client ??= createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      storage: authStorage,
      storageKey: 'doer-auth',
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: false, // refreshed on demand when syncing
      detectSessionInUrl: false,
    },
    global: { fetch: timedFetch },
  });
  return client;
}

function friendly(e: unknown) {
  const msg = String((e as { message?: string })?.message ?? e);
  if (/abort|timeout|network|fetch/i.test(msg)) return 'Offline. Will sync when you’re back online.';
  return msg.slice(0, 160);
}

// ── Sign in / out ───────────────────────────────────────────────────────

/** Google sign-in in a secure in-app browser. Resolves when finished or cancelled. */
export async function signIn(onLockChanged: () => void) {
  setAccount({ busy: true, error: null });
  try {
    const { data, error } = await sb().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: REDIRECT, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
    });
    if (error || !data.url) throw error ?? new Error('Could not start sign-in.');
    const result = await WebBrowser.openAuthSessionAsync(data.url, REDIRECT);
    if (result.type !== 'success') {
      setAccount({ busy: false });
      return;
    }
    const url = new URL(result.url);
    const params = new URLSearchParams([...url.searchParams, ...new URLSearchParams(url.hash.replace(/^#/, ''))]);
    const err = params.get('error_description') ?? params.get('error');
    const code = params.get('code');
    if (err || !code) throw new Error(err ?? 'Sign-in didn’t finish.');
    const { data: done, error: exErr } = await sb().auth.exchangeCodeForSession(code);
    if (exErr || !done.session) throw exErr ?? new Error('Sign-in didn’t finish.');
    setAccount({ email: done.session.user.email ?? 'Signed in', error: null });
    await registerDevice();
    setAccount({ busy: false });
    await syncNow(onLockChanged);
  } catch (e) {
    setAccount({ busy: false, error: `Sign-in failed: ${friendly(e)}` });
  }
}

/** Lets the "Is DOER Locked?" Shortcuts action see browser locks for this account. */
async function registerDevice() {
  const { error } = await sb().rpc('register_device', { device_key: Native.getDeviceKey() });
  if (error) throw error;
  Native.setCloudCheck(true);
}

export async function signOut() {
  Native.setCloudCheck(false);
  await sb().rpc('unregister_device', { device_key: Native.getDeviceKey() }).then(
    () => {},
    () => {},
  );
  await sb().auth.signOut({ scope: 'local' }).catch(() => {});
  Native.removeItem('syncState');
  setAccount({ email: null, lastSync: null, error: null, busy: false });
}

// ── Sync ────────────────────────────────────────────────────────────────

type SyncState = { userId: string; cursor: string | null; versions: Record<string, number>; device: boolean };

type TaskRow = {
  id: string;
  day: string;
  text: string;
  note: string;
  done: boolean;
  done_at: number | null;
  created_at: number;
  updated_at: number;
  deleted: boolean;
  steps?: unknown;
  synced_at: string;
  source?: string;
  goal_id?: string | null;
  plan_item_id?: string | null;
  push_count?: number;
  minutes?: number;
};

// False once the server says the tasks table doesn't have the DOER 2 columns yet.
let taskV2 = true;
const isMissingColumn = (e: { code?: string; message?: string }) =>
  e.code === 'PGRST204' || e.code === '42703' || /column/i.test(e.message ?? '');

const toRow = (t: Task, userId: string) => ({
  user_id: userId,
  id: t.id,
  day: t.day,
  text: t.text,
  note: t.note,
  done: t.done,
  done_at: t.doneAt,
  created_at: t.createdAt,
  updated_at: t.updatedAt,
  deleted: t.deleted,
  steps: t.steps,
  ...(taskV2
    ? { source: t.source, goal_id: t.goalId, plan_item_id: t.planItemId, push_count: t.pushCount, minutes: t.minutes }
    : {}),
});

const fromRow = (r: TaskRow): Task =>
  cleanTask({
    id: r.id,
    day: r.day,
    text: r.text,
    note: r.note ?? '',
    done: r.done,
    doneAt: r.done_at === null ? null : Number(r.done_at),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
    deleted: r.deleted,
    steps: r.steps as Task['steps'],
    source: r.source === 'claude' ? 'claude' : 'me',
    goalId: r.goal_id ?? null,
    planItemId: r.plan_item_id ?? null,
    pushCount: Number(r.push_count ?? 0),
    minutes: Number(r.minutes ?? 0),
  });

let running: Promise<void> | null = null;

/** Send and fetch everything. Safe to call often; overlapping calls share one run. */
export function syncNow(onLockChanged: () => void): Promise<void> {
  running ??= runSync(onLockChanged).finally(() => {
    running = null;
  });
  return running;
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** Sync shortly after a change, batching quick taps together. */
export function syncSoon(onLockChanged: () => void) {
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(onLockChanged), 1500);
}

async function runSync(onLockChanged: () => void) {
  let s: Session | null;
  try {
    const { data, error } = await sb().auth.getSession();
    if (error) throw error;
    s = data.session;
  } catch (e) {
    if (account.email) setAccount({ error: friendly(e) });
    return;
  }
  if (!s) {
    if (account.email) {
      Native.setCloudCheck(false);
      setAccount({ email: null, error: 'Signed out. Sign in again to keep syncing.' });
    }
    return;
  }
  try {
    const state = loadState(s.user.id);
    if (!state.device) {
      await registerDevice();
      state.device = true;
      Native.setItem('syncState', JSON.stringify(state));
    }
    await syncLock(s.user.id, onLockChanged);
    await syncSettings(s.user.id);
    await syncTasks(s.user.id);
    for (const c of [goals, plan, sessions, habits, proofs]) await c.sync(sb(), s.user.id);
    setAccount({ email: s.user.email ?? 'Signed in', lastSync: Date.now(), error: null });
  } catch (e) {
    setAccount({ email: s.user.email ?? 'Signed in', error: friendly(e) });
  }
}

/** Blocking settings: the newest edit wins. The server refuses changes while a lock runs. */
async function syncSettings(userId: string) {
  const { data, error } = await sb()
    .from('settings')
    .select('data, updated_at')
    .maybeSingle<{ data: unknown; updated_at: number }>();
  if (error) throw error;
  const remoteAt = data ? Number(data.updated_at) : 0;
  const { settings, editedAt } = getStoredSettings();
  if (data && remoteAt > editedAt) {
    adoptSettings(data.data, remoteAt);
    return;
  }
  // Only send settings someone changed here: an untouched iPhone must not overwrite the browser's.
  if (editedAt > remoteAt) {
    const { error: upErr } = await sb().from('settings').upsert({ user_id: userId, data: settings, updated_at: editedAt });
    // settings_locked: a lock is running; this edit goes up after it ends.
    if (upErr && !/settings_locked/.test(upErr.message)) throw upErr;
  }
}

function loadState(userId: string): SyncState {
  try {
    const st = JSON.parse(Native.getItem('syncState') ?? 'null') as SyncState | null;
    if (st && st.userId === userId) return { ...st, versions: st.versions ?? {}, device: !!st.device };
  } catch {
    // fall through
  }
  return { userId, cursor: null, versions: {}, device: false };
}

async function syncLock(userId: string, onLockChanged: () => void) {
  const { data, error } = await sb()
    .from('locks')
    .select('started_at, ends_at')
    .maybeSingle<{ started_at: number; ends_at: number }>();
  if (error) throw error;
  const now = Date.now();
  const remoteEnd = data ? Number(data.ends_at) : 0;
  const localEnd = Native.getLockEndsAt() ?? 0;

  if (remoteEnd > now && remoteEnd > localEnd + 1000) {
    Native.applyLock(Number(data!.started_at), remoteEnd);
    onLockChanged();
    return;
  }
  if (localEnd > now && remoteEnd < localEnd - 1000) {
    // The server stores whole milliseconds, and iOS gives fractions: round them.
    const endsAt = Math.round(localEnd);
    const startedAt = Math.round(Native.getLockStartedAt() ?? now);
    // A start left over from an older lock would make this one look longer than 12 hours.
    const start = Math.max(Math.min(startedAt, endsAt - 60_000), endsAt - MAX_LOCK_MS);
    const { error: upErr } = await sb()
      .from('locks')
      .upsert({ user_id: userId, started_at: start, ends_at: endsAt, goal: '', source: 'iphone' });
    // lock_active: a longer lock is already running elsewhere; the next sync applies it here.
    if (upErr && !/lock_active/.test(upErr.message)) throw upErr;
  }
}

async function syncTasks(userId: string) {
  const state = loadState(userId);

  // 1. Fetch what changed on other devices.
  const oldest = dayOffset(today(), -KEEP_DAYS);
  const since = state.cursor ? new Date(Date.parse(state.cursor) - CURSOR_OVERLAP_MS).toISOString() : null;
  const pulled: TaskRow[] = [];
  for (let page = 0; page < 20; page++) {
    let q = sb()
      .from('tasks')
      .select('*')
      .gte('day', oldest)
      .order('synced_at', { ascending: true })
      .range(page * 1000, page * 1000 + 999);
    if (since) q = q.gt('synced_at', since);
    const { data, error } = await q;
    if (error) throw error;
    pulled.push(...((data ?? []) as TaskRow[]));
    if (!data || data.length < 1000) break;
  }

  // 2. Merge: newest edit of each task wins.
  if (pulled.length) {
    let changed = false;
    const byId = new Map(getTasks().map((t) => [t.id, t]));
    for (const row of pulled) {
      const remote = fromRow(row);
      const local = byId.get(remote.id);
      if (!local || remote.updatedAt >= local.updatedAt) {
        if (!local || JSON.stringify(local) !== JSON.stringify(remote)) changed = true;
        byId.set(remote.id, remote);
        state.versions[remote.id] = remote.updatedAt;
      }
    }
    if (changed) updateTasks(() => [...byId.values()], true);
    state.cursor = pulled[pulled.length - 1]!.synced_at;
  }

  // 3. Send changes the server doesn't have yet.
  const local = getTasks();
  const dirty = local.filter((t) => state.versions[t.id] !== t.updatedAt);
  for (let i = 0; i < dirty.length; i += 200) {
    const chunk = dirty.slice(i, i + 200);
    let { error } = await sb()
      .from('tasks')
      .upsert(chunk.map((t) => toRow(t, userId)), { onConflict: 'user_id,id' });
    if (error && taskV2 && isMissingColumn(error)) {
      // The server hasn't got the DOER 2 columns yet: send the to-dos without them.
      taskV2 = false;
      ({ error } = await sb()
        .from('tasks')
        .upsert(chunk.map((t) => toRow(t, userId)), { onConflict: 'user_id,id' }));
    }
    if (error) throw error;
    for (const t of chunk) state.versions[t.id] = t.updatedAt;
  }

  const ids = new Set(local.map((t) => t.id));
  for (const id of Object.keys(state.versions)) if (!ids.has(id)) delete state.versions[id];
  Native.setItem('syncState', JSON.stringify({ ...state, device: true }));
}

// ── Live updates ────────────────────────────────────────────────────────

/**
 * Calls `onChange` when goals, the plan or to-dos change on the server (another device,
 * or Claude from chat), so the app syncs within seconds. Returns a function that stops listening.
 */
export function listenLive(onChange: () => void) {
  let stopped = false;
  let channel: ReturnType<SupabaseClient['channel']> | null = null;
  void sb()
    .auth.getSession()
    .then(({ data }) => {
      const userId = data.session?.user.id;
      if (!userId || stopped) return;
      const filter = `user_id=eq.${userId}`;
      channel = sb().channel('doer-live');
      for (const table of ['goals', 'plan_items', 'tasks']) {
        channel.on('postgres_changes', { event: '*', schema: 'public', table, filter }, () => onChange());
      }
      channel.subscribe();
    })
    .catch(() => {});
  return () => {
    stopped = true;
    if (channel) void sb().removeChannel(channel);
  };
}
