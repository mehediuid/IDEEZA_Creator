"use client";

// Success Story › Manage Stories (Figma Super Admin V2 › Success Story, frames 1–6 and 18), in the panel's
// own parts: the page header "Manage Stories" (with the panel's "Sample stories" badge), the toolbar row
// "Search by Title" on the left and + Add New on the right (the Figma's places), one table — the freelance
// DataTable, Title · Category · Date · Status with the ⋮ on each row — 14 a page (the Figma's). A row
// opens the story.
//
// States: the Figma's blank frame ("No any [Contents] found, Please create a new [Content]" + an outlined
// Add New) is the DS state card with its words fixed; a search that finds nothing keeps the toolbar and
// says so with "Clear filters"; while this browser is read, the Figma's loading frame (DS Skeleton, 15
// rows). Every change is said in a toast with Undo and Delete asks first ("Delete Success Story").
// The row menu follows the status (frames 4–5): Published — View · Pause · Edit · Featured Story · Delete;
// Paused — View · Approve · Edit · Featured Story (held: approve it first) · Delete; Featured — Featured
// Story held (it is the one). Prototype only: lib/admin/success-stories.ts.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckmarkCircle02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Divider, Page, PageHeader, SearchInput, Skeleton, StateCard, buttonVariants } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import { CATEGORY_WORD, STATUS_WORD, STORIES_PAGE, dayWords, searchStories, storiesOf, type Story } from "@/lib/admin/success-stories";
import { cn } from "@/lib/utils";
import { NEW_STORY_HREF, STORIES_TITLE, StoryMenu, StoryStatusBadge, TAP, editStoryHref, storyHref, useProjectRows, useStoryActions } from "./story-parts";
import { useStories } from "./use-stories";

export function StoriesPage() {
  return (
    <PostToastProvider>
      <Page>
        <Stories />
      </Page>
    </PostToastProvider>
  );
}

const COLUMNS: readonly Column<Story>[] = [
  { key: "title", label: "Title", cell: (x) => <span className="line-clamp-2 text-text-primary">{x.title}</span> },
  { key: "category", label: "Category", cell: (x) => (x.category ? CATEGORY_WORD[x.category] : <span className="text-text-tertiary">None</span>) },
  { key: "date", label: "Date", cell: (x) => <span className="whitespace-nowrap">{dayWords(x.day)}</span> },
  { key: "status", label: "Status", cell: (x) => <StoryStatusBadge status={x.status} /> },
];

const META = <Badge tone="neutral">Sample stories</Badge>;

function AddButton({ hierarchy = "primary" }: { hierarchy?: "primary" | "secondary" }) {
  return (
    <Link href={NEW_STORY_HREF} className={cn(buttonVariants({ hierarchy, size: "md" }), "no-underline", TAP)}>
      <Icon icon={PlusSignIcon} size={16} />
      Add New
    </Link>
  );
}

function Stories() {
  const { store } = useStories();
  const router = useRouter();
  const { act, dialogs } = useStoryActions();
  const [q, setQ] = React.useState("");
  const [page, setPage] = React.useState(1);

  const projects = useProjectRows();
  const stories = React.useMemo(() => (store ? storiesOf(store, projects) : []), [store, projects]);
  const shown = React.useMemo(() => searchStories(stories, q), [stories, q]);
  const pageCount = Math.max(1, Math.ceil(shown.length / STORIES_PAGE));
  const p = Math.min(page, pageCount);
  const rows = shown.slice((p - 1) * STORIES_PAGE, p * STORIES_PAGE);

  if (!store || !projects) return <Loading />;

  return (
    <>
      <PageHeader title={STORIES_TITLE} meta={META} />
      {stories.length === 0 ? (
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={CheckmarkCircle02Icon} size={32} />}
            title="No success stories found"
            body="Please create a new story."
            action={<AddButton hierarchy="secondary" />}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <SearchInput
              value={q}
              onValueChange={(v) => {
                setQ(v);
                setPage(1);
              }}
              onClear={() => setQ("")}
              placeholder="Search by Title"
              aria-label="Search the stories by title"
              containerClassName="min-w-0 flex-1 [@container(min-width:560px)]:w-[320px] [@container(min-width:560px)]:flex-none"
            />
            <AddButton />
          </div>
          <Divider />
          {shown.length > 0 ? (
            <>
              <DataTable<Story>
                caption="Success stories"
                columns={COLUMNS}
                rows={rows}
                rowKey={(x) => x.id}
                hrefOf={(x) => storyHref(x.id)}
                rowLabel={(x) => `${x.title}, ${x.category ? CATEGORY_WORD[x.category] : "no category"}, ${dayWords(x.day)}, ${STATUS_WORD[x.status]}, open it`}
                menuOf={(x) => (
                  <StoryMenu
                    story={x}
                    onAction={(a) => {
                      if (a === "view") router.push(storyHref(x.id));
                      else if (a === "edit") router.push(editStoryHref(x.id));
                      else act(a, x);
                    }}
                  />
                )}
              />
              <Pager page={p} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">{`No stories called “${q.trim()}”.`}</p>
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setQ("")}>
                Clear filters
              </Button>
            </div>
          )}
        </div>
      )}
      {dialogs}
    </>
  );
}

/** The Figma's loading frame: 15 rows of shimmer under the header. */
function Loading() {
  return (
    <>
      <PageHeader title={STORIES_TITLE} meta={META} />
      <div aria-busy="true" aria-label="Loading the stories" className="flex flex-col gap-8">
        <div className="flex items-center justify-between gap-6">
          <Skeleton className="h-[36px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[36px] w-[112px] rounded-lg" />
        </div>
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: 15 }, (_, i) => (
            <Skeleton key={i} shape="text" size="lg" className="w-full" />
          ))}
        </div>
      </div>
    </>
  );
}
