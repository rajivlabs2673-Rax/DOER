/**
 * Starting goals and plan items, loaded once on a new phone.
 * Empty on purpose: your goals and plan live in your account, written by Claude from chat
 * (or added on the Goals tab), so nothing personal is kept in this code.
 */
import type { Goal, PlanItem } from './goals';

type SeedGoal = Omit<Goal, 'createdAt' | 'updatedAt' | 'deleted'>;
type SeedItem = Omit<PlanItem, 'done' | 'doneAt' | 'source' | 'createdAt' | 'updatedAt' | 'deleted'>;

export const SEED_GOALS: SeedGoal[] = [];
export const SEED_PLAN: SeedItem[] = [];
