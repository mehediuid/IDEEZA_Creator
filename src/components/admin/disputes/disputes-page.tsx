"use client";

// Service Provider › Dispute List (Figma Super Admin V2 › Dispute List, 1821:488438), every frame in
// the panel's own parts — laid out as Reports is: the page header, search and the Figma's four filters
// (Date Range, User type, Status, Reason Type: the blog list's date range and Reports' FilterMenu
// chips), one table (the freelance DataTable with the ⋮ menu on each row), 10 a page; while this browser
// is read, the Figma's loading rows (DS Skeleton); no case at all, the DS state card (the Figma's empty
// box); nothing matching, the Job Posts line.
//
// The columns are the Figma's, each saying what it holds: the case number, the order or contract with
// its title, who opened it (a name with User / Freelancer / Manufacturer under it, where the Figma had
// the bare user type), the reason type, the files sent with the claim, the day and time it opened (whole,
// so no hover is needed to read it), and the status with the line that matters. A row opens the case's
// page; ⋮ is the Figma's View Details · Change Status. Prototype only: lib/admin/disputes.ts.

import * as React from "react";
import { JusticeScale01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { DateRangeFilter } from "@/components/blog/list/date-range-filter";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider } from "@/components/innovations/toast";
import { rangeLabel } from "@/lib/blog/date-range";
import {
  NO_DISPUTE_FILTERS,
  REASON_TYPES,
  REASON_TYPE_WORD,
  SIDES,
  SIDE_WORD,
  STATUSES,
  STATUS_WORD,
  claimOf,
  disputesOf,
  filesWords,
  filterDisputes,
  isFiltered,
  personOf,
  type AdminDispute,
  type DisputeFilters,
  type DisputeStatus,
  type ReasonType,
  type Side,
} from "@/lib/admin/disputes";
import { momentWords } from "@/lib/admin/reports";
import { useToday } from "../dashboard/period";
import { DisputeMenu, PartyCell, StatusCell, disputeHref, useDisputeActions } from "./dispute-parts";
import { useAdminDisputes } from "./use-admin-disputes";

const CAPTION = "text-sm leading-sm text-text-secondary";

export const DISPUTE_LIST_TITLE = "Dispute List";

export function DisputesPage() {
  return (
    <PostToastProvider>
      <Page>
        <Disputes />
      </Page>
    </PostToastProvider>
  );
}

// ── The table ────────────────────────────────────────────────────────────────

function DateCell({ at }: { at: number }) {
  const m = momentWords(at);
  return (
    <span className="flex flex-col gap-1">
      <span className="whitespace-nowrap">{m.day}</span>
      <span className={CAPTION}>{m.time}</span>
    </span>
  );
}

const COLUMNS: readonly Column<AdminDispute>[] = [
  { key: "id", label: "Dispute ID", cell: (c) => <span className="whitespace-nowrap font-medium">{c.id}</span> },
  {
    key: "contract",
    label: "Contract ID",
    cell: (c) => (
      <span className="flex min-w-[120px] max-w-[200px] flex-col gap-1">
        <span className="whitespace-nowrap">{c.contract.id}</span>
        <span className={`${CAPTION} [overflow-wrap:anywhere]`}>{c.contract.title}</span>
      </span>
    ),
  },
  { key: "opened", label: "Opened by", cell: (c) => <PartyCell c={c} /> },
  { key: "reason", label: "Reason type", cell: (c) => <span className="inline-block min-w-[100px]">{REASON_TYPE_WORD[c.reasonType]}</span> },
  { key: "files", label: "Attachment", cell: (c) => <span className="whitespace-nowrap">{filesWords(claimOf(c).files.length)}</span> },
  { key: "date", label: "Date & time", cell: (c) => <DateCell at={c.openedAt} /> },
  { key: "status", label: "Status", cell: (c) => <StatusCell c={c} /> },
];

// ── The page ─────────────────────────────────────────────────────────────────

const HEADER = <PageHeader title={DISPUTE_LIST_TITLE} meta={<Badge tone="neutral">Sample disputes</Badge>} />;

function Disputes() {
  const today = useToday();
  const api = useAdminDisputes();
  const { store } = api;
  const [filters, setFilters] = React.useState<DisputeFilters>(NO_DISPUTE_FILTERS);
  const { changeStatus, dialogs } = useDisputeActions({ api });

  const rows = React.useMemo(() => (today && store ? disputesOf(store, today) : []), [today, store]);
  const shown = React.useMemo(() => filterDisputes(rows, filters), [rows, filters]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${filters.q}|${filters.side}|${filters.status}|${filters.reasonType}|${filters.range?.from}|${filters.range?.to}`);

  if (!today || !store) return <Loading />;

  if (rows.length === 0) {
    return (
      <>
        {HEADER}
        <div className="flex justify-center py-32">
          <StateCard tone="empty" icon={<Icon icon={JusticeScale01Icon} size={32} />} title="No disputes yet" body="When a creator or a service provider opens a dispute, it shows here." />
        </div>
      </>
    );
  }

  return (
    <>
      {HEADER}
      <div className="flex flex-col gap-8">
        <Toolbar filters={filters} onFilters={setFilters} />
        {shown.length > 0 ? (
          <>
            <DataTable<AdminDispute>
              caption="Disputes"
              columns={COLUMNS}
              rows={pageRows}
              rowKey={(c) => c.id}
              hrefOf={(c) => disputeHref(c.id)}
              rowLabel={(c) => `${c.id}, ${REASON_TYPE_WORD[c.reasonType]}, opened by ${personOf(c, c.openedBy).name}, ${STATUS_WORD[c.status]}, open the case`}
              menuOf={(c) => <DisputeMenu c={c} onStatus={() => changeStatus(c)} />}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        ) : (
          <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
            <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
            {isFiltered(filters) && (
              <Button type="button" hierarchy="secondary" size="md" className="max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]" onClick={() => setFilters(NO_DISPUTE_FILTERS)}>
                Show all disputes
              </Button>
            )}
          </div>
        )}
      </div>
      {dialogs}
    </>
  );
}

function noMatchWords(f: DisputeFilters): string {
  const q = f.q.trim();
  const parts = [
    f.side !== "all" ? `opened by a ${SIDE_WORD[f.side].toLowerCase()}` : null,
    f.status !== "all" ? `with the status ${STATUS_WORD[f.status]}` : null,
    f.reasonType !== "all" ? `about ${REASON_TYPE_WORD[f.reasonType].toLowerCase()}` : null,
    f.range ? `opened ${rangeLabel(f.range)}` : null,
  ].filter(Boolean);
  if (q) return `No disputes match “${q}”${parts.length ? ` ${parts.join(", ")}` : ""}.`;
  return `No disputes ${parts.join(", ")}.`;
}

// ── Search and the Figma's four filters ──────────────────────────────────────

const SIDE_OF = new Map(SIDES.map((s) => [SIDE_WORD[s], s] as const));
const STATUS_OF = new Map(STATUSES.map((s) => [STATUS_WORD[s], s] as const));
const REASON_OF = new Map(REASON_TYPES.map((r) => [REASON_TYPE_WORD[r], r] as const));

function Toolbar({ filters, onFilters }: { filters: DisputeFilters; onFilters: (f: DisputeFilters) => void }) {
  const set = <K extends keyof DisputeFilters>(k: K, v: DisputeFilters[K]) => onFilters({ ...filters, [k]: v });
  return (
    // Search on the left, the four chips on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search by dispute ID"
        aria-label="Search by dispute ID, order or contract, or a name"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <DateRangeFilter value={filters.range} onChange={(r) => set("range", r)} />
        <FilterMenu
          name="User type"
          mode="one"
          anyLabel="All"
          options={SIDES.map((s) => SIDE_WORD[s])}
          value={filters.side === "all" ? null : SIDE_WORD[filters.side]}
          onChange={(v) => set("side", (v ? SIDE_OF.get(v) : undefined) ?? ("all" as Side | "all"))}
        />
        <FilterMenu
          name="Status"
          mode="one"
          anyLabel="All"
          options={STATUSES.map((s) => STATUS_WORD[s])}
          value={filters.status === "all" ? null : STATUS_WORD[filters.status]}
          onChange={(v) => set("status", (v ? STATUS_OF.get(v) : undefined) ?? ("all" as DisputeStatus | "all"))}
        />
        <FilterMenu
          name="Reason type"
          mode="one"
          anyLabel="All"
          options={REASON_TYPES.map((r) => REASON_TYPE_WORD[r])}
          value={filters.reasonType === "all" ? null : REASON_TYPE_WORD[filters.reasonType]}
          onChange={(v) => set("reasonType", (v ? REASON_OF.get(v) : undefined) ?? ("all" as ReasonType | "all"))}
        />
      </div>
    </div>
  );
}

// ── Loading (the Figma's loading rows) ───────────────────────────────────────

function Loading() {
  return (
    <>
      {HEADER}
      <div aria-busy="true" aria-label="Loading disputes" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[480px] rounded-lg" />
        </div>
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}
