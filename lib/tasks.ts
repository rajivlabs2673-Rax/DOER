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
};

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
          .map((t: Task) => ({ ...t, steps: cleanSteps(t.steps) }))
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

const newId = () => {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  const hex = (n: number) =>
    Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${'89ab'[Math.floor(Math.random() * 4)]}${hex(3)}-${hex(12)}`;
};

export function addTask(day: string, text: string, note = '', steps: string[] = []) {
  const clean = text.trim().slice(0, 200);
  if (!clean) return;
  const stepList = steps
    .map((s) => s.trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, MAX_STEPS)
    .map((s) => ({ id: newId(), text: s, done: false }));
  const now = Date.now();
  updateTasks((list) => [
    ...list,
    {
      id: newId(),
      day,
      text: clean,
      note: note.trim().slice(0, 1000),
      done: false,
      doneAt: null,
      createdAt: now,
      updatedAt: now,
      deleted: false,
      steps: stepList,
    },
  ]);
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
  updateTasks((list) => list.map((t) => (t.id === id && t.day !== day ? { ...t, day, updatedAt: now } : t)));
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
    list.map((t) => (t.day === fromDay && !t.done && !t.deleted ? { ...t, day: to, updatedAt: now } : t)),
  );
}

/**
 * Moves every unfinished to-do from earlier days to today, so nothing gets lost.
 * Run it after syncing, so a to-do already finished on another device isn't moved back.
 */
export function rollOver() {
  const to = today();
  if (!tasks.some((t) => t.day < to && !t.done && !t.deleted)) return 0;
  const now = Date.now();
  let moved = 0;
  updateTasks((list) =>
    list.map((t) => {
      if (t.day >= to || t.done || t.deleted) return t;
      moved++;
      return { ...t, day: to, updatedAt: now };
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
