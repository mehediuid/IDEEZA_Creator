// The presell campaign's lock (dev team's gap list, item 17) as commerce's answer to engineering's
// write and delete gates (manual/guards.ts). components/commerce/commerce-root.tsx registers it at
// the app root, after the 100 % sale's lock, so a project sold in full keeps that lock's words.
//
// While the project's campaign is open (market/presell.ts `presellLockOf`), every write is
// `locked` with the lock's line, `lockOf` names it for the choosers that leave a locked project
// out, and delete is blocked. The campaign's own Prototype-only switch (the ⋯ menu) writes the
// presell record directly, so it still works while the project is locked.
//
// Pure over a `PresellSource`, so node:test runs each guard on plain data.

import {
  lockedDeleteBlockOf,
  registerDeleteGuard,
  registerWriteGuard,
  type DeleteGuard,
  type GuardProject,
  type LockedVerdict,
  type WriteGuard,
  type WriteVerdict,
} from "../manual/public";
import { presellLockLine, presellLockOf, type PresellStore } from "../market/presell";

/** Where the guards read: the presell store in the browser. */
export type PresellSource = {
  /** The store as it is now (`readPresell`). */
  store: () => PresellStore;
  /** Fires when any store key changes (`subscribeStores`). */
  subscribe: (onChange: () => void) => () => void;
  /** The clock (Date.now in the browser). */
  now: () => number;
};

const FREE: WriteVerdict = { kind: "free" };

/** The lock as a verdict, or null. */
function lockAt(src: PresellSource, projectId: string, now: number): LockedVerdict | null {
  const lock = presellLockOf(src.store(), projectId, now);
  return lock ? { kind: "locked", reason: presellLockLine(lock) } : null;
}

/** Every write is locked while the campaign is open. */
export function presellGuard(src: PresellSource): WriteGuard {
  return {
    id: "commerce.presell",
    check: (p: GuardProject, _change, now) => lockAt(src, p.id, now) ?? FREE,
    lockOf: (p: GuardProject) => lockAt(src, p.id, src.now()),
    subscribe: src.subscribe,
    snapshot: src.store,
  };
}

/** Delete waits for the campaign to end. */
export function presellDeleteGuard(src: PresellSource): DeleteGuard {
  return {
    id: "commerce.presellDelete",
    check: (p, now) => {
      const lock = lockAt(src, p.id, now);
      return lock ? lockedDeleteBlockOf(lock.reason) : null;
    },
  };
}

/** Registers both and returns the unregister. */
export function registerPresellGuards(src: PresellSource): () => void {
  const off = [registerWriteGuard(presellGuard(src)), registerDeleteGuard(presellDeleteGuard(src))];
  return () => {
    for (const o of off) o();
  };
}
