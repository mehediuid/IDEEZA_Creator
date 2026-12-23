"use client";

// Tutorial › Manage Tutorial (Figma Super Admin V2 › Tutorial, frames 01–07, 14–15), in the panel's own
// parts: the page header "Manage Tutorial" (with the panel's "Sample tutorials" badge), then the toolbar row —
// "Search by tutorial name" on the left, the Category menu and + Add New Tutorial on the right (the Figma's
// places) — a rule, and one table (the freelance DataTable): Tutorial Title · Description · Category ·
// Thumbnail Image with the ⋮ on each row, 14 a page (the Figma's). The featured tutorial carries the Figma's
// gem after its title ("Featured Tutorial" on hover). A row opens the tutorial (frame 19's View).
//
// The rows are the tutorials creators read (lib/admin/tutorials.ts over lib/tutorials/content.ts), so the
// Category menu lists the creators' six categories (the Figma's "Parts / Agile Module / Code / PCB" were
// sample words). States: the Figma's blank frame ("No any [Contents] found, Please create a new [Content]"
// + an outlined Add New Tutorial) is the DS state card with its words fixed; a search or category that finds
// nothing keeps the toolbar and says so with "Clear filters"; while this browser is read, the Figma's
// loading frame (DS Skeleton rows). Make Featured asks with the Featured Alert when another tutorial is
// featured; Delete asks first; each is said in a toast with Undo.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PlusSignIcon, Video01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Divider, Page, PageHeader, SearchInput, Skeleton, StateCard, buttonVariants } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider } from "@/components/innovations/toast";
import { NO_TUTORIAL_FILTERS, TUTORIAL_CATEGORY_OPTIONS, TUTORIALS_PAGE, filterTutorials, type TutorialFilters, type TutorialRow } from "@/lib/admin/tutorials";
import { cn } from "@/lib/utils";
import {
  FeaturedMark,
  NEW_TUTORIAL_HREF,
  TAP,
  TUTORIALS_TITLE,
  Thumb,
  TutorialMenu,
  editTutorialHref,
  tutorialHref,
  useTutorialActions,
} from "./tutorial-parts";
import { useTutorials } from "./use-tutorials";

export function TutorialsPage() {
  return (
    <PostToastProvider>
      <Page>
        <Tutorials />
      </Page>
    </PostToastProvider>
  );
}

const COLUMNS: readonly Column<TutorialRow>[] = [
  {
    key: "title",
    label: "Tutorial Title",
    cell: (x) => (
      <span className="inline-flex items-center gap-3">
        <span className="line-clamp-2 text-text-primary">{x.title}</span>
        {x.featured && <FeaturedMark />}
      </span>
    ),
  },
  { key: "description", label: "Description", cell: (x) => <span className="block max-w-[min(384px,45vw)] truncate">{x.description}</span> },
  { key: "category", label: "Category", cell: (x) => <span className="whitespace-nowrap">{x.categoryTitle}</span> },
  { key: "thumbnail", label: "Thumbnail Image", cell: (x) => <Thumb thumbnail={x.thumbnail} /> },
];

const META = <Badge tone="neutral">Sample tutorials</Badge>;
const CATEGORY_OF = new Map(TUTORIAL_CATEGORY_OPTIONS.map((o) => [o.label, o.value]));
const TITLE_OF = new Map(TUTORIAL_CATEGORY_OPTIONS.map((o) => [o.value, o.label]));

function AddButton({ hierarchy = "primary" }: { hierarchy?: "primary" | "secondary" }) {
  return (
    <Link href={NEW_TUTORIAL_HREF} className={cn(buttonVariants({ hierarchy, size: "md" }), "no-underline", TAP)}>
      <Icon icon={PlusSignIcon} size={16} />
      Add New Tutorial
    </Link>
  );
}

function Tutorials() {
  const { rows } = useTutorials();
  const router = useRouter();
  const { act, dialogs } = useTutorialActions();
  const [filters, setFilters] = React.useState<TutorialFilters>(NO_TUTORIAL_FILTERS);
  const [page, setPage] = React.useState(1);

  const shown = React.useMemo(() => (rows ? filterTutorials(rows, filters) : []), [rows, filters]);
  const pageCount = Math.max(1, Math.ceil(shown.length / TUTORIALS_PAGE));
  const p = Math.min(page, pageCount);
  const list = shown.slice((p - 1) * TUTORIALS_PAGE, p * TUTORIALS_PAGE);
  const set = (f: TutorialFilters) => {
    setFilters(f);
    setPage(1);
  };

  if (!rows) return <Loading />;

  if (rows.length === 0) {
    return (
      <>
        <PageHeader title={TUTORIALS_TITLE} meta={META} />
        <Divider />
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={Video01Icon} size={32} />}
            title="No tutorials yet"
            body="Add the first one."
            action={<AddButton hierarchy="secondary" />}
          />
        </div>
        {dialogs}
      </>
    );
  }

  return (
    <>
      <PageHeader title={TUTORIALS_TITLE} meta={META} />
      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <SearchInput
            value={filters.q}
            onValueChange={(q) => set({ ...filters, q })}
            onClear={() => set({ ...filters, q: "" })}
            placeholder="Search by tutorial name"
            aria-label="Search by tutorial name"
            containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
          />
          <div className="flex flex-wrap items-center gap-4">
            <FilterMenu
              name="Category"
              mode="one"
              anyLabel="All categories"
              options={TUTORIAL_CATEGORY_OPTIONS.map((o) => o.label)}
              value={filters.category ? (TITLE_OF.get(filters.category) ?? null) : null}
              onChange={(v) => set({ ...filters, category: v ? (CATEGORY_OF.get(v) ?? null) : null })}
            />
            <AddButton />
          </div>
        </div>
        <Divider />
        {shown.length > 0 ? (
          <>
            <DataTable<TutorialRow>
              caption="Tutorials"
              columns={COLUMNS}
              rows={list}
              rowKey={(x) => x.id}
              hrefOf={(x) => tutorialHref(x.id)}
              rowLabel={(x) => `${x.title}${x.featured ? ", Featured Tutorial" : ""}, ${x.categoryTitle}, open it`}
              menuOf={(x) => (
                <TutorialMenu
                  row={x}
                  onAction={(a) => {
                    if (a === "view") router.push(tutorialHref(x.id));
                    else if (a === "edit") router.push(editTutorialHref(x.id));
                    else act(a, x);
                  }}
                />
              )}
            />
            <Pager page={p} pageCount={pageCount} onChange={setPage} />
          </>
        ) : (
          <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
            <p className="m-0 text-md leading-md text-text-primary">No tutorials match these filters.</p>
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => set(NO_TUTORIAL_FILTERS)}>
              Clear filters
            </Button>
          </div>
        )}
      </div>
      {dialogs}
    </>
  );
}

/** The Figma's loading frame: the toolbar, then 14 rows of shimmer. */
function Loading() {
  return (
    <>
      <PageHeader title={TUTORIALS_TITLE} meta={META} />
      <div aria-busy="true" aria-label="Loading the tutorials" className="flex flex-col gap-8">
        <div className="flex items-center justify-between gap-6">
          <Skeleton className="h-[36px] w-full max-w-xs rounded-lg" />
          <Skeleton className="h-[36px] w-48 rounded-lg" />
        </div>
        <Divider />
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border-subtle px-8 py-8">
          {Array.from({ length: TUTORIALS_PAGE }, (_, i) => (
            <Skeleton key={i} shape="text" size="lg" className="w-full" />
          ))}
        </div>
      </div>
    </>
  );
}
