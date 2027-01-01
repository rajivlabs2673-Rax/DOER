/** Dates written for people: "Tue 5 Jan", "in 4 days". */
import { daysBetween } from './goals';

const at = (day: string) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 12);
};

/** "Tue 5 Jan" */
export const shortDate = (day: string) =>
  at(day).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });

/** "Mon 5 April 2027" */
export const longDate = (day: string) =>
  at(day).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });

export const weekdayShort = (day: string) => at(day).toLocaleDateString([], { weekday: 'short' });
export const weekdayIndex = (day: string) => at(day).getDay();
export const toDate = at;

/** "Today", "Tomorrow", "4 days left", "2 days late" */
export function daysLeft(today: string, due: string) {
  const n = daysBetween(today, due);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n < 0) return `${-n} day${n === -1 ? '' : 's'} late`;
  return `${n} days left`;
}
