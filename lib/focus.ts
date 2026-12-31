/**
 * The focus timer. It counts up, so there's no time slot to miss.
 * The running session is saved on the phone, so closing the app doesn't lose it.
 * Stopping writes a focus session to the log and adds the minutes to the to-do.
 */
import { useSyncExternalStore } from 'react';

import { createCollection, dateOrNull, num, str, type Synced } from './collection';
import { addMinutes, getTasks, localDay, setDone, updateTasks } from './tasks';
import Native from '../modules/app-blocker';

export type FocusSession = Synced & {
  taskId: string | null;
  goalId: string | null;
  label: string;
  day: string;
  startedAt: number;
  endedAt: number;
  minutes: number;
  finished: boolean;
};

export const sessions = createCollection<FocusSession>({
  key: 'focusSessions',
  table: 'focus_sessions',
  clean: (raw) => clean(raw),
  fromRow: (r) =>
    clean({
      id: r.id,
      taskId: r.task_id,
      goalId: r.goal_id,
      label: r.label,
      day: r.day,
      startedAt: r.started_at,
      endedAt: r.ended_at,
      minutes: r.minutes,
      finished: r.finished,
      updatedAt: r.updated_at,
      deleted: r.deleted,
    }),
  toRow: (s, userId) => ({
    user_id: userId,
    id: s.id,
    task_id: s.taskId,
    goal_id: s.goalId,
    label: s.label,
    day: s.day,
    started_at: s.startedAt,
    ended_at: s.endedAt,
    minutes: s.minutes,
    finished: s.finished,
    updated_at: s.updatedAt,
    deleted: s.deleted,
  }),
});

function clean(raw: unknown): FocusSession | null {
  const s = raw as Record<string, unknown> | null;
  const day = dateOrNull(s?.day);
  if (!s || typeof s.id !== 'string' || !day) return null;
  return {
    id: s.id,
    taskId: typeof s.taskId === 'string' ? s.taskId : null,
    goalId: typeof s.goalId === 'string' ? s.goalId : null,
    label: str(s.label, 200),
    day,
    startedAt: num(s.startedAt),
    endedAt: num(s.endedAt),
    minutes: Math.max(0, Math.min(1440, Math.round(num(s.minutes)))),
    finished: !!s.finished,
    updatedAt: num(s.updatedAt, 1),
    deleted: !!s.deleted,
  };
}

// ── The running session ─────────────────────────────────────────────────

export type Active = {
  taskId: string | null;
  goalId: string | null;
  label: string;
  startedAt: number;
  /** "Start badly": a 10-minute target. null = open-ended. */
  targetMinutes: number | null;
};

const KEY = 'focusActive';
function load(): Active | null {
  try {
    const a = JSON.parse(Native.getItem(KEY) ?? 'null');
    return a && typeof a.startedAt === 'number' ? a : null;
  } catch {
    return null;
  }
}

let active: Active | null = load();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function useFocus() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => active,
  );
}

export function startFocus(a: Omit<Active, 'startedAt'>) {
  active = { ...a, startedAt: Date.now() };
  Native.setItem(KEY, JSON.stringify(active));
  emit();
}

export type StopHow = 'done' | 'later' | 'stuck';

/**
 * Ends the session. Under a minute isn't logged.
 * - done: ticks the to-do.
 * - later: leaves it on Today.
 * - stuck: leaves it, and marks it "Stuck" in its note so the next check-in helps with it.
 */
export function stopFocus(how: StopHow) {
  const a = active;
  if (!a) return 0;
  active = null;
  Native.removeItem(KEY);
  emit();
  const endedAt = Date.now();
  const minutes = Math.floor((endedAt - a.startedAt) / 60_000);
  if (minutes >= 1) {
    sessions.put({
      id: `f-${a.startedAt.toString(36)}`,
      taskId: a.taskId,
      goalId: a.goalId,
      label: a.label,
      day: localDay(a.startedAt),
      startedAt: a.startedAt,
      endedAt,
      minutes,
      finished: how === 'done',
      updatedAt: endedAt,
      deleted: false,
    });
    if (a.taskId) addMinutes(a.taskId, minutes);
  }
  if (a.taskId) {
    if (how === 'done') setDone(a.taskId, true);
    if (how === 'stuck') {
      const id = a.taskId;
      updateTasks((list) =>
        list.map((t) =>
          t.id === id && !t.note.startsWith('Stuck')
            ? { ...t, note: `Stuck ${localDay(endedAt)}. ${t.note}`.trim().slice(0, 1000), updatedAt: Date.now() }
            : t,
        ),
      );
    }
  }
  return minutes;
}

/** Minutes logged per day (focus sessions). */
export function minutesByDay(list: FocusSession[]) {
  const m = new Map<string, number>();
  for (const s of list) if (!s.deleted) m.set(s.day, (m.get(s.day) ?? 0) + s.minutes);
  return m;
}

/** The task a session is for, if it still exists. */
export const taskFor = (a: Active | null) => (a?.taskId ? (getTasks().find((t) => t.id === a.taskId) ?? null) : null);
