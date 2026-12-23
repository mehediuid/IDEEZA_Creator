"use client";

// The records the Members Manage pages keep in this browser (Prototype only), each read through
// useSyncExternalStore so every page, dialog and open tab sees the same thing:
// - ideeza:admin:members — new members, their papers' decisions, staff deactivated / removed / edited,
//   permissions (lib/admin/staff-members.ts), read through records.ts;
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
  candidateViewOf,
  candidatesIn,
  decisionsIn,
  pausesOf,
  sampleCandidatesOf,
  sampleDecisionsOf,
  type Candidate,
  type CandidateView,
  type Decision,
  type ListStatus,
  type MembersStore,
} from "@/lib/admin/staff-members";
import { WORK_KEY, workStoreOf, type WorkStore } from "@/lib/admin/staff-edits";
import { TRACKING_KEY, keptTrackingOf, trackingStoreOf, withPauses, type TrackingStore } from "@/lib/admin/staff-tracking";
import { usePayroll } from "@/components/admin/finance/journal/use-journal";
import { LEAVE, MEMBERS, slot, useRecord, type RecordApi } from "./records";

export { slot, useRecord, type RecordApi, type Slot } from "./records";

const WORK = slot<WorkStore>(WORK_KEY, workStoreOf);
const TRACKING = slot<TrackingStore>(TRACKING_KEY, trackingStoreOf);

export const useMembersStore = () => useRecord(MEMBERS);
export const useWorkStore = () => useRecord(WORK);
export const useLeaveStore = () => useRecord(LEAVE);
/** The tracking settings, with the days someone was deactivated on Members (their time isn't tracked then). */
export function useTrackingStore(): RecordApi<TrackingStore> {
  const { store, update, restore } = useRecord(TRACKING);
  const members = useRecord(MEMBERS).store;
  const shown = React.useMemo(() => (store && members ? withPauses(store, pausesOf(members)) : null), [store, members]);
  const back = React.useCallback((s: TrackingStore) => restore(keptTrackingOf(s)), [restore]);
  return { store: shown, update, restore: back };
}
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

// ── Everyone as the pages show them ──────────────────────────────────────────

/** The staff today with Payroll's hires, leavers and changes, and the names, e-mails and crafts edited on
 *  Members (they come with usePayroll's record). */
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
    const samples = sampleCandidatesOf(today);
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
