"use client";

// Investor › News & Update (Figma Super Admin V2 › News & Update), in the panel's own parts, laid out as
// Service Provider › Documents is: the page header with its one main action (Add New), search by title
// and the Figma's two filters (Created by: All · Super Admin · Admin, and Date Range), one table — the
// freelance DataTable with the ⋮ menu on each row — 10 a page; while this browser is read, the panel's
// loading rows (DS Skeleton); nothing at all, the DS state card "No updates yet"; nothing matching, the
// Job Posts line with "Show all updates".
//
// Columns: News Title · Creator (the role, as Documents' Owner) · Category · Status (added: a post an
// Admin wrote waits for the Super Admin) · Date. A row opens the post; its ⋮ is View · Edit · Delete
// (the Figma's order). Delete asks first (DS ConfirmDialog), then the toast offers Undo.
// Prototype only: lib/admin/investor-news.ts.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoreVerticalIcon, News01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Menu, Page, PageHeader, SearchInput, Skeleton, StateCard, buttonVariants, type MenuItem } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { DateRangeFilter } from "@/components/blog/list/date-range-filter";
import { PostToastProvider } from "@/components/innovations/toast";
import { rangeLabel } from "@/lib/blog/date-range";
import {
  CATEGORY_WORD,
  NO_NEWS_FILTERS,
  OWNERS,
  OWNER_WORD,
  STATUS_WORD,
  dayWords,
  filterPosts,
  isFiltered,
  postsOf,
  type NewsFilters,
  type NewsPost,
  type Owner,
} from "@/lib/admin/investor-news";
import { cn } from "@/lib/utils";
import { DeleteDialog, NEWS_TITLE, NEW_NEWS_HREF, StatusBadge, TAP, editNewsHref, newsHref, useArrivalToast, useDeleteNews } from "./news-parts";
import { useAdminNews } from "./use-admin-news";

export function NewsPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <News />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── The table ────────────────────────────────────────────────────────────────

const COLUMNS: readonly Column<NewsPost>[] = [
  { key: "title", label: "News Title", cell: (x) => <span className="line-clamp-2 max-w-[360px] text-text-primary">{x.title}</span> },
  { key: "creator", label: "Creator", cell: (x) => OWNER_WORD[x.writer] },
  { key: "category", label: "Category", cell: (x) => CATEGORY_WORD[x.category] },
  { key: "status", label: "Status", cell: (x) => <StatusBadge status={x.status} /> },
  { key: "date", label: "Date", cell: (x) => <span className="whitespace-nowrap">{dayWords(x.postedAt)}</span> },
];

type RowAction = "view" | "edit" | "delete";

function RowMenu({ x, onAction }: { x: NewsPost; onAction: (a: RowAction) => void }) {
  const items: MenuItem[] = [
    { id: "view", label: "View", onSelect: () => onAction("view") },
    { id: "edit", label: "Edit", onSelect: () => onAction("edit") },
    { id: "delete", label: "Delete", danger: true, onSelect: () => onAction("delete") },
  ];
  return (
    <Menu
      label={`Manage “${x.title}”`}
      items={items}
      align="end"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`More for “${x.title}”`}
          className="inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

// ── The page ─────────────────────────────────────────────────────────────────

function AddButton() {
  return (
    <Link href={NEW_NEWS_HREF} className={cn(buttonVariants({ hierarchy: "primary", size: "md" }), "no-underline", TAP)}>
      <Icon icon={PlusSignIcon} size={16} />
      Add New
    </Link>
  );
}

const META = <Badge tone="neutral">Sample news</Badge>;
const ARRIVAL = { deleted: "Update deleted." };

function News() {
  const api = useAdminNews();
  const { store } = api;
  const router = useRouter();
  const deletePost = useDeleteNews(api);
  const [filters, setFilters] = React.useState<NewsFilters>(NO_NEWS_FILTERS);
  const [asking, setAsking] = React.useState<NewsPost | null>(null);
  // A post deleted on its own page lands here with ?done=deleted&id=…: the toast and its Undo.
  const restore = api.restore;
  const undo = React.useCallback((done: string, id: string | null) => (done === "deleted" && id ? () => restore(id) : undefined), [restore]);
  useArrivalToast(ARRIVAL, undo);

  const posts = React.useMemo(() => (store ? postsOf(store) : []), [store]);
  const shown = React.useMemo(() => filterPosts(posts, filters), [posts, filters]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${filters.q}|${filters.writer}|${filters.range ? rangeLabel(filters.range) : ""}`);

  const header = <PageHeader title={NEWS_TITLE} meta={META} actions={<AddButton />} />;
  if (!store) return <Loading />;

  const act = (x: NewsPost, a: RowAction) => {
    if (a === "view") router.push(newsHref(x.id));
    else if (a === "edit") router.push(editNewsHref(x.id));
    else setAsking(x);
  };

  return (
    <>
      {header}
      {posts.length === 0 ? (
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={News01Icon} size={32} />}
            title="No updates yet"
            body="Updates you publish for investors show here."
            action={
              <Link href={NEW_NEWS_HREF} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), "no-underline", TAP)}>
                <Icon icon={PlusSignIcon} size={16} />
                Write the first update
              </Link>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <Toolbar filters={filters} onFilters={setFilters} />
          {shown.length > 0 ? (
            <>
              <DataTable<NewsPost>
                caption="News and updates for investors"
                columns={COLUMNS}
                rows={pageRows}
                rowKey={(x) => x.id}
                hrefOf={(x) => newsHref(x.id)}
                rowLabel={(x) => `${x.title}, by ${OWNER_WORD[x.writer]}, ${CATEGORY_WORD[x.category]}, ${STATUS_WORD[x.status]}, ${dayWords(x.postedAt)}, open it`}
                menuOf={(x) => <RowMenu x={x} onAction={(a) => act(x, a)} />}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
              {isFiltered(filters) && (
                <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_NEWS_FILTERS)}>
                  Show all updates
                </Button>
              )}
            </div>
          )}
        </div>
      )}
      <DeleteDialog
        post={asking}
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          if (asking) deletePost(asking);
          setAsking(null);
        }}
      />
    </>
  );
}

function noMatchWords(f: NewsFilters): string {
  const q = f.q.trim();
  const parts = [f.writer !== "all" ? `by the ${OWNER_WORD[f.writer]}` : null, f.range ? `written ${rangeLabel(f.range)}` : null].filter(Boolean);
  if (q) return `No updates called “${q}”${parts.length ? ` ${parts.join(", ")}` : ""}.`;
  return `No updates ${parts.join(", ")}.`;
}

// ── Search and the Figma's two filters ───────────────────────────────────────

const OWNER_OF = new Map(OWNERS.map((o) => [OWNER_WORD[o], o] as const));

function Toolbar({ filters, onFilters }: { filters: NewsFilters; onFilters: (f: NewsFilters) => void }) {
  const set = <K extends keyof NewsFilters>(k: K, v: NewsFilters[K]) => onFilters({ ...filters, [k]: v });
  return (
    // Search on the left, the two chips on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search by title"
        aria-label="Search the updates by title"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <FilterMenu
          name="Created by"
          mode="one"
          anyLabel="All"
          options={OWNERS.map((o) => OWNER_WORD[o])}
          value={filters.writer === "all" ? null : OWNER_WORD[filters.writer]}
          onChange={(v) => set("writer", (v ? OWNER_OF.get(v) : undefined) ?? ("all" as Owner | "all"))}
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
      <PageHeader title={NEWS_TITLE} meta={META} />
      <div aria-busy="true" aria-label="Loading the updates" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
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
