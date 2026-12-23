"use client";

// Authority Content (Figma Super Admin V2 › Authority Content, 2482:64091), every frame in the panel's own
// parts: the page header with the panel's "Sample content" badge; the toolbar row — "Search by content name"
// on the left, the Category menu and + Add New Content on the right — and a rule under it; one table (the
// freelance DataTable): Title · Category · Created Date · Last Updated · Status · ⋮, 10 a page, the newest
// first. A row opens its View. ⋮ is View · Edit · Delete, with Publish first on a Draft.
//
// - + Add New Content publishes a new content (content-dialog.tsx), then "Content Published" says so, as it
//   does after ⋮ › Publish. Edit and Delete are said in a toast with Undo; Delete asks first.
// - While this browser is read, the loading rows (DS Skeleton); no content at all, the Figma's blank frame as
//   the DS state card with its outlined + Add New Content; nothing matching keeps the toolbar and says so.
//
// Words fixed: "No any [Contents] found, Please create a new [Content]", "Are Your sure", "it will
// permanently deleted from your version list". Prototype only: lib/admin/authority.ts.

import * as React from "react";
import { useRouter } from "next/navigation";
import { CloudUploadIcon, Delete02Icon, LicenseIcon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, ConfirmDialog, Divider, IntentBadge, ModalFrame, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import {
  ACTION_WORD,
  CATEGORIES,
  NO_AUTHORITY_FILTERS,
  actionsOf,
  categoryName,
  contentOf,
  contentsOf,
  dateTimeWords,
  filterContents,
  withEditedContent,
  withNewContent,
  withPublished,
  withoutContent,
  STATUS_WORD,
  type AuthorityFilters,
  type AuthorityStore,
  type Content,
  type ContentAction,
} from "@/lib/admin/authority";
import { NoMatch, Rows, TAP, useParamInAddress } from "../nft/nft-parts";
import { AUTHORITY_TITLE, ContentMenu, StatusBadge, contentHref } from "./authority-parts";
import { ContentDialog } from "./content-dialog";
import { useAuthority, useLiveTexts } from "./use-authority";

const META = <Badge tone="neutral">Sample content</Badge>;
const FULL = "This browser's storage is full, so that wasn't saved.";

export function AuthorityPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Authority />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

/** One line where the table has room; the time goes under the day before a title is squeezed. */
function DateCell({ at }: { at: number }) {
  const [day, time] = dateTimeWords(at).split(" | ");
  return (
    <time dateTime={new Date(at).toISOString()}>
      <span className="whitespace-nowrap">{day} |</span> <span className="whitespace-nowrap">{time}</span>
    </time>
  );
}

const COLUMNS: readonly Column<Content>[] = [
  { key: "title", label: "Title", className: "[@container(min-width:720px)]:min-w-[200px]", cell: (c) => <span className="line-clamp-2 text-text-primary [overflow-wrap:anywhere]">{c.question}</span> },
  { key: "category", label: "Category", cell: (c) => categoryName(c.category) },
  { key: "created", label: "Created Date", cell: (c) => <DateCell at={c.createdAt} /> },
  { key: "updated", label: "Last Updated", cell: (c) => <DateCell at={c.updatedAt} /> },
  { key: "status", label: "Status", cell: (c) => <StatusBadge status={c.status} /> },
];

const CATEGORY_ID = new Map(CATEGORIES.map((c) => [c.name, c.id]));

function AddButton({ onClick, hierarchy = "primary" }: { onClick: () => void; hierarchy?: "primary" | "secondary" }) {
  return (
    <Button type="button" hierarchy={hierarchy} size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={onClick}>
      Add New Content
    </Button>
  );
}

function Authority() {
  const toast = usePostToast();
  const router = useRouter();
  const { store, update, restore } = useAuthority();
  const live = useLiveTexts();
  const dialog = useParamInAddress("content");
  const [filters, setFilters] = React.useState<AuthorityFilters>(NO_AUTHORITY_FILTERS);
  const [deleting, setDeleting] = React.useState<Content | null>(null);
  const [published, setPublished] = React.useState<string | null>(null);
  const rows = React.useMemo(() => (store && live ? contentsOf(store, live) : null), [store, live]);
  const shown = React.useMemo(() => (rows ? filterContents(rows, filters) : []), [rows, filters]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${filters.q}|${filters.category}`);

  if (!store || !live || !rows) return <Loading />;

  const adding = dialog.id === "new";
  const editing = dialog.id && !adding ? contentOf(rows, dialog.id) : null;

  /** Changes the record and says so with Undo (the record put back as it was). */
  const change = (next: (s: AuthorityStore) => AuthorityStore, words: string) => {
    const before = store;
    if (!update(next)) {
      toast(FULL);
      return false;
    }
    toast(words, () => restore(before));
    return true;
  };

  const act = (a: ContentAction, c: Content) => {
    if (a === "view") router.push(contentHref(c.id));
    else if (a === "edit") dialog.open(c.id);
    else if (a === "delete") setDeleting(c);
    else if (update((s) => withPublished(s, c.id, Date.now()))) setPublished(c.question);
    else toast(FULL);
  };

  return (
    <>
      <PageHeader title={AUTHORITY_TITLE} meta={META} />
      {rows.length === 0 ? (
        <>
          <Divider />
          <div className="flex justify-center py-32">
            <StateCard
              tone="empty"
              icon={<Icon icon={LicenseIcon} size={32} />}
              title="No content found"
              body="Please create a new content."
              action={<AddButton hierarchy="secondary" onClick={() => dialog.open("new")} />}
            />
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-8">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <SearchInput
              value={filters.q}
              onValueChange={(q) => setFilters((f) => ({ ...f, q }))}
              onClear={() => setFilters((f) => ({ ...f, q: "" }))}
              placeholder="Search by content name"
              aria-label="Search by content name"
              containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[256px]"
            />
            <div className="flex flex-wrap items-center gap-6">
              <FilterMenu
                name="Category"
                mode="one"
                anyLabel="All"
                options={CATEGORIES.map((c) => c.name)}
                value={filters.category && categoryName(filters.category)}
                onChange={(v) => setFilters((f) => ({ ...f, category: (v && CATEGORY_ID.get(v)) || null }))}
              />
              <AddButton onClick={() => dialog.open("new")} />
            </div>
          </div>
          <Divider />
          {shown.length > 0 ? (
            <>
              <DataTable<Content>
                caption="Authority content"
                columns={COLUMNS}
                rows={pageRows}
                rowKey={(c) => c.id}
                hrefOf={(c) => contentHref(c.id)}
                rowLabel={(c) => `${c.question}, ${categoryName(c.category)}, ${STATUS_WORD[c.status]}, view it`}
                menuOf={(c) => (
                  <ContentMenu
                    label={`More for “${c.question}”`}
                    items={actionsOf(c).map((a) => ({ id: a, label: ACTION_WORD[a], onSelect: () => act(a, c) }))}
                  />
                )}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <NoMatch words="No content matches these filters." onClear={() => setFilters(NO_AUTHORITY_FILTERS)} />
          )}
        </div>
      )}

      {(adding || editing) && (
        <ContentDialog
          key={dialog.id}
          rows={rows}
          editing={editing}
          onClose={dialog.close}
          onSubmit={(form) => {
            if (editing) {
              const next = withEditedContent(store, editing.id, form, Date.now(), live);
              if (!next || !change(() => next, `“${form.question.trim()}” updated.`)) return false;
            } else {
              const made = withNewContent(store, form, Date.now(), live);
              if (!made || !update(() => made.store)) return false;
              setPublished(made.content.question);
            }
            dialog.close();
            return true;
          }}
        />
      )}
      <PublishedDialog question={published} onClose={() => setPublished(null)} />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete Content?"
        confirmLabel="Yes, Delete"
        icon={Delete02Icon}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const c = deleting;
          setDeleting(null);
          if (c) change((s) => withoutContent(s, c.id), `“${c.question}” deleted.`);
        }}
      >
        Are you sure you want to delete this content from your authority content list? If you delete it now, it will be permanently deleted from your authority content list.
      </ConfirmDialog>
    </>
  );
}

/** "Content Published" (frame 11): the panel's small dialog with its one button. */
function PublishedDialog({ question, onClose }: { question: string | null; onClose: () => void }) {
  const okRef = React.useRef<HTMLButtonElement>(null);
  const bodyId = React.useId();
  return (
    <ModalFrame
      open={question !== null}
      onClose={onClose}
      title="Content Published"
      size="xs"
      icon={<IntentBadge tone="primary" icon={CloudUploadIcon} />}
      bodyContinuesHeader
      describedBy={bodyId}
      initialFocus={okRef}
      footer={
        <Button ref={okRef} type="button" hierarchy="primary" size="md" className={`ml-auto ${TAP}`} onClick={onClose}>
          Ok
        </Button>
      }
    >
      <p id={bodyId} className="m-0 text-md leading-md text-text-secondary [overflow-wrap:anywhere]">
        {`“${question}” authority content was successfully published.`}
      </p>
    </ModalFrame>
  );
}

/** The Figma's loading frame: the toolbar, then rows of shimmer. */
function Loading() {
  return (
    <>
      <PageHeader title={AUTHORITY_TITLE} meta={META} />
      <div className="flex flex-col gap-8">
        <div aria-hidden className="flex items-center justify-between gap-6">
          <Skeleton className="h-[36px] w-full max-w-[256px] rounded-lg" />
          <Skeleton className="h-[36px] w-48 rounded-lg" />
        </div>
        <Divider />
        <Rows label="Loading the content" />
      </div>
    </>
  );
}
