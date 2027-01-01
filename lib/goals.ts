/**
 * Goals and their plans.
 *
 * A goal is something you're working toward (an exam grade, an app launch, a fitness target).
 * Its plan is an ordered list of items. Claude writes most of them from your chats (source "claude"),
 * and you can add, edit, tick, reorder or delete any of them.
 *
 * Two kinds of plan item:
 * - daily: copied onto Today every day (the daily minimum).
 * - ordered: done once; Today shows the next unticked one of the main goal.
 */
import { createCollection, dateOrNull, num, str, type Synced } from './collection';
import { SEED_GOALS, SEED_PLAN } from './seedPlan';
import { addTask, dayOffset, deleteTask, editTask, getTasks, isDailyCopy, setDone, today, updateTasks, type Task } from './tasks';
import Native from '../modules/app-blocker';

export type Area = 'study' | 'body' | 'mind' | 'startup' | 'money' | 'people' | 'future';
const AREAS: Area[] = ['study', 'body', 'mind', 'startup', 'money', 'people', 'future'];

export type Goal = Synced & {
  title: string;
  area: Area;
  /** What reaching it looks like, in a line. */
  target: string;
  deadline: string | null;
  isMain: boolean;
  /** Paused goals stay on the Goals tab but put nothing on Today. */
  paused: boolean;
  why: string;
  position: number;
  createdAt: number;
};

export type PlanItem = Synced & {
  goalId: string;
  position: number;
  text: string;
  /** When it counts as done. */
  doneWhen: string;
  /** Group name, like "Physics practical". */
  phase: string;
  /** The date this item's group is for (a practical, a paper). */
  dueDate: string | null;
  daily: boolean;
  done: boolean;
  doneAt: number | null;
  source: 'me' | 'claude';
  createdAt: number;
};

export const goals = createCollection<Goal>({
  key: 'goals',
  table: 'goals',
  clean: (raw) => cleanGoal(raw),
  fromRow: (r) =>
    cleanGoal({
      id: r.id,
      title: r.title,
      area: r.area,
      target: r.target,
      deadline: r.deadline,
      isMain: r.is_main,
      paused: r.paused,
      why: r.why,
      position: r.position,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      deleted: r.deleted,
    }),
  toRow: (g, userId) => ({
    user_id: userId,
    id: g.id,
    title: g.title,
    area: g.area,
    target: g.target,
    deadline: g.deadline,
    is_main: g.isMain,
    paused: g.paused,
    why: g.why,
    position: g.position,
    created_at: g.createdAt,
    updated_at: g.updatedAt,
    deleted: g.deleted,
  }),
});

export const plan = createCollection<PlanItem>({
  key: 'planItems',
  table: 'plan_items',
  clean: (raw) => cleanItem(raw),
  fromRow: (r) =>
    cleanItem({
      id: r.id,
      goalId: r.goal_id,
      position: r.position,
      text: r.text,
      doneWhen: r.done_when,
      phase: r.phase,
      dueDate: r.due_date,
      daily: r.daily,
      done: r.done,
      doneAt: r.done_at,
      source: r.source,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      deleted: r.deleted,
    }),
  toRow: (p, userId) => ({
    user_id: userId,
    id: p.id,
    goal_id: p.goalId,
    position: p.position,
    text: p.text,
    done_when: p.doneWhen,
    phase: p.phase,
    due_date: p.dueDate,
    daily: p.daily,
    done: p.done,
    done_at: p.doneAt,
    source: p.source,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
    deleted: p.deleted,
  }),
});

function cleanGoal(raw: unknown): Goal | null {
  const g = raw as Record<string, unknown> | null;
  if (!g || typeof g.id !== 'string' || typeof g.title !== 'string' || !g.title) return null;
  return {
    id: g.id,
    title: str(g.title, 120),
    area: AREAS.includes(g.area as Area) ? (g.area as Area) : 'study',
    target: str(g.target, 300),
    deadline: dateOrNull(g.deadline),
    isMain: !!g.isMain,
    paused: !!g.paused,
    why: str(g.why, 500),
    position: num(g.position),
    createdAt: num(g.createdAt, Date.now()),
    updatedAt: num(g.updatedAt, 1),
    deleted: !!g.deleted,
  };
}

function cleanItem(raw: unknown): PlanItem | null {
  const p = raw as Record<string, unknown> | null;
  if (!p || typeof p.id !== 'string' || typeof p.goalId !== 'string' || typeof p.text !== 'string' || !p.text) return null;
  return {
    id: p.id,
    goalId: p.goalId,
    position: num(p.position),
    text: str(p.text, 200),
    doneWhen: str(p.doneWhen, 300),
    phase: str(p.phase, 80),
    dueDate: dateOrNull(p.dueDate),
    daily: !!p.daily,
    done: !!p.done,
    doneAt: p.doneAt === null || p.doneAt === undefined ? null : num(p.doneAt),
    source: p.source === 'me' ? 'me' : 'claude',
    createdAt: num(p.createdAt, Date.now()),
    updatedAt: num(p.updatedAt, 1),
    deleted: !!p.deleted,
  };
}

// ── Seeding ─────────────────────────────────────────────────────────────

/**
 * Loads the starting goals and plan once, on this phone. They have the oldest possible edit time,
 * so anything already on the server (or written later by Claude) wins over them.
 */
export function seedOnce() {
  if (Native.getItem('seededV2') === '1') return;
  const now = Date.now();
  const haveGoals = new Set(goals.get().map((g) => g.id));
  for (const g of SEED_GOALS) {
    if (!haveGoals.has(g.id)) goals.put({ ...g, createdAt: now, updatedAt: 1, deleted: false });
  }
  const haveItems = new Set(plan.get().map((p) => p.id));
  for (const p of SEED_PLAN) {
    if (!haveItems.has(p.id))
      plan.put({ ...p, done: false, doneAt: null, source: 'claude', createdAt: now, updatedAt: 1, deleted: false });
  }
  Native.setItem('seededV2', '1');
}

// ── Reading ─────────────────────────────────────────────────────────────

export const byPosition = <T extends { position: number }>(a: T, b: T) => a.position - b.position;

export function mainGoal(list: Goal[]) {
  const liveGoals = list.filter((g) => !g.deleted);
  return liveGoals.find((g) => g.isMain && !g.paused) ?? liveGoals.find((g) => !g.paused) ?? null;
}

export const itemsFor = (items: PlanItem[], goalId: string) =>
  items.filter((p) => p.goalId === goalId && !p.deleted).sort(byPosition);

/** The next unticked one-time item of a goal. */
export const nextItem = (items: PlanItem[], goalId: string) =>
  itemsFor(items, goalId).find((p) => !p.daily && !p.done) ?? null;

/** The next fixed date in a goal's plan (a practical, a paper), from today on. */
export function nextDate(items: PlanItem[], goalId: string, day: string) {
  const dates = itemsFor(items, goalId)
    .filter((p) => p.dueDate && p.dueDate >= day)
    .sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : a.dueDate! > b.dueDate! ? 1 : a.position - b.position));
  const first = dates[0];
  return first ? { phase: first.phase, date: first.dueDate! } : null;
}

export function daysBetween(from: string, to: string) {
  const [y1, m1, d1] = from.split('-').map(Number) as [number, number, number];
  const [y2, m2, d2] = to.split('-').map(Number) as [number, number, number];
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

export type Forecast = {
  left: number;
  done: number;
  /** One-time items done per day over the last 14 days. */
  pace: number;
  finish: string | null;
  /** Days of slack before the deadline (negative = late), when both exist. */
  slack: number | null;
  /** Extra items a day needed to finish by the deadline, when behind. */
  catchUp: number | null;
};

/** Pace and finish date for one goal (or one group of its plan, with `phase`). No percentages. */
export function forecast(items: PlanItem[], goalId: string, deadline: string | null, day: string, phase?: string): Forecast {
  const list = itemsFor(items, goalId).filter((p) => !p.daily && (phase === undefined || p.phase === phase));
  const left = list.filter((p) => !p.done).length;
  const done = list.length - left;
  const since = Date.now() - 14 * 86_400_000;
  // Pace counts everything ticked in the goal in the last two weeks, not only this group.
  const recent = itemsFor(items, goalId).filter((p) => !p.daily && p.done && (p.doneAt ?? 0) >= since).length;
  const pace = recent / 14;
  const finish = left === 0 ? day : pace > 0 ? dayOffset(day, Math.ceil(left / pace)) : null;
  const slack = finish && deadline ? daysBetween(finish, deadline) : null;
  const daysLeft = deadline ? daysBetween(day, deadline) : null;
  const catchUp =
    slack !== null && slack < 0 && daysLeft && daysLeft > 0 ? Math.max(1, Math.ceil(left / daysLeft - pace)) : null;
  return { left, done, pace, finish, slack, catchUp };
}

// ── Keeping Today in step with the plan ─────────────────────────────────

const compact = (day: string) => day.replace(/-/g, '');
export const dailyTaskId = (itemId: string, day: string) => `daily-${itemId}-${compact(day)}`.slice(0, 64);
export const planTaskId = (itemId: string) => `plan-${itemId}`.slice(0, 64);

/**
 * Puts today's must-dos on Today:
 * - a fresh copy of every daily item of each live goal,
 * - the next unticked item of the main goal.
 * Also ticks a plan item when its to-do is ticked, and the other way round.
 * Safe to run often; it only adds what's missing.
 */
export function reconcile(day = today()) {
  const goalList = goals.get().filter((g) => !g.deleted);
  const live = new Map(goalList.filter((g) => !g.paused).map((g) => [g.id, g]));
  const items = plan.get();
  const taskById = new Map(getTasks().map((t) => [t.id, t]));

  // 1. A plan item and its to-do stay ticked together. Whichever changed last wins.
  for (const t of taskById.values()) {
    if (!t.planItemId || isDailyCopy(t)) continue;
    const item = items.find((p) => p.id === t.planItemId);
    if (!item || item.deleted) continue;
    if (t.deleted) {
      // Deleting an unfinished must-do from Today drops it from the plan ("drop it").
      if (!item.done && t.updatedAt >= item.updatedAt)
        plan.update(item.id, (p) => ({ ...p, deleted: true, updatedAt: Date.now() }));
      continue;
    }
    if (t.done === item.done) continue;
    if (t.updatedAt >= item.updatedAt) {
      plan.update(item.id, (p) => ({ ...p, done: t.done, doneAt: t.done ? (t.doneAt ?? Date.now()) : null, updatedAt: Date.now() }));
    } else {
      setDone(t.id, item.done);
    }
  }

  // 2. Daily copies for today.
  for (const item of plan.get()) {
    if (!item.daily || item.deleted || !live.has(item.goalId)) continue;
    const id = dailyTaskId(item.id, day);
    if (taskById.has(id)) continue;
    // A copy moved here from another day already covers it.
    if ([...taskById.values()].some((t) => t.day === day && t.planItemId === item.id && isDailyCopy(t) && !t.deleted)) continue;
    addTask(day, item.text, item.doneWhen, [], { id, source: 'claude', goalId: item.goalId, planItemId: item.id });
  }

  // 3. The next item of the main goal.
  const main = mainGoal(goalList);
  if (main) {
    const next = nextItem(plan.get(), main.id);
    if (next) {
      const id = planTaskId(next.id);
      if (!taskById.has(id)) {
        addTask(day, next.text, next.doneWhen, [], { id, source: 'claude', goalId: main.id, planItemId: next.id });
      }
    }
  }
}

/** Puts any plan item on Today now ("Do today" on the Goals tab). */
export function doToday(item: PlanItem, day = today()) {
  const id = planTaskId(item.id);
  const existing = getTasks().find((t) => t.id === id);
  if (existing && !existing.deleted) {
    if (existing.day !== day)
      updateTasks((list) => list.map((t) => (t.id === id ? { ...t, day, updatedAt: Date.now() } : t)));
    return;
  }
  if (existing?.deleted) {
    updateTasks((list) => list.map((t) => (t.id === id ? { ...t, deleted: false, day, updatedAt: Date.now() } : t)));
    return;
  }
  addTask(day, item.text, item.doneWhen, [], { id, source: item.source, goalId: item.goalId, planItemId: item.id });
}

export function setItemDone(id: string, done: boolean) {
  plan.update(id, (p) => ({ ...p, done, doneAt: done ? Date.now() : null, updatedAt: Date.now() }));
  reconcile();
}

export function addItem(goalId: string, text: string, phase = '', dueDate: string | null = null) {
  const clean = text.trim().slice(0, 200);
  if (!clean) return;
  const list = itemsFor(plan.get(), goalId);
  // Goes last in its own group, so it comes up before the groups with later dates.
  const group = list.filter((p) => !p.daily && p.phase === phase && p.dueDate === dueDate);
  const lastInGroup = group[group.length - 1];
  const position = lastInGroup ? lastInGroup.position + 1 : (list[list.length - 1]?.position ?? 0) + 10;
  const now = Date.now();
  plan.put({
    id: `me-${now.toString(36)}`,
    goalId,
    position,
    text: clean,
    doneWhen: '',
    phase,
    dueDate,
    daily: false,
    done: false,
    doneAt: null,
    source: 'me',
    createdAt: now,
    updatedAt: now,
    deleted: false,
  });
}

/** Renames a plan item, and its to-do if it's already on Today. */
export function editItem(id: string, text: string) {
  const clean = text.trim().slice(0, 200);
  if (!clean) return;
  plan.update(id, (p) => ({ ...p, text: clean, updatedAt: Date.now() }));
  const task = getTasks().find((t) => t.id === planTaskId(id) && !t.deleted);
  if (task) editTask(task.id, clean, task.note);
}

/** Takes an item out of the plan, and off Today if it isn't done yet. */
export function removeItem(id: string) {
  plan.remove(id);
  const task = getTasks().find((t) => t.id === planTaskId(id) && !t.deleted);
  if (task && !task.done) deleteTask(task.id);
  reconcile();
}

export type PlanGroup = {
  key: string;
  name: string;
  due: string | null;
  items: PlanItem[];
  left: number;
  /** The shared "done when" line, if every item has the same one. */
  doneWhen: string;
};

/** A goal's one-time items grouped by exam or phase: soonest date first, finished groups last. */
export function planGroups(items: PlanItem[], goalId: string): PlanGroup[] {
  const map = new Map<string, PlanGroup>();
  for (const p of itemsFor(items, goalId)) {
    if (p.daily) continue;
    const key = `${p.phase}|${p.dueDate ?? ''}`;
    const g = map.get(key) ?? { key, name: p.phase || 'Other tasks', due: p.dueDate, items: [], left: 0, doneWhen: '' };
    g.items.push(p);
    if (!p.done) g.left++;
    map.set(key, g);
  }
  const groups = [...map.values()];
  for (const g of groups) {
    const first = g.items[0]!.doneWhen;
    if (first && g.items.length > 1 && g.items.every((i) => i.doneWhen === first)) g.doneWhen = first;
  }
  return groups.sort(
    (a, b) => Number(a.left === 0) - Number(b.left === 0) || (a.due ?? '9999').localeCompare(b.due ?? '9999'),
  );
}

export function updateGoal(id: string, fn: (g: Goal) => Goal) {
  goals.update(id, (g) => ({ ...fn(g), updatedAt: Date.now() }));
}

/** Makes one goal the main goal (only one at a time). */
export function makeMain(id: string) {
  const now = Date.now();
  for (const g of goals.get()) {
    if (g.isMain !== (g.id === id)) goals.update(g.id, (x) => ({ ...x, isMain: x.id === id, paused: x.id === id ? false : x.paused, updatedAt: now }));
  }
}

/** True when this to-do is a must-do (set from the plan, or by Claude). */
export const isMust = (t: Task) => t.source === 'claude' || t.planItemId !== null;
