"use client";

// Payroll Details (Figma Super Admin V2 › "Payroll | Genareted Paylist | Payroll Details | Summary" (misspelt in the Figma),
// 5913:259515 / 5870:102113, and "… | Leave & Holidays", 5905:159925), opened from a row's View Details
// or by clicking the row. Every Figma part, in the panel's own parts:
// - the Month and Net Salary boxes side by side, then the two tabs Summary · Leaves/Holidays (DS PillTabs,
//   "Summary" spelled right);
// - Summary: Total Days, Working Days, Present Days, Total Office Time, Total Worked Time, Half Days,
//   Late Days, Basic Salary; Leaves/Holidays: Paid Leaves, Unpaid Leaves, Holiday Count (the kit's Facts).
// Decisions (the lead's 5): the dialog names the person and the payslip (the Figma's never did): their
// name, designation and department, the payslip ID and its status, and once paid the day and the bank
// account it was paid from. Summary goes on after Basic Salary with Earnings and Deductions, so Net Salary
// reads as Total earnings − Total deductions. A hairline between rows, as the Figma. The two tabs share one height, so the dialog doesn't jump when the tab
// changes (the Figma's grew from 388 to 628). Hours are the month's (176 hours), not a day's.

import * as React from "react";
import { ModalFrame, PillTabs } from "@/components/ideeza";
import { Facts } from "@/components/freelance/kit";
import { centsWords } from "@/lib/admin/journal";
import { monthWords } from "@/lib/admin/payroll";
import { dayWords, type ShownSlip } from "@/lib/admin/payroll-actions";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { SlipStatusBadge, StaffCell } from "./payroll-parts";

type Tab = "summary" | "leaves";
/** The Figma's rows: a hairline between each. */
const ROWS = "gap-0 divide-y divide-solid divide-border-subtle [&>div]:py-4 [&>div:first-child]:pt-0";
const TABS = [
  { value: "summary", label: "Summary" },
  { value: "leaves", label: "Leaves/Holidays" },
] as const;

const hours = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "hour" : "hours"}`;

/** What the payslip earns in all (its earnings and additional earnings), before the deductions. */
export const earnedOf = (x: Pick<ShownSlip, "earnings" | "additional">) =>
  x.earnings.reduce((a, l) => a + l.cents, 0) + x.additional.reduce((a, l) => a + l.cents, 0);

/** "Paid on 31-Dec-2026 from Cash in Bank" / "Generated, not paid yet". */
export function paidWordsOf(x: ShownSlip): string {
  if (x.status !== "paid" || !x.paidOn) return "Generated, not paid yet";
  return `Paid on ${dayWords(x.paidOn as DayKey)} from ${x.account ?? "the bank"}${x.byBooks ? " by the books" : ""}`;
}

export function PayslipDetails({ x, onClose, covered = false }: { x: ShownSlip; onClose: () => void; covered?: boolean }) {
  const [tab, setTab] = React.useState<Tab>("summary");
  const id = React.useId();
  const basic = x.earnings.find((l) => l.kind === "basic")?.cents ?? 0;
  const d = x.days;
  const summary: [React.ReactNode, React.ReactNode][] = [
    ["Total Days", d.total],
    ["Working Days", d.working],
    ["Present Days", d.present],
    ["Total Office Time", hours(d.officeHours)],
    ["Total Worked Time", hours(d.workedHours)],
    ["Half Days", d.half],
    ["Late Days", d.late],
    ["Basic Salary", centsWords(basic)],
    ["Total earnings", centsWords(earnedOf(x))],
    ["Total deductions", x.deducted ? `\u2212${centsWords(x.deducted)}` : centsWords(0)],
  ];
  const leaves: [React.ReactNode, React.ReactNode][] = [
    ["Paid Leaves", d.paidLeave],
    ["Unpaid Leaves", d.unpaidLeave],
    ["Holiday Count", d.holidays],
  ];
  const panelId = `${id}-panel`;
  const tabId = (v: Tab) => `${id}-tab-${v}`;

  return (
    <ModalFrame open onClose={onClose} title="Payroll Details" size="sm" sheet covered={covered}>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-6">
            <StaffCell name={x.name} sub={`${x.designation} · ${x.department}`} />
            <SlipStatusBadge status={x.status} />
          </div>
          <p className="m-0 text-sm leading-sm text-text-secondary">
            <span className="tabular-nums">{`Payslip ${x.id}`}</span>
            {` · ${paidWordsOf(x)}`}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <Box label="Month" value={monthWords(x.month)} />
          <Box label="Net Salary" value={centsWords(x.net)} />
        </div>

        <div className="flex flex-col gap-6">
          <PillTabs<Tab>
            label="Payroll details"
            items={TABS}
            value={tab}
            onChange={setTab}
            panelId={panelId}
            idOf={tabId}
            className="border-b border-solid border-border-subtle pb-6"
          />
          {/* Both tabs drawn in one cell: the taller one sets the height, so switching never moves the dialog. */}
          <div id={panelId} role="tabpanel" aria-labelledby={tabId(tab)} className="grid">
            <div className={cn("[grid-area:1/1]", tab !== "summary" && "invisible")} aria-hidden={tab !== "summary" || undefined}>
              <Facts rows={summary} className={ROWS} />
            </div>
            <div className={cn("[grid-area:1/1]", tab !== "leaves" && "invisible")} aria-hidden={tab !== "leaves" || undefined}>
              <Facts rows={leaves} className={ROWS} />
            </div>
          </div>
          {x.partMonth && (
            <p className="m-0 text-sm leading-sm text-text-tertiary">Worked part of the month: they joined or left in it, so the pay is for the days worked.</p>
          )}
        </div>
      </div>
    </ModalFrame>
  );
}

/** The Figma's two boxes: a small label over the figure. */
export function Box({ label, value, live = false }: { label: string; value: string; live?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-lg bg-bg-subtle px-6 py-4">
      <span className="text-md leading-md text-text-secondary">{label}</span>
      <span aria-live={live ? "polite" : undefined} className="truncate text-lg font-semibold leading-lg tabular-nums text-text-brand">
        {value}
      </span>
    </div>
  );
}
