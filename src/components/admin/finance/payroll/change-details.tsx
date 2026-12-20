"use client";

// Finance › Payroll › Incr & Promotion › View Details (Figma Super Admin V2 › "Payroll", 6083:129740:
// Increment Details 5891:338281, Increment & Promotion 5905:156734, Decrement Details 5905:155277,
// Decrement & Demotion Details 5905:158191), one dialog for all six types, read-only, ✕ only as drawn.
//
// The Figma's rows in its order, as the freelance kit's Facts (label left, value right):
//   User Name · Date · Type (the full word's badge) · Annual CTC · Promoted / Demoted Designation (a type
//   that moves the designation) · Current Designation · Takes effect (the lead's addition: what it does to
//   the payslips, effectWordsOf) · Description in its box.
// Decisions: the title follows the type, "<type> Details" (the Figma titled the Increment & Promotion one
// "Increment Details"); the date in the list's form, "24-Apr-2026", "Upcoming" under a date to come; a
// Promotion or a Demotion alone (no Figma frame) reads as the others; the new designation is in
// text-success / text-warning ink as the Figma's green / amber value.

import * as React from "react";
import { Facts } from "@/components/freelance/kit";
import { ModalFrame } from "@/components/ideeza";
import { CHANGE_WORD, MOVES_DESIGNATION, isUp, type Change } from "@/lib/admin/payroll";
import { dayWords, effectWordsOf } from "@/lib/admin/payroll-actions";
import type { DayKey } from "@/lib/blog/date-range";
import { CentsText, ChangeBadge, StaffCell } from "./payroll-parts";

export const detailsTitleOf = (c: Change) => `${CHANGE_WORD[c.type]} Details`;

export function ChangeDetails({ c, name, now, today, onClose }: { c: Change; name: string; now: string; today: DayKey; onClose: () => void }) {
  const up = isUp(c.type);
  const rows: [React.ReactNode, React.ReactNode][] = [
    ["User Name", <StaffCell key="u" name={name} sub={now} />],
    [
      "Date",
      <span key="d" className="flex flex-col items-end gap-1">
        <span className="whitespace-nowrap tabular-nums">{dayWords(c.date)}</span>
        {c.date > today && <span className="text-sm font-regular leading-sm text-text-tertiary">Upcoming</span>}
      </span>,
    ],
    ["Type", <ChangeBadge key="t" type={c.type} full />],
    ["Annual CTC", <CentsText key="c" cents={c.ctc} />],
    ...(MOVES_DESIGNATION.has(c.type) && c.to
      ? ([
          [
            up ? "Promoted Designation" : "Demoted Designation",
            <span key="to" className={up ? "text-text-success" : "text-text-warning"}>
              {c.to}
            </span>,
          ],
        ] as [React.ReactNode, React.ReactNode][])
      : []),
    ["Current Designation", c.from],
    [
      "Takes effect",
      <span key="e" className="font-regular">
        {effectWordsOf(c)}
      </span>,
    ],
  ];
  return (
    <ModalFrame open onClose={onClose} title={detailsTitleOf(c)} size="sm" sheet>
      <div className="flex flex-col gap-8">
        <Facts rows={rows} />
        <div className="flex flex-col gap-3 border-t border-solid border-border-subtle pt-8">
          <h3 className="m-0 text-md font-medium leading-md text-text-primary">Description</h3>
          <p className="m-0 whitespace-pre-line break-words rounded-lg bg-bg-subtle p-6 text-md leading-md text-text-secondary">
            {c.description.trim() || <span className="text-text-tertiary">No description was written.</span>}
          </p>
        </div>
      </div>
    </ModalFrame>
  );
}
