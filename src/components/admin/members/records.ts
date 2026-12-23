"use client";

// How the Members Manage records are read from and written to this browser, and the two records Finance ›
// Payroll reads too (Prototype only): ideeza:admin:members (a name, e-mail or craft edited on Members) and
// ideeza:admin:members:leave (decisions on leave requests). In their own file so that Payroll's record
// (finance/journal/use-journal.ts) and Members Manage (use-members.ts) read the same ones.

import * as React from "react";
import type { DayKey } from "@/lib/blog/date-range";
import { withPeople, worldOf, type PayrollStore } from "@/lib/admin/payroll-actions";
import { MEMBERS_KEY, membersStoreOf, type MembersStore } from "@/lib/admin/staff-members";
import { LEAVE_KEY, leaveMovesOf, leaveStoreOf, type LeaveStore } from "@/lib/admin/staff-leave";

export type Slot<T> = { key: string; parse: (raw: unknown) => T; cache: { raw: string | null; value: T } | null; listeners: Set<() => void> };
export const slot = <T,>(key: string, parse: (raw: unknown) => T): Slot<T> => ({ key, parse, cache: null, listeners: new Set() });

export function readSlot<T>(s: Slot<T>): T {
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

export const MEMBERS = slot<MembersStore>(MEMBERS_KEY, membersStoreOf);
export const LEAVE = slot<LeaveStore>(LEAVE_KEY, leaveStoreOf);

const peopled = new WeakMap<PayrollStore, { members: MembersStore; leave: LeaveStore; today: DayKey; out: PayrollStore }>();
/** Payroll's record with Members' edits and the leave decisions on it: every page reads this one, so a name,
 *  a payslip's days and the tracked time agree. The same object as long as none of them changes. */
export function payrollWithPeople(payroll: PayrollStore, members: MembersStore, leave: LeaveStore, today: DayKey): PayrollStore {
  const hit = peopled.get(payroll);
  if (hit && hit.members === members && hit.leave === leave && hit.today === today) return hit.out;
  const plain = Object.keys(members.edits).length === 0 && Object.keys(leave.decisions).length === 0;
  const out = plain ? payroll : withPeople(payroll, { edits: members.edits, leave: leaveMovesOf(leave, today, worldOf(payroll)) });
  peopled.set(payroll, { members, leave, today, out });
  return out;
}
