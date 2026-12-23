"use client";

// Users › Reports (Figma Super Admin V2 › Reports, 2531:61454), every frame in the panel's own parts —
// laid out as Orders and Projects & Products are: the page header (no main action), search and the
// Figma's three filters, one table (the freelance DataTable with the ⋮ menu on each row), 10 a page;
// while this browser is read, the panel's loading rows (DS Skeleton); no report at all, the DS state card
// (the Figma's empty page); nothing matching, the Job Posts line.
//
// The filters are the Figma's three chips, all from one family — the Blog toolbar's chip and panel:
// Source picks one (Select Manufacturer's FilterMenu, as the Figma's plain list), Status picks any number
// (the same menu with ticks, as the Figma's), Date range is the Blog list's calendar.
//
// A row opens the report's details over the list (?report=<id>, so Back closes it); the source's name
// goes to where the admin reads it (the project or product page, or User Management). A cut-off Report
// type or source shows the whole of it in the DS tooltip on hover and focus (the Figma's two tooltip
// frames). Prototype only: lib/admin/reports.ts.

import * as React from "react";
import { userTotalsOf } from "@/lib/admin/users-data";
import { sampleWords } from "@/lib/admin/words";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Flag01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard, linkVariants } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { DateRangeFilter } from "@/components/blog/list/date-range-filter";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { PostToastProvider } from "@/components/innovations/toast";
import { rangeLabel } from "@/lib/blog/date-range";
import {
  NO_REPORT_FILTERS,
  SOURCES,
  SOURCE_WORD,
  STATUSES,
  STATUS_WORD,
  filterReports,
  isFiltered,
  mainTypeOf,
  momentWords,
  plural,
  reportOf,
  reportsOf,
  typeWords,
  type AdminReport,
  type ReportFilters,
  type ReportSource,
  type ReportStatus,
} from "@/lib/admin/reports";
import { cn } from "@/lib/utils";
import { useToday } from "../dashboard/period";
import { adminHref } from "../nav";
import { ReportDetails, targetHref } from "./report-details";
import { ReportMenu, StatusBadge, useReportActions } from "./report-parts";
import { useAdminReports } from "./use-admin-reports";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const CAPTION = "text-sm leading-sm text-text-secondary";

export const REPORTS_HREF = adminHref("users/reports");

export function ReportsPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Reports />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── Cut-off words, whole in the tooltip ──────────────────────────────────────

/** One line, cut off with … when it doesn't fit; the whole of it in the DS tooltip then. `href` makes
 *  it the link it is; otherwise a click opens the row (the words sit over the row's link). */
function CutText({ text, href, onOpen, className }: { text: string; href?: string | null; onOpen?: () => void; className?: string }) {
  const { setAnchor, show, hide, node } = useHoverTip(text, "start", { wrap: text.length > 60 });
  const ref = React.useRef<HTMLElement | null>(null);
  const bind = (el: HTMLElement | null) => {
    ref.current = el;
    setAnchor(el);
  };
  const maybeShow = () => {
    const el = ref.current;
    if (el && el.scrollWidth > el.clientWidth + 1) show();
  };
  const common = {
    onPointerEnter: maybeShow,
    onPointerLeave: () => hide(),
    onFocus: maybeShow,
    onBlur: () => hide(true),
  };
  return (
    <>
      {href ? (
        <Link ref={bind} href={href} {...common} className={cn(linkVariants({ color: "brand", size: "md" }), "relative block min-w-0 truncate", className)}>
          {text}
        </Link>
      ) : (
        <span ref={bind} {...common} onClick={onOpen} className={cn("relative block min-w-0 cursor-pointer truncate", className)}>
          {text}
        </span>
      )}
      {node}
    </>
  );
}

// ── The table ────────────────────────────────────────────────────────────────

function TypeCell({ c, onOpen }: { c: AdminReport; onOpen: () => void }) {
  const t = mainTypeOf(c);
  return (
    <span className="flex max-w-[220px] flex-col gap-1">
      <CutText text={typeWords(t)} onOpen={onOpen} />
      {t.others > 0 && <span className={CAPTION}>{`+${plural(t.others, "other reason")}`}</span>}
    </span>
  );
}

function SourceCell({ c }: { c: AdminReport }) {
  return (
    <span className="flex min-w-0 max-w-[260px] items-baseline gap-2">
      <span className="shrink-0 text-text-secondary">{`${SOURCE_WORD[c.source]} ›`}</span>
      <CutText text={c.target.name} href={targetHref(c.target)} className={targetHref(c.target) ? undefined : "font-medium"} />
    </span>
  );
}

function DateCell({ at }: { at: number }) {
  const m = momentWords(at);
  return (
    <span className="flex flex-col gap-1">
      <span className="whitespace-nowrap">{m.day}</span>
      <span className={CAPTION}>{m.time}</span>
    </span>
  );
}

function columnsOf(open: (c: AdminReport) => void): readonly Column<AdminReport>[] {
  return [
    { key: "id", label: "Report ID", cell: (c) => <span className="whitespace-nowrap font-medium tabular-nums">{c.id}</span> },
    { key: "type", label: "Report type", cell: (c) => <TypeCell c={c} onOpen={() => open(c)} /> },
    { key: "source", label: "Source", cell: (c) => <SourceCell c={c} /> },
    { key: "count", label: "Reports", numeric: true, cell: (c) => c.reports.length.toLocaleString("en-US") },
    { key: "at", label: "Reporting date", cell: (c) => <DateCell at={c.lastAt} /> },
    { key: "status", label: "Status", cell: (c) => <StatusBadge status={c.status} /> },
  ];
}

// ── ?report=<id> opens a report's details ────────────────────────────────────

/** A row's link pushes ?report= (Back closes it); closing goes back when this page opened it, else
 *  drops it in place (a link that arrived with it). User Management's ?user= does the same. */
function useReportInAddress() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const id = search.get("report");
  const [seenWithout, setSeenWithout] = React.useState(!id);
  if (!id && !seenWithout) setSeenWithout(true);
  const openedHere = !!id && seenWithout;
  const hrefWith = React.useCallback(
    (reportId: string | null) => {
      const sp = new URLSearchParams(search.toString());
      if (reportId) sp.set("report", reportId);
      else sp.delete("report");
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, search],
  );
  return {
    id,
    hrefWith,
    open: (reportId: string) => router.push(hrefWith(reportId), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith(null), { scroll: false })),
  };
}

// ── The page ─────────────────────────────────────────────────────────────────

/** The badge says how many of the platform's reports the samples are. */
const headerOf = (words = "Sample reports") => <PageHeader title="Reports" meta={<Badge tone="neutral">{words}</Badge>} />;

function Reports() {
  const today = useToday();
  const { store, setChange } = useAdminReports();
  const address = useReportInAddress();
  const [filters, setFilters] = React.useState<ReportFilters>(NO_REPORT_FILTERS);

  const rows = React.useMemo(() => (today && store ? reportsOf(store, today) : []), [today, store]);
  const shown = React.useMemo(() => filterReports(rows, filters), [rows, filters]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${filters.q}|${filters.source}|${filters.statuses.join()}|${filters.range ? rangeLabel(filters.range) : ""}`);
  const { act, dialogs, open } = useReportActions({
    rows,
    states: store?.states ?? null,
    setChange,
    onDetails: (c) => address.open(c.id),
  });
  const columns = React.useMemo(() => columnsOf((c) => address.open(c.id)), [address]);

  if (!today || !store) return <Loading />;
  const sample = sampleWords(rows.reduce((n, c) => n + c.reports.length, 0), "reports", userTotalsOf(today).reports);

  const details = address.id ? reportOf(rows, address.id) : null;

  if (rows.length === 0) {
    return (
      <>
        {headerOf(sample)}
        <div className="flex justify-center py-32">
          <StateCard tone="empty" icon={<Icon icon={Flag01Icon} size={32} />} title="No reports yet" body="Reports show here once someone reports a project, product, blog, comment, message or profile." />
        </div>
      </>
    );
  }

  return (
    <>
      {headerOf(sample)}
      <div className="flex flex-col gap-8">
        <Toolbar filters={filters} onFilters={setFilters} />
        {shown.length > 0 ? (
          <>
            <DataTable<AdminReport>
              caption="Reports"
              columns={columns}
              rows={pageRows}
              rowKey={(c) => c.id}
              hrefOf={(c) => address.hrefWith(c.id)}
              linkScroll={false}
              rowLabel={(c) => `${c.id}, ${SOURCE_WORD[c.source]} ${c.target.name}, ${plural(c.reports.length, "report")}, ${STATUS_WORD[c.status]}, open the details`}
              menuOf={(c) => <ReportMenu c={c} onAction={(a) => act(c, a)} />}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        ) : (
          <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
            <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
            {isFiltered(filters) && (
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_REPORT_FILTERS)}>
                Show all reports
              </Button>
            )}
          </div>
        )}
      </div>
      {details && <ReportDetails c={details} covered={open} onAction={(a) => act(details, a)} onClose={address.close} />}
      {dialogs}
    </>
  );
}

function noMatchWords(f: ReportFilters): string {
  const q = f.q.trim();
  const parts = [
    f.source !== "all" ? `on a ${SOURCE_WORD[f.source].toLowerCase()}` : null,
    f.statuses.length ? `with the status ${f.statuses.map((s) => STATUS_WORD[s]).join(" or ")}` : null,
    f.range ? `reported ${rangeLabel(f.range)}` : null,
  ].filter(Boolean);
  if (q) return `No reports match “${q}”${parts.length ? ` ${parts.join(", ")}` : ""}.`;
  return `No reports ${parts.join(", ")}.`;
}

// ── Search and the Figma's three filters ─────────────────────────────────────

const SOURCE_OF = new Map(SOURCES.map((s) => [SOURCE_WORD[s], s] as const));
const STATUS_OF = new Map(STATUSES.map((s) => [STATUS_WORD[s], s] as const));

function Toolbar({ filters, onFilters }: { filters: ReportFilters; onFilters: (f: ReportFilters) => void }) {
  const set = <K extends keyof ReportFilters>(k: K, v: ReportFilters[K]) => onFilters({ ...filters, [k]: v });
  return (
    // Search on the left, the three chips on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search by report type or source"
        aria-label="Search by report ID, report type, source or person"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <FilterMenu
          name="Source"
          mode="one"
          anyLabel="All"
          options={SOURCES.map((s) => SOURCE_WORD[s])}
          value={filters.source === "all" ? null : SOURCE_WORD[filters.source]}
          onChange={(v) => set("source", (v ? SOURCE_OF.get(v) : undefined) ?? ("all" as ReportSource | "all"))}
        />
        <FilterMenu
          name="Status"
          mode="many"
          options={STATUSES.map((s) => STATUS_WORD[s])}
          value={filters.statuses.map((s) => STATUS_WORD[s])}
          onChange={(v) => set("statuses", v.map((w) => STATUS_OF.get(w)).filter((s): s is ReportStatus => !!s))}
        />
        <DateRangeFilter value={filters.range} onChange={(r) => set("range", r)} />
      </div>
    </div>
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

function Loading() {
  return (
    <>
      {headerOf()}
      <div aria-busy="true" aria-label="Loading reports" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[400px] rounded-lg" />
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
