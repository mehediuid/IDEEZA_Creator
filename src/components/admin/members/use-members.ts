"use client";

// The records the Members Manage pages keep in this browser (Prototype only), each read through
// useSyncExternalStore so every page, dialog and open tab sees the same thing:
// - ideeza:admin:members — new members, their papers' decisions, staff deactivated / removed / edited,
//   permissions (lib/admin/staff-members.ts);
// - ideeza:admin:members:work — teams, projects, tasks and comments made or changed here
//   (lib/admin/staff-edits.ts);
// - ideeza:admin:members:leave — decisions on leave requests (lib/admin/staff-leave.ts);
// - ideeza:admin:members:tracking — tracking settings (lib/admin/staff-tracking.ts);
// and Finance › Payroll's own record (usePayroll): Members Manage hires into it and removes from it.
// Everything here also exports the clock the pages share: today (this browser's day) and the minute now.

import * as React from "react";
import { addDays, dayKey, type DayKey } from "@/lib/blog/date-range";
import { worldOf } from "@/lib/admin/payroll-actions";
import { BASE_WORLD } from "@/lib/admin/payroll";
import { staffOn, type StaffWorld } from "@/lib/admin/staff";
import {
  EMPTY_MEMBERS,
  MEMBERS_KEY,
  candidateViewOf,
  candidatesIn,
  decisionsIn,
  membersStoreOf,
  sampleCandidatesOf,
  sampleDecisionsOf,
  type Candidate,
  type CandidateView,
  type Decision,
  type ListStatus,
  type MembersStore,
} from "@/lib/admin/staff-members";
import { WORK_KEY, workStoreOf, type WorkStore } from "@/lib/admin/staff-edits";
import { LEAVE_KEY, leaveStoreOf, type LeaveStore } from "@/lib/admin/staff-leave";
import { TRACKING_KEY, trackingStoreOf, type TrackingStore } from "@/lib/admin/staff-tracking";
import { usePayroll } from "@/components/admin/finance/journal/use-journal";

export type Slot<T> = { key: string; parse: (raw: unknown) => T; cache: { raw: string | null; value: T } | null; listeners: Set<() => void> };
export const slot = <T,>(key: string, parse: (raw: unknown) => T): Slot<T> => ({ key, parse, cache: null, listeners: new Set() });

function readSlot<T>(s: Slot<T>): T {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(s.key);
  } catch {
    raw = null;
  }
  if (s.cache && s.cache.raw === raw) return s.cache.value;
  let parsed: unknown = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = null;
  }
  s.cache = { raw, value: s.parse(parsed) };
  return s.cache.value;
}

function subscribeSlot<T>(s: Slot<T>, onChange: () => void) {
  s.listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === s.key) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    s.listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function writeSlot<T>(s: Slot<T>, value: T): boolean {
  try {
    window.localStorage.setItem(s.key, JSON.stringify(value));
  } catch {
    return false;
  }
  s.listeners.forEach((l) => l());
  return true;
}

export type RecordApi<S> = {
  /** Null until the page has read this browser. */
  store: S | null;
  /** Change the record from what this browser holds now; false when the browser's storage is full. */
  update: (change: (s: S) => S) => boolean;
  /** Put the record back as it was (Undo). */
  restore: (s: S) => boolean;
};

export function useRecord<S>(s: Slot<S>): RecordApi<S> {
  const store = React.useSyncExternalStore(
    React.useCallback((cb) => subscribeSlot(s, cb), [s]),
    () => readSlot(s),
    () => null,
  );
  const update = React.useCallback((change: (x: S) => S) => writeSlot(s, change(readSlot(s))), [s]);
  const restore = React.useCallback((x: S) => writeSlot(s, x), [s]);
  return { store, update, restore };
}

const MEMBERS = slot<MembersStore>(MEMBERS_KEY, membersStoreOf);
const WORK = slot<WorkStore>(WORK_KEY, workStoreOf);
const LEAVE = slot<LeaveStore>(LEAVE_KEY, leaveStoreOf);
const TRACKING = slot<TrackingStore>(TRACKING_KEY, trackingStoreOf);

export const useMembersStore = () => useRecord(MEMBERS);
export const useWorkStore = () => useRecord(WORK);
export const useLeaveStore = () => useRecord(LEAVE);
export const useTrackingStore = () => useRecord(TRACKING);
export { usePayroll };

// ── The clock ────────────────────────────────────────────────────────────────

const noSubscribe = () => () => {};
function subscribeMinute(cb: () => void) {
  const id = window.setInterval(cb, 15_000);
  return () => window.clearInterval(id);
}
/** The end of the minute we're in, so something done a moment ago already counts. Null on the server. */
export function useNow(): number | null {
  return React.useSyncExternalStore(subscribeMinute, () => Math.floor(Date.now() / 60_000) * 60_000 + 59_999, () => null);
}
/** Today in this browser's calendar (null on the server). */
export function useToday(): DayKey | null {
  return React.useSyncExternalStore(noSubscribe, () => dayKey(Date.now()), () => null);
}
/** Midnight today in this browser's clock. */
export const startOfToday = (now: number) => {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

// ── Everyone as the pages show them ──────────────────────────────────────────

/** The staff today with Payroll's hires and leavers. */
export function useStaff(today: DayKey | null): StaffWorld | null {
  const payroll = usePayroll();
  return React.useMemo(() => (today && payroll.store ? staffOn(today, worldOf(payroll.store)) : today ? staffOn(today, BASE_WORLD) : null), [today, payroll.store]);
}

/** New members (samples and those added here) and every decision on their papers. */
export function useCandidates(today: DayKey | null, now: number | null): { list: Candidate[]; decisions: Record<string, Decision>; viewOf: (c: Candidate) => CandidateView } | null {
  const members = useMembersStore();
  return React.useMemo(() => {
    if (!today || now === null) return null;
    const s = members.store ?? EMPTY_MEMBERS;
    const samples = sampleCandidatesOf(today, startOfToday(now));
    const list = candidatesIn(s, samples).filter((c) => !s.hired[c.id]);
    const decisions = decisionsIn(s, sampleDecisionsOf(samples));
    return { list, decisions, viewOf: (c: Candidate) => candidateViewOf(c, decisions, now, today) };
  }, [members.store, today, now]);
}

/** A staff member's list status: Active, or In Active (left, or deactivated here). */
export function staffStatusOf(s: MembersStore | null, m: { id: string; left: DayKey | null }, today: DayKey): ListStatus {
  if (m.left && m.left < today) return "inactive";
  const off = s?.deactivated[m.id];
  return off && off <= today ? "inactive" : "active";
}

/** The day before a day (someone removed today worked their last day yesterday). */
export const dayBefore = (d: DayKey) => addDays(d, -1);
