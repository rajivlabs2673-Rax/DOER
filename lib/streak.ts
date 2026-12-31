/**
 * Daily streak: the days in a row on which you did your daily minimum
 * (or, with no daily minimum set, finished every to-do you had).
 * One missed day a week is forgiven, so one bad day doesn't wipe your record.
 * Kept on this iPhone.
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

/** Clears the streak (Fresh start). */
export function resetStreak() {
  days = new Set();
  Native.setItem(KEY, '[]');
  version++;
  listeners.forEach((l) => l());
}

/** Monday of the week that holds `day`, as YYYY-MM-DD. */
function weekKey(day: string) {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const dow = new Date(y, m - 1, d, 12).getDay();
  return dayOffset(day, -((dow + 6) % 7));
}

/**
 * Days done in a row up to today. Today not finished yet doesn't break it.
 * One missed day per week (Monday to Sunday) is forgiven; a second miss in the same week ends it.
 */
export function streakFor(today: string) {
  let n = 0;
  const forgiven = new Set<string>();
  let d = days.has(today) ? today : dayOffset(today, -1);
  for (let i = 0; i < 800; i++) {
    if (days.has(d)) {
      n++;
    } else {
      const wk = weekKey(d);
      // A forgiven miss needs a done day before it, or the streak simply started here.
      if (forgiven.has(wk) || !days.has(dayOffset(d, -1))) break;
      forgiven.add(wk);
    }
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
