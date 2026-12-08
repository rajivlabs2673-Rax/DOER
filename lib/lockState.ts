/** The Permanent Blocker's state, shared by every tab. Call refreshLock() after anything that may change it. */
import { useSyncExternalStore } from 'react';

import Lock from '../modules/app-blocker';

type LockSnap = { endsAt: number | null; startedAt: number | null };

let snap: LockSnap = { endsAt: Lock.getLockEndsAt(), startedAt: Lock.getLockStartedAt() };
const listeners = new Set<() => void>();

export function refreshLock() {
  // Keeps the Lock Screen countdown matching the lock (starts, moves or removes it).
  try {
    Lock.syncLiveActivity();
  } catch {
    // An older build without Live Activities.
  }
  const endsAt = Lock.getLockEndsAt();
  const startedAt = Lock.getLockStartedAt();
  if (endsAt !== snap.endsAt || startedAt !== snap.startedAt) {
    snap = { endsAt, startedAt };
    listeners.forEach((l) => l());
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useLock() {
  return useSyncExternalStore(subscribe, () => snap);
}
