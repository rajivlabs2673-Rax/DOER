/**
 * A list of records kept on this iPhone and synced with one Supabase table, the same way to-dos are:
 * every device keeps the full list, the newest edit of each record wins, and deletes are kept as
 * "deleted" so they reach other devices. Used for goals, the plan, focus sessions, gym and runs, and proof.
 *
 * If the table doesn't exist on the server yet, syncing it quietly does nothing, and everything
 * keeps working on the phone.
 */
import { useSyncExternalStore } from 'react';

import Native from '../modules/app-blocker';

export type Synced = { id: string; updatedAt: number; deleted: boolean };

type Row = Record<string, unknown> & { synced_at?: string };
type State = { userId: string; cursor: string | null; versions: Record<string, number> };

const CURSOR_OVERLAP_MS = 2 * 60_000;

export type Collection<T extends Synced> = {
  get: () => T[];
  use: () => T[];
  /** Live records only (not deleted). */
  useLive: () => T[];
  put: (item: T) => void;
  update: (id: string, fn: (item: T) => T) => void;
  remove: (id: string) => void;
  /** Replaces the whole list (used by Fresh start). */
  replaceAll: (items: T[]) => void;
  /** Sends and fetches changes. `client` is the signed-in Supabase client. */
  sync: (client: SupabaseLike, userId: string) => Promise<void>;
  onLocalChange: (fn: (() => void) | null) => void;
};

/** The few Supabase calls a collection needs (keeps this file free of the client setup). */
export type SupabaseLike = {
  from: (table: string) => any;
};

export function createCollection<T extends Synced>(opts: {
  /** Key on this phone. */
  key: string;
  /** Supabase table. */
  table: string;
  clean: (raw: unknown) => T | null;
  toRow: (item: T, userId: string) => Record<string, unknown>;
  fromRow: (row: Row) => T | null;
}): Collection<T> {
  const load = (): T[] => {
    try {
      const raw = JSON.parse(Native.getItem(opts.key) ?? '[]');
      return Array.isArray(raw) ? raw.map(opts.clean).filter((x): x is T => x !== null) : [];
    } catch {
      return [];
    }
  };

  let items: T[] = load();
  let live: T[] = items.filter((i) => !i.deleted);
  const listeners = new Set<() => void>();
  let localChange: (() => void) | null = null;

  const save = (next: T[], fromSync: boolean) => {
    items = next;
    live = items.filter((i) => !i.deleted);
    Native.setItem(opts.key, JSON.stringify(items));
    listeners.forEach((l) => l());
    if (!fromSync) localChange?.();
  };

  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  };

  const loadState = (userId: string): State => {
    try {
      const st = JSON.parse(Native.getItem(`syncState.${opts.table}`) ?? 'null') as State | null;
      if (st && st.userId === userId) return { ...st, versions: st.versions ?? {} };
    } catch {
      // fall through
    }
    return { userId, cursor: null, versions: {} };
  };

  // Once the server says the table is missing, stop asking until the app restarts.
  let missing = false;
  const isMissingTable = (e: { code?: string; message?: string } | null) =>
    !!e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|could not find the table/i.test(e.message ?? ''));

  return {
    get: () => items,
    use: () => useSyncExternalStore(subscribe, () => items),
    useLive: () => useSyncExternalStore(subscribe, () => live),
    put: (item) => save([...items.filter((i) => i.id !== item.id), item], false),
    update: (id, fn) => save(items.map((i) => (i.id === id ? fn(i) : i)), false),
    remove: (id) => save(items.map((i) => (i.id === id ? { ...i, deleted: true, updatedAt: Date.now() } : i)), false),
    replaceAll: (next) => {
      save(next, true);
      Native.removeItem(`syncState.${opts.table}`);
    },
    onLocalChange: (fn) => {
      localChange = fn;
    },
    sync: async (client, userId) => {
      if (missing) return;
      const state = loadState(userId);

      // 1. Fetch what changed elsewhere (another device, or Claude from chat).
      const since = state.cursor ? new Date(Date.parse(state.cursor) - CURSOR_OVERLAP_MS).toISOString() : null;
      const pulled: Row[] = [];
      for (let page = 0; page < 20; page++) {
        let q = client
          .from(opts.table)
          .select('*')
          .order('synced_at', { ascending: true })
          .range(page * 1000, page * 1000 + 999);
        if (since) q = q.gt('synced_at', since);
        const { data, error } = await q;
        if (error) {
          if (isMissingTable(error)) {
            missing = true;
            return;
          }
          throw error;
        }
        pulled.push(...((data ?? []) as Row[]));
        if (!data || data.length < 1000) break;
      }

      // 2. Merge: newest edit wins.
      if (pulled.length) {
        let changed = false;
        const byId = new Map(items.map((i) => [i.id, i]));
        for (const row of pulled) {
          const remote = opts.fromRow(row);
          if (!remote) continue;
          const local = byId.get(remote.id);
          if (!local || remote.updatedAt >= local.updatedAt) {
            if (!local || JSON.stringify(local) !== JSON.stringify(remote)) changed = true;
            byId.set(remote.id, remote);
            state.versions[remote.id] = remote.updatedAt;
          }
        }
        if (changed) save([...byId.values()], true);
        state.cursor = String(pulled[pulled.length - 1]!.synced_at ?? state.cursor);
      }

      // 3. Send what the server doesn't have yet.
      const dirty = items.filter((i) => state.versions[i.id] !== i.updatedAt);
      for (let i = 0; i < dirty.length; i += 200) {
        const chunk = dirty.slice(i, i + 200);
        const { error } = await client
          .from(opts.table)
          .upsert(chunk.map((x) => opts.toRow(x, userId)), { onConflict: 'user_id,id' });
        if (error) {
          if (isMissingTable(error)) {
            missing = true;
            return;
          }
          throw error;
        }
        for (const x of chunk) state.versions[x.id] = x.updatedAt;
      }

      const ids = new Set(items.map((i) => i.id));
      for (const id of Object.keys(state.versions)) if (!ids.has(id)) delete state.versions[id];
      Native.setItem(`syncState.${opts.table}`, JSON.stringify(state));
    },
  };
}

// Small helpers for cleaning stored or synced values.
export const str = (v: unknown, max: number, fallback = '') => (typeof v === 'string' ? v.slice(0, max) : fallback);
export const num = (v: unknown, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};
export const dateOrNull = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
