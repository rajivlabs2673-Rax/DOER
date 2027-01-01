/**
 * "Start my day": when you started, and when you mean to sleep.
 * A day here runs from 4 AM to 4 AM, so the clock carries on past midnight.
 * Bedtime goes back to 12:30 AM each new day. Kept on this phone only.
 */
import { useSyncExternalStore } from 'react';

import { dayOffset, localDay } from './tasks';
import Native from '../modules/app-blocker';

/** `bedtime` is minutes after midnight, as on a clock: 30 = 12:30 AM, 1350 = 10:30 PM. */
export type MyDay = { day: string; startedAt: number | null; bedtime: number };

const KEY = 'myDay';
const DEFAULT_BEDTIME = 30;
/** Bedtimes agreed in advance for one date. */
const PLANNED: Record<string, number> = { '2027-01-01': 90 };
const NOON = 12 * 60;
const ROLLS_AT_HOUR = 4;

const timeOn = (day: string, minutes: number) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, Math.floor(minutes / 60), minutes % 60).getTime();
};

/** When bedtime falls: times before noon belong to the night after `day`. */
export const bedtimeAt = (d: MyDay) => timeOn(d.bedtime < NOON ? dayOffset(d.day, 1) : d.day, d.bedtime);

function load(): MyDay | null {
  try {
    const v = JSON.parse(Native.getItem(KEY) ?? 'null');
    if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v.day) || !Number.isInteger(v.bedtime) || v.bedtime < 0 || v.bedtime >= 1440) return null;
    return { day: v.day, startedAt: Number.isFinite(v.startedAt) ? v.startedAt : null, bedtime: v.bedtime };
  } catch {
    return null;
  }
}

let saved = load();
const listeners = new Set<() => void>();

/** The day `now` belongs to. A late bedtime keeps its day going past 4 AM. */
export function myDayAt(stored: MyDay | null, now: number): MyDay {
  if (stored && now < Math.max(timeOn(dayOffset(stored.day, 1), ROLLS_AT_HOUR * 60), bedtimeAt(stored))) return stored;
  const d = new Date(now);
  const day = d.getHours() < ROLLS_AT_HOUR ? dayOffset(localDay(now), -1) : localDay(now);
  return { day, startedAt: null, bedtime: PLANNED[day] ?? DEFAULT_BEDTIME };
}

function save(next: MyDay) {
  saved = next;
  Native.setItem(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

export const startMyDay = () => save({ ...myDayAt(saved, Date.now()), startedAt: Date.now() });
export const resetMyDay = () => save({ ...myDayAt(saved, Date.now()), startedAt: null });
export const setBedtime = (minutes: number) => save({ ...myDayAt(saved, Date.now()), bedtime: minutes });

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const useMyDay = (now: number) => myDayAt(useSyncExternalStore(subscribe, () => saved), now);
