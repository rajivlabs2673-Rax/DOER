/**
 * Proof: marks from timed past papers. The honest signal for a goal like 95%,
 * shown as marks (61/80), never as a made-up chance.
 * Also the "Park it" list: new ideas that wait until your main goal is done.
 */
import { useSyncExternalStore } from 'react';

import { createCollection, dateOrNull, num, str, type Synced } from './collection';
import Native from '../modules/app-blocker';

export type Proof = Synced & {
  goalId: string | null;
  subject: string;
  paper: string;
  marks: number;
  outOf: number;
  timed: boolean;
  day: string;
};

export const proofs = createCollection<Proof>({
  key: 'proof',
  table: 'proof',
  clean: (raw) => clean(raw),
  fromRow: (r) =>
    clean({
      id: r.id,
      goalId: r.goal_id,
      subject: r.subject,
      paper: r.paper,
      marks: r.marks,
      outOf: r.out_of,
      timed: r.timed,
      day: r.day,
      updatedAt: r.updated_at,
      deleted: r.deleted,
    }),
  toRow: (p, userId) => ({
    user_id: userId,
    id: p.id,
    goal_id: p.goalId,
    subject: p.subject,
    paper: p.paper,
    marks: p.marks,
    out_of: p.outOf,
    timed: p.timed,
    day: p.day,
    updated_at: p.updatedAt,
    deleted: p.deleted,
  }),
});

function clean(raw: unknown): Proof | null {
  const p = raw as Record<string, unknown> | null;
  const day = dateOrNull(p?.day);
  const outOf = num(p?.outOf);
  const marks = num(p?.marks);
  if (!p || typeof p.id !== 'string' || typeof p.subject !== 'string' || !day || outOf <= 0 || marks < 0 || marks > outOf)
    return null;
  return {
    id: p.id,
    goalId: typeof p.goalId === 'string' ? p.goalId : null,
    subject: str(p.subject, 60),
    paper: str(p.paper, 120),
    marks,
    outOf,
    timed: p.timed !== false,
    day,
    updatedAt: num(p.updatedAt, 1),
    deleted: !!p.deleted,
  };
}

/** "61/80" or "61 / 80" → marks and out-of. */
export function parseMarks(text: string): { marks: number; outOf: number } | null {
  const m = text.match(/(\d+(?:\.\d+)?)\s*(?:\/|out of|of)\s*(\d+(?:\.\d+)?)/i);
  if (!m) return null;
  const marks = Number(m[1]);
  const outOf = Number(m[2]);
  return outOf > 0 && marks <= outOf ? { marks, outOf } : null;
}

export function addProof(subject: string, marks: number, outOf: number, day: string, goalId: string | null = null) {
  const now = Date.now();
  proofs.put({ id: `p-${now.toString(36)}`, goalId, subject: subject.trim().slice(0, 60), paper: '', marks, outOf, timed: true, day, updatedAt: now, deleted: false });
}

/** The newest mark per subject. */
export function latestBySubject(list: Proof[]) {
  const m = new Map<string, Proof>();
  for (const p of [...list].filter((x) => !x.deleted).sort((a, b) => (a.day < b.day ? -1 : 1))) m.set(p.subject, p);
  return [...m.values()];
}

/** The checkpoint for timed papers: 85% or more means the top grades are in reach. */
export const CHECKPOINT = 0.85;

// ── Park it ─────────────────────────────────────────────────────────────

const IDEAS = 'parkedIdeas';
function loadIdeas(): { text: string; at: number }[] {
  try {
    const v = JSON.parse(Native.getItem(IDEAS) ?? '[]');
    return Array.isArray(v) ? v.filter((i) => i && typeof i.text === 'string') : [];
  } catch {
    return [];
  }
}
let ideas = loadIdeas();
const listeners = new Set<() => void>();

export function parkIdea(text: string) {
  const t = text.trim().slice(0, 300);
  if (!t) return;
  ideas = [...ideas, { text: t, at: Date.now() }];
  Native.setItem(IDEAS, JSON.stringify(ideas));
  listeners.forEach((l) => l());
}

export function clearIdeas() {
  ideas = [];
  Native.setItem(IDEAS, '[]');
  listeners.forEach((l) => l());
}

export function useIdeas() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => ideas,
  );
}
