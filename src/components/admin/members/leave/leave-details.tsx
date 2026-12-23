"use client";

// Leave Request Details (Figma "Team Manage| Leave Request> View details" 1538:548956), in the panel's own
// parts: a DS ModalFrame (a bottom sheet on a phone) holding the Figma's bordered card.
// - The person (DS Avatar with initials, name, designation), then the Figma's rows in its order: Role Type,
//   Leave Type, Available Leave, Expense leave, Leave Date, Total Leave Day, and the team manager's step
//   named by the manager's role ("Super Technician : Approved", with the manager's name). Added, as a state
//   the popup needs: Status (the Super Admin's own decision; the Figma showed Reject and Approve on a
//   request it had no status for).
// - "Leave Reason" and its words; "Attachment :" with its count and the files as neutral sample cards
//   ("Sample document": a prototype keeps no real papers).
// - The foot: Reject · Approve (the one brand fill), on the right; one that can't be taken now is greyed
//   with why under the buttons. Reject asks first, as from the list.

import * as React from "react";
import { File01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Badge, Button, ModalFrame } from "@/components/ideeza";
import { Facts } from "@/components/freelance/kit";
import { ROLE_TYPE_WORD, type StaffMember } from "@/lib/admin/staff";
import { LEAVE_STATUS_WORD, leaveDatesWords, type LeaveRequest } from "@/lib/admin/staff-leave";
import { LEAVE_KIND_WORD } from "@/lib/admin/work-day";
import { dayWords } from "@/lib/admin/payroll-actions";
import { daysWords, type LeaveRow } from "@/lib/admin/members-leave-settings";
import { cn } from "@/lib/utils";
import { initialsOf } from "../../finance/payroll/payroll-parts";
import { TAP } from "../../nft/nft-parts";
import { LeaveStatusBadge } from "./leave-parts";

const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

/** A file's sample name, by the kind of leave. */
const fileName = (r: LeaveRequest, i: number) =>
  r.kind === "sick" ? (i === 0 ? "Medical certificate" : `Doctor's note ${i + 1}`) : `Supporting paper ${i + 1}`;

export function LeaveDetails({
  row,
  balance,
  manager,
  covered,
  holdOf,
  onApprove,
  onReject,
  onClose,
}: {
  row: LeaveRow;
  balance: { used: number; left: number | null };
  manager: StaffMember | null;
  covered: boolean;
  holdOf: (row: LeaveRow, action: "approve" | "reject") => string | null;
  onApprove: () => void;
  onReject: () => void;
  onClose: () => void;
}) {
  const { r, member, status } = row;
  const id = React.useId();
  const approveHeld = holdOf(row, "approve");
  const rejectHeld = holdOf(row, "reject");
  const name = member?.name ?? r.member;
  const reasons = [rejectHeld, approveHeld].filter((x, i, all): x is string => !!x && all.indexOf(x) === i);

  const rows: [React.ReactNode, React.ReactNode][] = [
    ["Role Type", member ? ROLE_TYPE_WORD[member.roleType] : "—"],
    ["Leave Type", LEAVE_KIND_WORD[r.kind]],
    ["Available Leave", balance.left === null ? "No yearly allowance" : daysWords(balance.left)],
    ["Expense leave", daysWords(balance.used)],
    ["Leave Date", leaveDatesWords(r, dayWords)],
    ["Total Leave Day", daysWords(r.days)],
  ];
  if (manager && r.manager)
    rows.push([
      ROLE_TYPE_WORD[manager.roleType],
      <span key="m" className="flex flex-col items-end">
        <span>{LEAVE_STATUS_WORD[r.managerStatus]}</span>
        <span className="text-sm font-regular leading-sm text-text-secondary">{manager.name}</span>
      </span>,
    ]);
  rows.push(["Status", <LeaveStatusBadge key="s" status={status} />]);

  return (
    <ModalFrame
      open
      onClose={onClose}
      covered={covered}
      title="Leave Request Details"
      size="sm"
      sheet
      footer={
        <div className="flex w-full flex-col items-end gap-3">
          <div className="flex flex-wrap items-center justify-end gap-6">
            <Button
              type="button"
              hierarchy="secondary"
              size="md"
              className={cn(TAP, HELD)}
              aria-disabled={!!rejectHeld || undefined}
              aria-describedby={rejectHeld ? `${id}-held` : undefined}
              onClick={() => !rejectHeld && onReject()}
            >
              Reject
            </Button>
            <Button
              type="button"
              hierarchy="primary"
              size="md"
              className={cn(TAP, HELD)}
              aria-disabled={!!approveHeld || undefined}
              aria-describedby={approveHeld ? `${id}-held` : undefined}
              onClick={() => !approveHeld && onApprove()}
            >
              Approve
            </Button>
          </div>
          {reasons.length > 0 && (
            <span id={`${id}-held`} className="text-right text-sm leading-sm text-text-secondary">
              {reasons.join(" ")}
            </span>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-8 rounded-2xl border border-solid border-border-subtle px-8 py-8">
        <AvatarLabelGroup name={name} supporting={member?.designation} initials={initialsOf(name)} size="md" className="max-w-full" />
        <Facts rows={rows} />
        <section aria-labelledby={`${id}-reason`} className="flex flex-col gap-3">
          <h3 id={`${id}-reason`} className="m-0 text-md font-semibold leading-md text-text-primary">
            Leave Reason
          </h3>
          <p className="m-0 text-md leading-md text-text-secondary">{r.reason}</p>
          <p className="m-0 text-sm leading-sm text-text-tertiary">Asked on {dayWords(r.requestedOn)}</p>
        </section>
        <section aria-labelledby={`${id}-files`} className="flex flex-col gap-4">
          <h3 id={`${id}-files`} className="m-0 flex items-center gap-3 text-md font-semibold leading-md text-text-primary">
            Attachment :<Badge tone="brand-solid">{String(r.attachments)}</Badge>
          </h3>
          {r.attachments === 0 ? (
            <p className="m-0 text-md leading-md text-text-secondary">No files attached.</p>
          ) : (
            <ul className="m-0 grid list-none grid-cols-2 gap-4 p-0 md:grid-cols-3">
              {Array.from({ length: r.attachments }, (_, i) => (
                <li
                  key={i}
                  className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-lg border border-solid border-border-subtle bg-bg-subtle px-4 text-center"
                >
                  <Icon icon={File01Icon} size={24} className="text-text-tertiary" aria-hidden />
                  <span className="text-sm font-medium leading-sm text-text-primary">{fileName(r, i)}</span>
                  <span className="text-xs leading-xs text-text-tertiary">Sample document</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </ModalFrame>
  );
}
