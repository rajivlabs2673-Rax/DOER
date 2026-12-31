import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import Native from '../modules/app-blocker';

/** A sub-to-do inside a to-do: "AI project" → "Print name page". */
export type Step = { id: string; text: string; done: boolean };

/** One thing to get done on a given day. Same shape as in the DOER browser extension (plus steps). */
export type Task = {
  id: string;
  /** Local date it belongs to, YYYY-MM-DD. */
  day: string;
  text: string;
  /** Optional details: what exactly, which pages, etc. */
  note: string;
  done: boolean;
  doneAt: number | null;
  createdAt: number;
  updatedAt: number;
  /** Kept (not removed) so a delete can sync to other devices. */
  deleted: boolean;
  /** Sub-to-dos. Most to-dos have none. When every step is ticked, the to-do is done. */
  steps: Step[];
  /** Who added it: you, or Claude from your plan (a must-do). */
  source: 'me' | 'claude';
  /** The goal it moves forward, if any. */
  goalId: string | null;
  /** The plan item it comes from, if any. */
  planItemId: string | null;
  /** How many times it rolled over or was moved to a later day without being done. */
  pushCount: number;
  /** Minutes of focus logged on it. */
  minutes: number;
};

/** Daily-minimum copies are made fresh each day, so they never roll over. */
export const isDailyCopy = (t: Pick<Task, 'id'>) => t.id.startsWith('daily-');

/** Fills in the DOER 2 fields for to-dos saved by older versions or the browser extension. */
export function cleanTask(t: Task): Task {
  return {
    ...t,
    note: typeof t.note === 'string' ? t.note : '',
    steps: cleanSteps(t.steps),
    source: t.source === 'claude' ? 'claude' : 'me',
    goalId: typeof t.goalId === 'string' ? t.goalId : null,
    planItemId: typeof t.planItemId === 'string' ? t.planItemId : null,
    pushCount: Number.isFinite(t.pushCount) ? Math.max(0, Math.min(1000, Math.floor(t.pushCount))) : 0,
    minutes: Number.isFinite(t.minutes) ? Math.max(0, Math.floor(t.minutes)) : 0,
  };
}

const MAX_STEPS = 30;

/** Makes a stored or synced step list safe to use. */
export function cleanSteps(raw: unknown): Step[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s): s is Step => !!s && typeof s.id === 'string' && typeof s.text === 'string')
    .map((s) => ({ id: s.id, text: s.text.slice(0, 200), done: !!s.done }))
    .slice(0, MAX_STEPS);
}

const KEY = 'tasks';
const KEEP_DAYS = 90;

export function localDay(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const today = () => localDay(Date.now());
export const tomorrow = () => localDay(Date.now() + 86_400_000);
export const dayOffset = (day: string, n: number) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return localDay(new Date(y, m - 1, d + n, 12).getTime());
};

function load(): Task[] {
  try {
    const raw = Native.getItem(KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list)
      ? list
          .filter((t) => t && typeof t.id === 'string' && typeof t.day === 'string')
          .map((t: Task) => cleanTask(t))
      : [];
  } catch {
    return [];
  }
}

let tasks: Task[] = load();
const listeners = new Set<() => void>();
let onLocalChange: (() => void) | null = null;

/** Called after every change made on this phone (used to sync soon after). */
export function setOnLocalChange(fn: (() => void) | null) {
  onLocalChange = fn;
}

export const getTasks = () => tasks;

/**
 * Replace the list. Runs synchronously, so quick taps can't overwrite each other.
 * `fromSync` changes don't trigger another sync.
 */
export function updateTasks(fn: (list: Task[]) => Task[], fromSync = false) {
  const oldest = dayOffset(today(), -KEEP_DAYS);
  tasks = fn(tasks).filter((t) => t.day >= oldest);
  Native.setItem(KEY, JSON.stringify(tasks));
  listeners.forEach((l) => l());
  if (!fromSync) onLocalChange?.();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Live task list; re-renders on any change (taps or sync). */
export function useTasks() {
  return useSyncExternalStore(subscribe, getTasks);
}

export const newId = () => {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  const hex = (n: number) =>
    Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${'89ab'[Math.floor(Math.random() * 4)]}${hex(3)}-${hex(12)}`;
};

export type TaskExtra = { id?: string; source?: 'me' | 'claude'; goalId?: string | null; planItemId?: string | null };

export function addTask(day: string, text: string, note = '', steps: string[] = [], extra: TaskExtra = {}) {
  const clean = text.trim().slice(0, 200);
  if (!clean) return;
  if (extra.id && tasks.some((t) => t.id === extra.id)) return;
  const stepList = steps
    .map((s) => s.trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, MAX_STEPS)
    .map((s) => ({ id: newId(), text: s, done: false }));
  const now = Date.now();
  updateTasks((list) => [
    ...list,
    {
      id: extra.id ?? newId(),
      day,
      text: clean,
      note: note.trim().slice(0, 1000),
      done: false,
      doneAt: null,
      createdAt: now,
      updatedAt: now,
      deleted: false,
      steps: stepList,
      source: extra.source ?? 'me',
      goalId: extra.goalId ?? null,
      planItemId: extra.planItemId ?? null,
      pushCount: 0,
      minutes: 0,
    },
  ]);
}

/** Adds focus minutes to a to-do (from the focus timer). */
export function addMinutes(id: string, minutes: number) {
  if (minutes <= 0) return;
  const now = Date.now();
  updateTasks((list) => list.map((t) => (t.id === id ? { ...t, minutes: t.minutes + Math.round(minutes), updatedAt: now } : t)));
}

/** Fresh start: forgets every to-do on this phone. Nothing is sent from here. */
export function clearAllTasks() {
  updateTasks(() => [], true);
}

export function setDone(id: string, done: boolean) {
  const now = Date.now();
  updateTasks((list) =>
    list.map((t) => {
      if (t.id !== id) return t;
      // Ticking a to-do ticks its steps. Unticking one whose steps were all ticked unticks them too.
      const steps =
        done || t.steps.every((s) => s.done) ? t.steps.map((s) => ({ ...s, done })) : t.steps;
      return { ...t, done, doneAt: done ? now : null, steps, updatedAt: now };
    }),
  );
}

/** Change a to-do's steps; the to-do is done exactly when all its steps are. */
function changeSteps(id: string, fn: (steps: Step[]) => Step[]) {
  const now = Date.now();
  updateTasks((list) =>
    list.map((t) => {
      if (t.id !== id) return t;
      const steps = fn(t.steps).slice(0, MAX_STEPS);
      const done = steps.length > 0 ? steps.every((s) => s.done) : t.done;
      return { ...t, steps, done, doneAt: done ? (t.done ? t.doneAt : now) : null, updatedAt: now };
    }),
  );
}

export function addStep(id: string, text: string) {
  const clean = text.trim().slice(0, 200);
  if (!clean) return;
  changeSteps(id, (steps) => [...steps, { id: newId(), text: clean, done: false }]);
}

export function setStepDone(id: string, stepId: string, done: boolean) {
  changeSteps(id, (steps) => steps.map((s) => (s.id === stepId ? { ...s, done } : s)));
}

/** Empty text removes the step. */
export function editStep(id: string, stepId: string, text: string) {
  const clean = text.trim().slice(0, 200);
  changeSteps(id, (steps) =>
    clean ? steps.map((s) => (s.id === stepId ? { ...s, text: clean } : s)) : steps.filter((s) => s.id !== stepId),
  );
}

export function deleteStep(id: string, stepId: string) {
  changeSteps(id, (steps) => steps.filter((s) => s.id !== stepId));
}

export function editTask(id: string, text: string, note: string) {
  const now = Date.now();
  updateTasks((list) =>
    list.map((t) =>
      t.id === id ? { ...t, text: text.trim().slice(0, 200) || t.text, note: note.trim().slice(0, 1000), updatedAt: now } : t,
    ),
  );
}

/** Move a to-do to another day ("Do Tomorrow" / "Do Today"). Syncs like any other change. */
export function moveTask(id: string, day: string) {
  const now = Date.now();
  updateTasks((list) =>
    list.map((t) =>
      t.id === id && t.day !== day
        ? { ...t, day, pushCount: t.pushCount + (day > t.day && !t.done ? 1 : 0), updatedAt: now }
        : t,
    ),
  );
}

export function deleteTask(id: string) {
  const now = Date.now();
  updateTasks((list) => list.map((t) => (t.id === id ? { ...t, deleted: true, updatedAt: now } : t)));
}

/** Move unfinished tasks from a past day to today. */
export function carryOver(fromDay: string) {
  const now = Date.now();
  const to = today();
  updateTasks((list) =>
    list.map((t) =>
      t.day === fromDay && !t.done && !t.deleted && !isDailyCopy(t)
        ? { ...t, day: to, pushCount: t.pushCount + 1, updatedAt: now }
        : t,
    ),
  );
}

/**
 * Moves every unfinished to-do from earlier days to today, so nothing gets lost.
 * Run it after syncing, so a to-do already finished on another device isn't moved back.
 */
export function rollOver() {
  const to = today();
  if (!tasks.some((t) => t.day < to && !t.done && !t.deleted && !isDailyCopy(t))) return 0;
  const now = Date.now();
  let moved = 0;
  updateTasks((list) =>
    list.map((t) => {
      if (t.day >= to || t.done || t.deleted || isDailyCopy(t)) return t;
      moved++;
      return { ...t, day: to, pushCount: t.pushCount + 1, updatedAt: now };
    }),
  );
  return moved;
}

export function tasksFor(list: Task[], day: string) {
  return list.filter((t) => t.day === day && !t.deleted).sort((a, b) => a.createdAt - b.createdAt);
}

export function progress(list: Task[]) {
  const total = list.length;
  const done = list.filter((t) => t.done).length;
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
}

/** True right after today's list goes from not-done to 100% while the app is open. */
export function useJustCompleted(list: Task[]) {
  const [celebrate, setCelebrate] = useState(false);
  const prev = useRef<{ pct: number; done: number } | null>(null);
  const p = progress(list);
  useEffect(() => {
    // Only when the last one gets ticked, not when an unfinished one is deleted.
    const before = prev.current;
    if (before && before.pct < 100 && p.pct === 100 && p.total > 0 && p.done > before.done) setCelebrate(true);
    prev.current = { pct: p.pct, done: p.done };
  }, [p.pct, p.done, p.total]);
  return [celebrate, () => setCelebrate(false)] as const;
}

/** The current day, updating at midnight while the app stays open. */
export function useToday() {
  const [day, setDay] = useState(today);
  useEffect(() => {
    const id = setInterval(() => setDay(today()), 30_000);
    return () => clearInterval(id);
  }, []);
  return day;
}
