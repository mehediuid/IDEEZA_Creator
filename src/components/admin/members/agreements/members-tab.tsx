"use client";

// A requirement's Members tab (Figma frame 24): the stats Signed on v{live} · Awaiting signature · Rejected /
// resubmit · On older versions, then everyone who holds the requirement or is asked for it now: Member ·
// Country · Employee type · Version · Status · Signed on · an action — View copy on a signed copy (the
// version they signed with their own values; "Signed by {name} on {day}"), Send reminder on a pending one
// (then "Reminder sent {day}"), Open in Review Verification on a rejected one. "Export member list" (the
// title row) downloads every row as a CSV.
// Departures: 10 rows a page (the Figma's four rows needed none; this lists everyone); the 7th column's head
// is named "Action" for screen readers; Pending rows come first, then Rejected, then Signed by newest — the
// people who need something first. A name opens their profile.

import * as React from "react";
import Link from "next/link";
import { Button, ModalFrame, StateCard, linkVariants } from "@/components/ideeza";
import { UserMultipleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { DataTable, Pager, StatCards, type Column } from "@/components/freelance/kit";
import { usePostToast } from "@/components/innovations/toast";
import { downloadBlob } from "@/lib/data/export-browser";
import { csvOf } from "@/lib/admin/table-export";
import { dayWords } from "@/lib/admin/payroll-actions";
import { HOLD_WORD, liveVersionOn, withReminder, type HoldState, type Holding } from "@/lib/admin/agreements";
import { cn } from "@/lib/utils";
import { usePagedBy } from "../../nft/nft-parts";
import { useAgreementsStore, type RequirementRow } from "../use-agreements";
import { ContentReader, HoldBadge, STORAGE_FULL, TAP, profileHref, valuesOfPerson, verificationHref, type AgreementsData } from "./agreement-parts";

const PAGE_SIZE = 10;
const ORDER: Record<HoldState, number> = { pending: 0, rejected: 1, signed: 2 };
/** A row's action: a DS ghost Button in the brand ink the Figma's links are drawn in. */
const ACT = "relative z-sticky text-text-brand hover:text-text-brand";

/** The day an instant falls on here (a reminder's time). */
const localDayOf = (at: number) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const sorted = (hs: readonly Holding[]) =>
  [...hs].sort((a, b) => ORDER[a.state] - ORDER[b.state] || (b.signedOn ?? "").localeCompare(a.signedOn ?? "") || a.person.name.localeCompare(b.person.name));

/** "Export member list": every holding of the requirement as a CSV. */
export function exportMembers(row: RequirementRow, data: AgreementsData) {
  const header = ["Member", "Member ID", "Country", "Employee type", "Version", "Status", "Signed on", "Left on"];
  const lines = sorted(row.holdings).map((h) => [
    h.person.name,
    h.person.id,
    h.person.country,
    h.person.employeeType,
    `v${h.version}${h.movedFrom ? ` (moved from v${h.movedFrom})` : ""}`,
    HOLD_WORD[h.state],
    h.signedOn ? dayWords(h.signedOn) : "",
    h.person.left ? dayWords(h.person.left) : "",
  ]);
  const slug = row.r.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  downloadBlob(new Blob([csvOf([header, ...lines])], { type: "text/csv;charset=utf-8" }), `${slug || "requirement"}-members-${data.today}.csv`);
}

export function MembersTab({ row, data }: { row: RequirementRow; data: AgreementsData }) {
  const { r, usage } = row;
  const api = useAgreementsStore();
  const toast = usePostToast();
  const live = liveVersionOn(r, data.today);
  const [copy, setCopy] = React.useState<Holding | null>(null);
  const reminders = data.store?.reminders ?? {};

  const rows = React.useMemo(() => sorted(row.holdings), [row.holdings]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(rows, r.id, PAGE_SIZE);

  const remind = (h: Holding) => {
    const before = api.store;
    if (!before || !data.now) return;
    if (!api.update((s) => withReminder(s, r.id, h.person.id, data.now!))) return toast(STORAGE_FULL);
    toast(`Reminder sent to ${h.person.name}`, () => api.restore(before));
  };

  const columns: Column<Holding>[] = [
    {
      key: "member",
      label: "Member",
      cell: (h) => (
        <Link href={profileHref(h.person.id)} className={cn(linkVariants({ color: "neutral", size: "md" }), "relative z-sticky font-regular")}>
          {h.person.name}
        </Link>
      ),
      className: "min-w-[180px]",
    },
    { key: "country", label: "Country", cell: (h) => <span className="whitespace-nowrap">{h.person.country}</span> },
    { key: "type", label: "Employee type", cell: (h) => <span className="whitespace-nowrap">{h.person.employeeType}</span> },
    {
      key: "version",
      label: "Version",
      cell: (h) => <span className="whitespace-nowrap">{`v${h.version}`}</span>,
    },
    { key: "status", label: "Status", cell: (h) => <HoldBadge state={h.state} /> },
    { key: "on", label: "Signed on", cell: (h) => <span className="whitespace-nowrap">{h.signedOn ? dayWords(h.signedOn) : "—"}</span> },
    {
      key: "action",
      label: "Action",
      cell: (h) => {
        if (h.state === "signed")
          return (
            <Button type="button" hierarchy="ghost" size="sm" className={cn(ACT, TAP)} onClick={() => setCopy(h)}>
              View copy
            </Button>
          );
        if (h.state === "rejected")
          return h.person.kind === "candidate" ? (
            <Link href={verificationHref(h.person.id)} className={cn(linkVariants({ color: "brand", size: "md" }), "relative z-sticky font-regular")}>
              Open in Review Verification
            </Link>
          ) : (
            <span className="text-text-tertiary">—</span>
          );
        const sent = reminders[`${r.id}:${h.person.id}`];
        if (sent) return <span className="whitespace-nowrap text-text-tertiary">{`Reminder sent ${dayWords(localDayOf(sent))}`}</span>;
        if (h.person.left) return <span className="text-text-tertiary">—</span>;
        return (
          <Button type="button" hierarchy="ghost" size="sm" className={cn(ACT, TAP)} onClick={() => remind(h)}>
            Send reminder
          </Button>
        );
      },
    },
  ];

  return (
    <>
      <StatCards
        items={[
          { label: live ? `Signed on v${live.n}` : "Signed on the live version", value: live ? usage.onCurrent.toLocaleString("en-US") : "—" },
          { label: "Awaiting signature", value: usage.awaiting.toLocaleString("en-US") },
          {
            label: "Rejected",
            value: <span className={usage.rejected > 0 ? "text-text-error" : undefined}>{usage.rejected.toLocaleString("en-US")}</span>,
          },
          { label: "On older versions", value: usage.onOlder.toLocaleString("en-US") },
        ]}
      />
      {rows.length === 0 ? (
        <div role="status" className="flex justify-center py-16">
          <StateCard
            tone="empty"
            icon={<Icon icon={UserMultipleIcon} size={32} />}
            title="Nobody holds this requirement yet"
            body={live ? "Members it reaches see it while onboarding." : "It was never published."}
          />
        </div>
      ) : (
        <>
          <DataTable<Holding> caption={`Members who hold ${r.name}`} columns={columns} rows={pageRows} rowKey={(h) => h.person.id} />
          <Pager page={page} pageCount={pageCount} onChange={setPage} />
        </>
      )}
      <SignedCopy holding={copy} row={row} data={data} onClose={() => setCopy(null)} />
    </>
  );
}

function SignedCopy({ holding, row, data, onClose }: { holding: Holding | null; row: RequirementRow; data: AgreementsData; onClose: () => void }) {
  const v = holding ? (row.r.versions.find((x) => x.n === holding.version) ?? null) : null;
  return (
    <ModalFrame
      open={!!holding && !!v}
      onClose={onClose}
      title={holding ? `${holding.person.name} · v${holding.version}` : ""}
      description={holding?.signedOn ? `Signed by ${holding.person.name} on ${dayWords(holding.signedOn)}` : undefined}
      size="lg"
      sheet
      footer={
        <div className="flex w-full justify-end">
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      {holding && v && <ContentReader content={v.content} values={valuesOfPerson(holding.person, holding.signedOn, data)} />}
    </ModalFrame>
  );
}
