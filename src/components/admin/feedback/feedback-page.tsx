"use client";

// Super Admin › Feedback (Figma Super Admin V2 › Feedback, 1819:13411), every frame in the panel's own
// parts, laid out as Users › Reports is: the page header (no main action, as the Figma), the search and
// the Figma's five filters (Date Range · User type · Priority · Status · Category), one table (the
// freelance DataTable with the ⋮ menu on each row: View Details · Update status), 14 a page; while this
// browser is read, the panel's loading rows (DS Skeleton); nothing at all, the DS state card (the
// Figma's blank page); nothing matching, a line and Clear filters.
//
// A feedback is a Report a problem report (lib/admin/feedback.ts says how each column is the report's):
// the samples, and every report this browser sent. A row opens Feedback Details over the list
// (?feedback=<id>, so Back closes it); a cut-off title or page shows the whole of it in the DS tooltip on
// hover and focus (the Figma's title tooltip). Update status asks "Want to change the status?" and the
// change says itself in a toast with Undo.
//
// Words fixed from the Figma (one name per thing and our data): Category is what the report is about,
// the report's own six words; Priority is its impact (an idea has none, "—"); one spelling per status,
// "In progress"; the colours are DS Badges with the Figma's icons; dates in the panel's day form; the
// blank page reads "Looks like there isn't any feedback yet." ("Feedbak" fixed).

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Alert02Icon, Comment01Icon, HourglassIcon, Loading03Icon, MoreVerticalIcon, TickDouble02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import {
  Badge,
  Button,
  Divider,
  IconButton,
  Menu,
  Page,
  PageHeader,
  SearchInput,
  Skeleton,
  StateCard,
  type BadgeTone,
} from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { DateRangeFilter } from "@/components/blog/list/date-range-filter";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { PostToastProvider } from "@/components/innovations/toast";
import { rangeLabel } from "@/lib/blog/date-range";
import {
  CATEGORIES,
  CATEGORY_WORD,
  NO_FEEDBACK_FILTERS,
  PRIORITIES,
  PRIORITY_WORD,
  STATUSES,
  STATUS_WORD,
  USER_TYPES,
  USER_TYPE_WORD,
  dateWords,
  feedbackById,
  filterFeedback,
  isFiltered,
  priorityWords,
  type Feedback,
  type FeedbackFilters,
  type FeedbackStatus,
  type Priority,
} from "@/lib/admin/feedback";
import { cn } from "@/lib/utils";
import { usePagedBy } from "../presell/presell-parts";
import { FeedbackDetails } from "./feedback-details";
import { StatusDialog } from "./status-dialog";
import { useAdminFeedback } from "./use-admin-feedback";

/** The Figma's rows a page. */
export const FEEDBACK_A_PAGE = 14;
const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

export function FeedbackPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <FeedbackList />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── Status and priority ──────────────────────────────────────────────────────

const STATUS_TONE: Record<FeedbackStatus, BadgeTone> = { pending: "brand", progress: "warning", complete: "success", ignored: "error" };
const STATUS_ICON = { pending: HourglassIcon, progress: Loading03Icon, complete: TickDouble02Icon, ignored: Alert02Icon } as const;

export function StatusBadge({ status }: { status: FeedbackStatus }) {
  return (
    <Badge tone={STATUS_TONE[status]} icon={<Icon icon={STATUS_ICON[status]} size={12} />}>
      {STATUS_WORD[status]}
    </Badge>
  );
}

const PRIORITY_TONE: Record<Priority, BadgeTone> = { high: "error", medium: "warning", low: "brand" };

export function PriorityBadge({ f }: { f: Pick<Feedback, "priority"> }) {
  if (!f.priority)
    return (
      <span className="text-text-tertiary" aria-label="No priority: an idea">
        {priorityWords(f)}
      </span>
    );
  return <Badge tone={PRIORITY_TONE[f.priority]}>{PRIORITY_WORD[f.priority]}</Badge>;
}

// ── Cut-off words, whole in the tooltip ──────────────────────────────────────

function CutText({ text, className }: { text: string; className?: string }) {
  const { setAnchor, show, hide, node } = useHoverTip(text, "start", { wrap: text.length > 60 });
  const ref = React.useRef<HTMLSpanElement | null>(null);
  const maybeShow = () => {
    const el = ref.current;
    if (el && el.scrollWidth > el.clientWidth + 1) show();
  };
  return (
    <>
      <span
        ref={(el) => {
          ref.current = el;
          setAnchor(el);
        }}
        tabIndex={-1}
        onPointerEnter={maybeShow}
        onPointerLeave={() => hide()}
        onFocus={maybeShow}
        onBlur={() => hide(true)}
        className={cn("relative block min-w-0 truncate", className)}
      >
        {text}
      </span>
      {node}
    </>
  );
}

// ── The ⋮ menu ───────────────────────────────────────────────────────────────

export type FeedbackAction = "details" | "status";

function RowMenu({ f, onAction }: { f: Feedback; onAction: (a: FeedbackAction) => void }) {
  return (
    <Menu
      label={`Manage ${f.title}`}
      align="end"
      items={[
        { id: "details", label: "View Details", onSelect: () => onAction("details") },
        { id: "status", label: "Update status", onSelect: () => onAction("status") },
      ]}
      trigger={(props) => (
        <IconButton
          {...props}
          type="button"
          hierarchy="ghost"
          size="sm"
          aria-label={`More for ${f.title}`}
          icon={<Icon icon={MoreVerticalIcon} size={16} />}
          className="text-text-secondary max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        />
      )}
    />
  );
}

// ── The table ────────────────────────────────────────────────────────────────

// From 720 px the table keeps the Figma's columns. Narrower, each feedback stacks as a box headed by its
// title with the user type under it (the box's first line is the row's link, so it names the feedback).
const COLUMNS: readonly Column<Feedback>[] = [
  {
    key: "type",
    label: "User Type",
    cell: (f) => (
      <>
        <span className="hidden whitespace-nowrap [@container(min-width:720px)]:block">{USER_TYPE_WORD[f.userType]}</span>
        <span className="flex flex-col gap-1 [@container(min-width:720px)]:hidden">
          <span className="font-medium [overflow-wrap:anywhere]">{f.title}</span>
          <span className="text-sm leading-sm text-text-tertiary">{USER_TYPE_WORD[f.userType]}</span>
        </span>
      </>
    ),
  },
  {
    key: "page",
    label: "Page Name",
    cell: (f) => (
      <CutText
        text={f.page ?? (f.page === null ? "Not sent" : "Not kept")}
        className={cn("max-w-[192px] [@container(min-width:720px)]:max-w-[112px]", !f.page && "text-text-tertiary")}
      />
    ),
  },
  {
    key: "category",
    label: "Category",
    cell: (f) => <span className="block [@container(min-width:1120px)]:whitespace-nowrap">{CATEGORY_WORD[f.kind]}</span>,
  },
  { key: "title", label: "Title", hideStacked: true, cell: (f) => <CutText text={f.title} className="max-w-[128px]" /> },
  {
    key: "attachment",
    label: "Attachment",
    cell: (f) => (f.images.length ? <span aria-label={`Yes, ${f.images.length}`}>Yes</span> : "No"),
  },
  { key: "priority", label: "Priority", cell: (f) => <PriorityBadge f={f} /> },
  { key: "status", label: "Status", cell: (f) => <StatusBadge status={f.status} /> },
  {
    key: "date",
    label: "Date",
    cell: (f) => (
      <time dateTime={new Date(f.at).toISOString()} className="whitespace-nowrap">
        {dateWords(f.at)}
      </time>
    ),
  },
];

// ── ?feedback=<id> opens a feedback's details ────────────────────────────────

function useFeedbackInAddress() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const id = search.get("feedback");
  const [seenWithout, setSeenWithout] = React.useState(!id);
  if (!id && !seenWithout) setSeenWithout(true);
  const openedHere = !!id && seenWithout;
  const hrefWith = React.useCallback(
    (feedbackId: string | null) => {
      const sp = new URLSearchParams(search.toString());
      if (feedbackId) sp.set("feedback", feedbackId);
      else sp.delete("feedback");
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, search],
  );
  return {
    id,
    hrefWith,
    open: (feedbackId: string) => router.push(hrefWith(feedbackId), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith(null), { scroll: false })),
  };
}

// ── The page ─────────────────────────────────────────────────────────────────

const HEADER = <PageHeader title="Feedback" meta={<Badge tone="neutral">Sample feedback</Badge>} />;

function FeedbackList() {
  const { rows, store, update, restore } = useAdminFeedback();
  const address = useFeedbackInAddress();
  const [filters, setFilters] = React.useState<FeedbackFilters>(NO_FEEDBACK_FILTERS);
  const [statusOf, setStatusOf] = React.useState<string | null>(null);

  const all = React.useMemo(() => rows ?? [], [rows]);
  const shown = React.useMemo(() => filterFeedback(all, filters), [all, filters]);
  const resetKey = `${filters.q}|${filters.userType}|${filters.priority}|${filters.status}|${filters.category}|${filters.range ? rangeLabel(filters.range) : ""}`;
  const { page, setPage, pageCount, pageRows } = usePagedBy(shown, FEEDBACK_A_PAGE, resetKey);

  if (!rows || !store) return <Loading />;

  const details = address.id ? feedbackById(all, address.id) : null;
  const changing = statusOf ? feedbackById(all, statusOf) : null;
  const act = (f: Feedback, a: FeedbackAction) => (a === "details" ? address.open(f.id) : setStatusOf(f.id));

  if (all.length === 0) {
    return (
      <>
        {HEADER}
        <div className="flex justify-center py-32">
          <StateCard tone="empty" icon={<Icon icon={Comment01Icon} size={32} />} title="Looks like there isn't any feedback yet." />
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
            <DataTable<Feedback>
              caption="Feedback"
              columns={COLUMNS}
              rows={pageRows}
              rowKey={(f) => f.id}
              hrefOf={(f) => address.hrefWith(f.id)}
              linkScroll={false}
              rowLabel={(f) =>
                `${f.title}, ${USER_TYPE_WORD[f.userType]}, ${CATEGORY_WORD[f.kind]}, priority ${priorityWords(f)}, ${STATUS_WORD[f.status]}, ${dateWords(f.at)}, open the details`
              }
              menuOf={(f) => <RowMenu f={f} onAction={(a) => act(f, a)} />}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        ) : (
          <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
            <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
            {isFiltered(filters) && (
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_FEEDBACK_FILTERS)}>
                Clear filters
              </Button>
            )}
          </div>
        )}
      </div>
      {details && <FeedbackDetails f={details} covered={!!changing} onClose={address.close} />}
      {changing && <StatusDialog f={changing} store={store} update={update} restore={restore} onClose={() => setStatusOf(null)} />}
    </>
  );
}

function noMatchWords(f: FeedbackFilters): string {
  const q = f.q.trim();
  const parts = [
    f.userType ? `from a ${USER_TYPE_WORD[f.userType].toLowerCase()}` : null,
    f.category ? `about “${CATEGORY_WORD[f.category]}”` : null,
    f.priority ? `with ${PRIORITY_WORD[f.priority].toLowerCase()} priority` : null,
    f.status ? `that is ${STATUS_WORD[f.status].toLowerCase()}` : null,
    f.range ? `sent ${rangeLabel(f.range)}` : null,
  ].filter(Boolean);
  if (q) return `No feedback matches “${q}”${parts.length ? ` ${parts.join(", ")}` : ""}.`;
  return `No feedback ${parts.join(", ")}.`;
}

// ── Search and the Figma's five filters ──────────────────────────────────────

const pick = <K extends string>(keys: readonly K[], words: Record<K, string>, word: string | null): K | null =>
  word ? (keys.find((k) => words[k] === word) ?? null) : null;

function Toolbar({ filters, onFilters }: { filters: FeedbackFilters; onFilters: (f: FeedbackFilters) => void }) {
  const set = <K extends keyof FeedbackFilters>(k: K, v: FeedbackFilters[K]) => onFilters({ ...filters, [k]: v });
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-6">
        <SearchInput
          value={filters.q}
          onValueChange={(q) => set("q", q)}
          onClear={() => set("q", "")}
          placeholder="Search feedback"
          aria-label="Search feedback by title, sender, reference or page"
          containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
        />
        <div className="flex flex-wrap items-center gap-4">
          <DateRangeFilter value={filters.range} onChange={(r) => set("range", r)} />
          <FilterMenu
            name="User type"
            mode="one"
            anyLabel="All"
            options={USER_TYPES.map((t) => USER_TYPE_WORD[t])}
            value={filters.userType ? USER_TYPE_WORD[filters.userType] : null}
            onChange={(v) => set("userType", pick(USER_TYPES, USER_TYPE_WORD, v))}
          />
          <FilterMenu
            name="Priority"
            mode="one"
            anyLabel="All"
            options={PRIORITIES.map((p) => PRIORITY_WORD[p])}
            value={filters.priority ? PRIORITY_WORD[filters.priority] : null}
            onChange={(v) => set("priority", pick(PRIORITIES, PRIORITY_WORD, v))}
          />
          <FilterMenu
            name="Status"
            mode="one"
            anyLabel="All"
            options={STATUSES.map((s) => STATUS_WORD[s])}
            value={filters.status ? STATUS_WORD[filters.status] : null}
            onChange={(v) => set("status", pick(STATUSES, STATUS_WORD, v))}
          />
          <FilterMenu
            name="Category"
            mode="one"
            anyLabel="All"
            options={CATEGORIES.map((c) => CATEGORY_WORD[c])}
            value={filters.category ? CATEGORY_WORD[filters.category] : null}
            onChange={(v) => set("category", pick(CATEGORIES, CATEGORY_WORD, v))}
          />
        </div>
      </div>
      <Divider />
    </div>
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

function Loading() {
  return (
    <>
      {HEADER}
      <div aria-busy="true" aria-label="Loading feedback" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[520px] rounded-lg" />
        </div>
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: FEEDBACK_A_PAGE }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}
