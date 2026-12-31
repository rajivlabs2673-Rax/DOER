/**
 * Gym and runs: one tap to log, one record per kind per day.
 * Your weekly split lives on this phone, and you can change any day of it.
 */
import { useSyncExternalStore } from 'react';

import { createCollection, dateOrNull, num, str, type Synced } from './collection';
import { dayOffset } from './tasks';
import Native from '../modules/app-blocker';

export type HabitKind = 'gym' | 'run';
export type HabitLog = Synced & { kind: HabitKind; day: string; minutes: number; note: string };

export const habits = createCollection<HabitLog>({
  key: 'habitLogs',
  table: 'habit_logs',
  clean: (raw) => clean(raw),
  fromRow: (r) => clean({ id: r.id, kind: r.kind, day: r.day, minutes: r.minutes, note: r.note, updatedAt: r.updated_at, deleted: r.deleted }),
  toRow: (h, userId) => ({
    user_id: userId,
    id: h.id,
    kind: h.kind,
    day: h.day,
    minutes: h.minutes,
    note: h.note,
    updated_at: h.updatedAt,
    deleted: h.deleted,
  }),
});

function clean(raw: unknown): HabitLog | null {
  const h = raw as Record<string, unknown> | null;
  const day = dateOrNull(h?.day);
  if (!h || typeof h.id !== 'string' || (h.kind !== 'gym' && h.kind !== 'run') || !day) return null;
  return {
    id: h.id,
    kind: h.kind,
    day,
    minutes: Math.max(0, Math.min(600, Math.round(num(h.minutes)))),
    note: str(h.note, 200),
    updatedAt: num(h.updatedAt, 1),
    deleted: !!h.deleted,
  };
}

const habitId = (kind: HabitKind, day: string) => `${kind}-${day}`;

export const logFor = (list: HabitLog[], kind: HabitKind, day: string) =>
  list.find((h) => h.id === habitId(kind, day) && !h.deleted) ?? null;

/** Logs (or changes) gym or a run for a day. 0 minutes on a run clears it. */
export function logHabit(kind: HabitKind, day: string, minutes: number, note = '') {
  const id = habitId(kind, day);
  habits.put({ id, kind, day, minutes, note, updatedAt: Date.now(), deleted: false });
}

export function clearHabit(kind: HabitKind, day: string) {
  habits.remove(habitId(kind, day));
}

/** Monday-first days of the week that holds `day`. */
export function weekOf(day: string) {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const dow = new Date(y, m - 1, d, 12).getDay(); // 0 = Sunday
  const monday = dayOffset(day, -((dow + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => dayOffset(monday, i));
}

// ── Your split ──────────────────────────────────────────────────────────

/** Index 0 = Sunday … 6 = Saturday. null = rest day. From your training plan. */
export const DEFAULT_SPLIT: (string | null)[] = ['Long run', 'Pull', 'Push', null, 'Legs', 'Upper', 'Lower'];
export const SESSION_CHOICES = ['Pull', 'Push', 'Legs', 'Upper', 'Lower', 'Full body', 'Long run'];
export const GYM_TARGET = 5;

const SPLIT_KEY = 'gymSplit';
function loadSplit(): (string | null)[] {
  try {
    const v = JSON.parse(Native.getItem(SPLIT_KEY) ?? 'null');
    if (Array.isArray(v) && v.length === 7) return v.map((x) => (typeof x === 'string' ? x.slice(0, 30) : null));
  } catch {
    // fall through
  }
  return DEFAULT_SPLIT;
}

let split = loadSplit();
const listeners = new Set<() => void>();

export function setSplitDay(weekday: number, session: string | null) {
  split = split.map((s, i) => (i === weekday ? session : s));
  Native.setItem(SPLIT_KEY, JSON.stringify(split));
  listeners.forEach((l) => l());
}

export function useSplit() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => split,
  );
}

export function sessionFor(s: (string | null)[], day: string) {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return s[new Date(y, m - 1, d, 12).getDay()] ?? null;
}

/** A gym day is a planned session that isn't the Sunday long run. */
export const isGymSession = (session: string | null) => !!session && session !== 'Long run';
