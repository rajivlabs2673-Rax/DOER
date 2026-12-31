/**
 * Fresh start: DOER 2 begins with nothing from before.
 * On this phone it forgets every to-do, the streak, focus sessions, gym and run logs and proof marks.
 * With `everywhere`, it first asks the server to clear the same history for your account
 * (so the browser extension drops the old to-dos too). Goals and the plan stay: they're the future.
 * It can't be undone.
 */
import { habits } from './habits';
import { goals, plan, reconcile, seedOnce } from './goals';
import { sessions } from './focus';
import { proofs } from './proof';
import { resetStreak } from './streak';
import { sb } from './sync';
import { clearAllTasks } from './tasks';
import Native from '../modules/app-blocker';

const DONE_KEY = 'freshStartDone';

export const freshStartDone = () => Native.getItem(DONE_KEY) !== null;

/** "Keep my old data": skip the question for good. */
export function skipFreshStart() {
  Native.setItem(DONE_KEY, `kept ${new Date().toISOString()}`);
}

export async function freshStart(everywhere: boolean) {
  if (everywhere) {
    const { data } = await sb().auth.getSession();
    if (data.session) {
      const { error } = await sb().rpc('fresh_start');
      if (error) {
        if (/fresh_start|function|does not exist/i.test(error.message))
          throw new Error('The server isn’t ready for this yet. Clear this phone only, or try again once Claude has set up the server.');
        throw error;
      }
      // Fetch everything again from the start, so the cleared history comes down as deleted.
      Native.removeItem('syncState');
    }
  }
  clearAllTasks();
  resetStreak();
  sessions.replaceAll([]);
  habits.replaceAll([]);
  proofs.replaceAll([]);
  // Daily-minimum ticks start over; the plan itself stays.
  for (const p of plan.get()) {
    if (p.daily && p.done) plan.update(p.id, (x) => ({ ...x, done: false, doneAt: null, updatedAt: Date.now() }));
  }
  if (goals.get().length === 0) seedOnce();
  Native.setItem(DONE_KEY, `fresh ${new Date().toISOString()}`);
  reconcile();
}
