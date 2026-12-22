"use client";

// Agreement Management's record (ideeza:admin:agreements, Prototype only: requirements made, edited, archived
// or deleted here and reminders sent) and the people a requirement reaches: Payroll's staff (with the
// country and employee type an admin set on Members) and Members' new members (their papers' states from
// Review Verification), so In Use, Awaiting signature and the Members tab are worked out from the records
// the Members pages show.

import * as React from "react";
import { dayKey, type DayKey } from "@/lib/blog/date-range";
import {
  AGREEMENTS_KEY,
  SAMPLE_REQUIREMENTS,
  agreementsStoreOf,
  holdingsOf,
  requirementsIn,
  staffPersonOf,
  usageOf,
  type AgreementsStore,
  type Holding,
  type Person,
  type Requirement,
  type Usage,
} from "@/lib/admin/agreements";
import { EMPTY_MEMBERS, nameOf } from "@/lib/admin/staff-members";
import { slot, useCandidates, useMembersStore, useRecord, useStaff } from "./use-members";

const AGREEMENTS = slot<AgreementsStore>(AGREEMENTS_KEY, agreementsStoreOf);
export const useAgreementsStore = () => useRecord(AGREEMENTS);

/** Everyone a requirement can reach, as of today (null until the browser is read). */
export function useAgreementPeople(today: DayKey | null, now: number | null): Person[] | null {
  const staff = useStaff(today);
  const cands = useCandidates(today, now);
  const members = useMembersStore();
  return React.useMemo(() => {
    if (!staff || !cands) return null;
    const s = members.store ?? EMPTY_MEMBERS;
    const out: Person[] = staff.members.map((m) => staffPersonOf(m, s.edits[m.id]));
    for (const c of cands.list) {
      const v = cands.viewOf(c);
      const sent = c.invitedAt + (c.sentAfter ?? 3) * 60_000;
      out.push({
        id: c.id,
        name: nameOf(c),
        kind: "candidate",
        country: c.country,
        employeeType: c.employeeType,
        since: dayKey(c.invitedAt),
        trial: !!c.papers.trial,
        ticks: { ip: c.papers.ip, dpa: c.papers.dataProcessing, sla: c.papers.serviceLevel },
        steps: v.papers,
        sentOn: now !== null && now >= sent ? dayKey(sent) : null,
      });
    }
    return out;
  }, [staff, cands, members.store, now]);
}

export type RequirementRow = { r: Requirement; holdings: Holding[]; usage: Usage };

/** Every requirement (samples with this browser's changes) with who holds it, worked out once. */
export function useRequirements(today: DayKey | null, now: number | null): { rows: RequirementRow[]; list: Requirement[]; store: AgreementsStore | null } | null {
  const rec = useAgreementsStore();
  const people = useAgreementPeople(today, now);
  return React.useMemo(() => {
    if (!today || !people || !rec.store) return null;
    const list = requirementsIn(rec.store, SAMPLE_REQUIREMENTS);
    const rows = list.map((r) => {
      const holdings = holdingsOf(r, people, list, today);
      return { r, holdings, usage: usageOf(r, holdings, today) };
    });
    return { rows, list, store: rec.store };
  }, [today, people, rec.store]);
}
