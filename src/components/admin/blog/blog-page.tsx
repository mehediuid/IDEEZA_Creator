"use client";

// Blog (Figma Super Admin V2 › Blog, frames 1–19), in the panel's own parts. The page header "Blog"
// (with the panel's "Sample blogs" badge); the toolbar as drawn: "Search by blog title or user name" on
// the left, then the Figma's four filters — Reuse Access (All · Allow for use · Not Allow · Posted on
// Medium) and Status (All · Approved · Pending · Rejected · Draft · Removed · Re-submitted; Approved
// holds the Featured blog too) as the panel's FilterMenu; Written by with "Search name…", By Me and
// everyone who wrote one; Date Range, the panel's DateRangeFilter — and Create a New Blog, the page's
// one brand fill, at the row's end. One table, 14 a page: Blog Title (one line, the whole title in a
// tooltip when cut, then the green check "Authorized for Use" or the Medium mark) · Writer Name (and
// what they are) · Approved by · Category · Date & Time · Status · ⋮. A row opens the blog; its ⋮
// follows its status (blog-parts.tsx), greyed rows say why.
//
// States the Figma has no frame for, in the panel's parts: nothing at all = the DS state card with
// Create New Blog (frame 1); nothing matching = the panel's no-match line with Clear filters; while
// this browser is read, the panel's loading rows. Every change says itself in a toast with Undo;
// Delete asks first. Prototype only: lib/admin/blog.ts.

import * as React from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { ArrowDown01Icon, News01Icon, PlusSignIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Badge, Button, Divider, Page, PageHeader, SearchInput, Skeleton, StateCard, buttonVariants } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { DateRangeFilter } from "@/components/blog/list/date-range-filter";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { PANEL, TRIGGER, TRIGGER_IDLE, TRIGGER_ON, useAnchoredPanel } from "@/components/blog/list/popover";
import { PostToastProvider } from "@/components/innovations/toast";
import { rangeLabel } from "@/lib/blog/date-range";
import {
  NO_BLOG_FILTERS,
  REUSE_FILTER,
  REUSE_WORD,
  ROWS_PER_PAGE,
  STATUS_WORD,
  SUPER_ADMIN,
  categoryWord,
  clockWords,
  dayOf,
  filterBlogs,
  writersOf,
  type AdminBlog,
  type BlogFilters,
  type BlogPerson,
  type BlogStatus,
} from "@/lib/admin/blog";
import { cn } from "@/lib/utils";
import { useArrivalToast } from "../news/news-parts";
import { ActionMenu, BLOG_TITLE, NEW_BLOG_HREF, StatusBadge, TAP, TitleMarks, blogHref, useBlogActions } from "./blog-parts";
import { useAdminBlog, useNow } from "./use-admin-blog";

export function BlogPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Blogs />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function CreateButton({ label, hierarchy }: { label: string; hierarchy: "primary" | "secondary" }) {
  return (
    <Link href={NEW_BLOG_HREF} className={cn(buttonVariants({ hierarchy, size: "md" }), "no-underline", TAP)}>
      <Icon icon={PlusSignIcon} size={16} />
      {label}
    </Link>
  );
}

const META = <Badge tone="neutral">Sample blogs</Badge>;
const ARRIVAL = { deleted: "Blog deleted." };

function Blogs() {
  const api = useAdminBlog();
  const now = useNow();
  const { run, node } = useBlogActions(api);
  const { undelete } = api;
  useArrivalToast(
    ARRIVAL,
    React.useCallback((done: string, id: string | null) => (done === "deleted" && id ? () => undelete(id) : undefined), [undelete]),
  );
  const [filters, setFilters] = React.useState<BlogFilters>(NO_BLOG_FILTERS);
  const rows = api.rows;
  const shown = React.useMemo(() => (rows ? filterBlogs(rows, filters) : []), [rows, filters]);
  const key = `${filters.q}|${filters.reuse}|${filters.writer}|${filters.statuses.join(",")}|${filters.range ? rangeLabel(filters.range) : ""}`;
  const [page, setPage] = React.useState(1);
  const [seenKey, setSeenKey] = React.useState(key);
  if (seenKey !== key) {
    setSeenKey(key);
    setPage(1);
  }
  const pageCount = Math.max(1, Math.ceil(shown.length / ROWS_PER_PAGE));
  const p = Math.min(page, pageCount);
  const pageRows = shown.slice((p - 1) * ROWS_PER_PAGE, p * ROWS_PER_PAGE);

  if (!rows || now === null) return <Loading />;

  const columns: readonly Column<AdminBlog>[] = [
    { key: "title", label: "Blog Title", cell: (b) => <TitleCell b={b} /> },
    {
      key: "writer",
      label: "Writer Name",
      cell: (b) => (
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-text-primary">{b.writer.name}</span>
          {b.writer.kind !== b.writer.name && <span className="text-sm leading-sm text-text-secondary">{b.writer.kind}</span>}
        </span>
      ),
    },
    { key: "approved", label: "Approved by", cell: (b) => <span>{b.approvedBy ?? "-"}</span> },
    { key: "category", label: "Category", cell: (b) => <span>{categoryWord(b.categoryId) ?? "-"}</span> },
    {
      key: "at",
      label: "Date & Time",
      cell: (b) => (
        <span className="flex flex-col whitespace-nowrap">
          <span>{dayOf(b.at)}</span>
          <span className="text-sm leading-sm text-text-secondary">{clockWords(b.at)}</span>
        </span>
      ),
    },
    { key: "status", label: "Status", cell: (b) => <StatusBadge status={b.status} /> },
  ];

  return (
    <>
      <PageHeader title={BLOG_TITLE} meta={META} />
      {rows.length === 0 ? (
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={News01Icon} size={32} />}
            title="No blogs found"
            body="Please create a new blog."
            action={<CreateButton label="Create New Blog" hierarchy="secondary" />}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <Toolbar rows={rows} filters={filters} onFilters={setFilters} />
          {shown.length > 0 ? (
            <>
              <DataTable<AdminBlog>
                caption="Blogs sent to IDEEZA and written by the team"
                columns={columns}
                rows={pageRows}
                rowKey={(b) => b.id}
                menuOf={(b) => <ActionMenu b={b} api={api} now={now} onAction={(a) => run(b, a)} />}
              />
              <div className="flex justify-end">
                <Pager page={p} pageCount={pageCount} onChange={setPage} />
              </div>
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">No blogs match these filters.</p>
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_BLOG_FILTERS)}>
                Clear filters
              </Button>
            </div>
          )}
        </div>
      )}
      {node}
    </>
  );
}

/** The row's link: the title on one line, its whole words in a tooltip when cut, the marks after it,
 *  above the row's link layer. */
function TitleCell({ b }: { b: AdminBlog }) {
  const { setAnchor, anchor, show, hide, node } = useHoverTip(b.title, "start");
  const cut = () => !!anchor && (anchor.scrollWidth > anchor.clientWidth + 1 || anchor.scrollHeight > anchor.clientHeight + 1);
  return (
    <span className="flex min-w-0 max-w-[320px] items-center gap-3">
      <Link
        ref={setAnchor}
        href={blogHref(b.id)}
        aria-label={`${b.title}, by ${b.writer.name}, ${STATUS_WORD[b.status]}, open it`}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible") && cut()) show();
        }}
        onBlur={() => hide(true)}
        onPointerEnter={() => {
          if (cut()) show();
        }}
        onPointerLeave={() => hide()}
        className="min-w-0 truncate text-text-primary no-underline outline-none after:absolute after:inset-0 after:content-[''] hover:text-text-primary focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-border-focus"
      >
        {b.title}
      </Link>
      <TitleMarks b={b} />
      {node}
    </span>
  );
}

// ── The toolbar ──────────────────────────────────────────────────────────────

const REUSE_OF = new Map(REUSE_FILTER.map((v) => [REUSE_WORD[v], v] as const));
/** The Figma's Status list, in its order. Featured is an Approved blog, so Approved holds it too. */
const STATUS_PICKS: readonly { word: string; statuses: BlogStatus[] }[] = [
  { word: STATUS_WORD.approved, statuses: ["approved", "featured"] },
  { word: STATUS_WORD.pending, statuses: ["pending"] },
  { word: STATUS_WORD.rejected, statuses: ["rejected"] },
  { word: STATUS_WORD.draft, statuses: ["draft"] },
  { word: STATUS_WORD.removed, statuses: ["removed"] },
  { word: STATUS_WORD.resubmitted, statuses: ["resubmitted"] },
];

function Toolbar({ rows, filters, onFilters }: { rows: readonly AdminBlog[]; filters: BlogFilters; onFilters: (f: BlogFilters) => void }) {
  const set = <K extends keyof BlogFilters>(k: K, v: BlogFilters[K]) => onFilters({ ...filters, [k]: v });
  const statusWord = STATUS_PICKS.find((p) => p.statuses[0] === filters.statuses[0])?.word ?? null;
  return (
    <div className="flex flex-col gap-8">
      {/* Search on the left; the four filters and the main action on the right (narrower, their own row). */}
      <div className="flex flex-wrap items-center justify-between gap-6">
        <SearchInput
          value={filters.q}
          onValueChange={(q) => set("q", q)}
          onClear={() => set("q", "")}
          placeholder="Search by blog title or user name"
          aria-label="Search by blog title or user name"
          containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
        />
        <div className="flex flex-wrap items-center gap-4">
          <FilterMenu
            name="Reuse Access"
            mode="one"
            anyLabel="All"
            options={REUSE_FILTER.map((v) => REUSE_WORD[v])}
            value={filters.reuse === "all" ? null : REUSE_WORD[filters.reuse]}
            onChange={(v) => set("reuse", (v ? REUSE_OF.get(v) : undefined) ?? "all")}
          />
          <WrittenBy rows={rows} value={filters.writer} onChange={(v) => set("writer", v)} />
          <FilterMenu
            name="Status"
            mode="one"
            anyLabel="All"
            options={STATUS_PICKS.map((p) => p.word)}
            value={statusWord}
            onChange={(v) => set("statuses", STATUS_PICKS.find((p) => p.word === v)?.statuses ?? [])}
          />
          <DateRangeFilter value={filters.range} onChange={(r) => set("range", r)} />
          <CreateButton label="Create a New Blog" hierarchy="primary" />
        </div>
      </div>
      <Divider />
    </div>
  );
}

/** Written by: "Search name…" (the DS SearchInput), By Me (the Super Admin's own), a line, then every
 *  writer with their picture — what the DS Menu can't hold (a search row), drawn as the panel's
 *  FilterMenu draws its chip, panel and rows. One choice; choosing the chosen one again shows everyone. */
function WrittenBy({ rows, value, onChange }: { rows: readonly AdminBlog[]; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const listId = React.useId();
  const writers = React.useMemo(() => writersOf(rows), [rows]);
  const shown = writers.filter((w) => w.name.toLowerCase().includes(q.trim().toLowerCase()));
  const close = React.useCallback((restore: boolean) => {
    setOpen(false);
    setQ("");
    if (restore) triggerRef.current?.focus({ preventScroll: true });
  }, []);
  useAnchoredPanel({ open, triggerRef, panelRef, align: "start", onDismiss: close, remeasure: shown.length });
  React.useLayoutEffect(() => {
    if (open) searchRef.current?.focus({ preventScroll: true });
  }, [open]);
  const choose = (v: string) => {
    close(true);
    onChange(v === value ? "all" : v);
  };
  const narrows = value !== "all";
  const rowsOf = () => Array.from(panelRef.current?.querySelectorAll<HTMLElement>("[data-row]") ?? []);
  const onKey = (e: React.KeyboardEvent) => {
    const list = rowsOf();
    const at = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      list[Math.min(list.length - 1, at + 1)]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (at <= 0) searchRef.current?.focus();
      else list[at - 1]?.focus();
    } else if (e.key === "Tab") close(true);
  };
  const row = (key: string, label: string, person: BlogPerson | null) => {
    const on = value === key;
    return (
      <button
        key={key}
        type="button"
        data-row
        role="option"
        aria-selected={on}
        onClick={() => choose(key)}
        className="flex w-full shrink-0 cursor-pointer items-center gap-6 rounded-md px-6 py-5 text-left text-md font-medium leading-md text-text-primary outline-none transition-colors duration-fast hover:bg-bg-subtle focus:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus motion-reduce:transition-none [@media(pointer:coarse)]:min-h-[var(--touch-min)]"
      >
        <Avatar initials={(person ?? SUPER_ADMIN).initials} color={(person ?? SUPER_ADMIN).color} size="xs" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {on && <Icon icon={Tick02Icon} size={16} className="shrink-0 text-text-brand" />}
      </button>
    );
  };
  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? close(true) : setOpen(true))}
        className={cn(TRIGGER, narrows ? TRIGGER_ON : TRIGGER_IDLE, "min-h-[40px] py-4")}
      >
        <span className="truncate">{value === "all" ? "Written by" : value === "me" ? "By Me" : value}</span>
        <Icon icon={ArrowDown01Icon} size={16} className="shrink-0" />
      </button>
      {open
        ? createPortal(
            <div ref={panelRef} onKeyDown={onKey} className={cn(PANEL, "flex w-max min-w-[240px] max-w-[calc(100vw-16px)] flex-col gap-1 p-2")}>
              <SearchInput ref={searchRef} value={q} onValueChange={setQ} onClear={() => setQ("")} placeholder="Search name..." aria-label="Search name" />
              <div id={listId} role="listbox" aria-label="Written by" className="flex max-h-[280px] flex-col gap-1 overflow-y-auto">
                {(!q.trim() || "by me".includes(q.trim().toLowerCase())) && row("me", "By Me", null)}
                <Divider className="my-1 shrink-0" />
                {shown.map((w) => row(w.name, w.name, w))}
                {!shown.length && <p className="m-0 px-6 py-4 text-sm leading-sm text-text-secondary">No writer called “{q.trim()}”.</p>}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function Loading() {
  return (
    <>
      <PageHeader title={BLOG_TITLE} meta={META} />
      <div aria-busy="true" aria-label="Loading the blogs" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[480px] rounded-lg" />
        </div>
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: 14 }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}

