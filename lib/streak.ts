/**
 * Daily streak: the days in a row on which you finished every to-do you had.
 * Kept on this iPhone. A day counts once its list (at least one to-do) hits 100%.
 */
import { useSyncExternalStore } from 'react';

import Native from '../modules/app-blocker';
import { dayOffset } from './tasks';

const KEY = 'streakDays';

function load(): string[] {
  try {
    const v = JSON.parse(Native.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((d) => typeof d === 'string') : [];
  } catch {
    return [];
  }
}

let days = new Set(load());
let version = 0;
const listeners = new Set<() => void>();

/** Records that every to-do on `day` is done. */
export function markDayComplete(day: string) {
  if (days.has(day)) return;
  days = new Set([...days, day].sort().slice(-400));
  Native.setItem(KEY, JSON.stringify([...days]));
  version++;
  listeners.forEach((l) => l());
}

/** Takes a day back off the streak, e.g. when a to-do is un-ticked or a new one is added. */
export function unmarkDay(day: string) {
  if (!days.has(day)) return;
  days = new Set([...days].filter((d) => d !== day));
  Native.setItem(KEY, JSON.stringify([...days]));
  version++;
  listeners.forEach((l) => l());
}

/** Days in a row up to today. Today not finished yet doesn't break it: it counts from yesterday. */
export function streakFor(today: string) {
  let n = 0;
  let d = days.has(today) ? today : dayOffset(today, -1);
  while (days.has(d)) {
    n++;
    d = dayOffset(d, -1);
  }
  return n;
}

/** Re-renders when a day is marked or unmarked. */
export function useStreak(today: string) {
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => version,
  );
  return { count: streakFor(today), todayDone: days.has(today) };
}
