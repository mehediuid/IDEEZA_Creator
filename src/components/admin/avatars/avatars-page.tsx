"use client";

// Avatars (Figma Super Admin V2 › "Avatars", 601:191644: the table 601:10449, blank 1453:86019, loading
// 599:96215, filters 601:11872 / 601:13303, Add New Avatar 601:14762 … 601:187035, the ⋮ menu 601:188273,
// View 601:189351, Delete 601:190492), drawn as the Figma with the panel's own parts.
// - Header: "Avatars" and the panel's "Sample avatars" badge.
// - Toolbar, one row: search "Search" at the left; "Category" ▾ (All · Male · Female · Others), "User Type" ▾
//   (All · User · Technician · Super Technician · Manufacturer · Admin · Super Admin · Freelancer) and "Add
//   New" (the page's one brand fill) at the right; a hairline under it.
// - Table (freelance DataTable): Picture (the picture and its name: the file's name without its extension,
//   since the Figma's dialog has no name field) · User Type · Category · Visibility (the DS Toggle) · ⋮ View ·
//   Delete (no Edit, as the Figma). 14 a page.
// - View: the picture large in a DS ModalFrame (its name as the dialog's title, as a dialog must have one).
//   Delete asks first (DS ConfirmDialog, the Figma's words with "Are Your sure" fixed); Visibility, Add and
//   Delete say themselves in a toast with Undo.
// - States: DS Skeleton rows while this browser is read; nothing at all = DS StateCard with the Figma's empty
//   words filled in and a secondary Add New; nothing matching = the line with Clear filters.

import * as React from "react";
import { Delete02Icon, MoreVerticalIcon, PlusSignIcon, SmileIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import {
  Avatar as AvatarPicture,
  Badge,
  Button,
  ConfirmDialog,
  Divider,
  IconButton,
  Menu,
  ModalFrame,
  Page,
  PageHeader,
  SearchInput,
  Skeleton,
  StateCard,
  Toggle,
  type MenuItem,
} from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import {
  AVATAR_TYPES,
  AVATAR_TYPE_WORD,
  CATEGORIES,
  CATEGORY_WORD,
  EMPTY_AVATARS,
  NO_AVATAR_FILTERS,
  addAvatarOf,
  avatarsOf,
  filterAvatars,
  withVisible,
  withoutAvatar,
  type Avatar,
  type AvatarCategory,
  type AvatarFilters,
  type AvatarType,
  type AvatarsStore,
} from "@/lib/admin/avatars";
import { NoMatch, Rows, TAP, useParamInAddress, usePagedBy } from "@/components/admin/nft/nft-parts";
import { AddAvatarDialog } from "./add-avatar-dialog";
import { useAvatarsStore } from "./use-avatars";

const TITLE = "Avatars";
const META = <Badge tone="neutral">Sample avatars</Badge>;
/** The Figma's rows a page. */
const PAGE_SIZE = 14;
const FULL = "This browser's storage is full, so that wasn't saved.";

export function AvatarsPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Avatars />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function AddButton({ onClick, hierarchy = "primary" }: { onClick: () => void; hierarchy?: "primary" | "secondary" }) {
  return (
    <Button type="button" hierarchy={hierarchy} size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={onClick}>
      Add New
    </Button>
  );
}

const initialsOf = (name: string) =>
  name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "A";

function Avatars() {
  const toast = usePostToast();
  const { store, update, restore } = useAvatarsStore();
  const dialog = useParamInAddress("avatar");
  const [filters, setFilters] = React.useState<AvatarFilters>(NO_AVATAR_FILTERS);
  const [asking, setAsking] = React.useState<Avatar | null>(null);

  const list = React.useMemo(() => (store ? avatarsOf(store) : null), [store]);
  const shown = React.useMemo(() => (list ? filterAvatars(list, filters) : []), [list, filters]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(shown, `${filters.q}|${filters.category}|${filters.type}`, PAGE_SIZE);

  if (!store || !list) return <Loading />;

  const adding = dialog.id === "new";
  const viewing = dialog.id && !adding ? (list.find((a) => a.id === dialog.id) ?? null) : null;

  /** Changes the record, says so with Undo (the record put back as it was). */
  const change = (next: (x: AvatarsStore) => AvatarsStore, words: string) => {
    const before = store ?? EMPTY_AVATARS;
    if (!update(next)) {
      toast(FULL);
      return false;
    }
    toast(words, () => restore(before));
    return true;
  };

  const columns: readonly Column<Avatar>[] = [
    {
      key: "picture",
      label: "Picture",
      cell: (a) => (
        <span className="flex min-w-[180px] items-center gap-4">
          <AvatarPicture src={a.src} initials={initialsOf(a.name)} size="md" label={`${a.name}'s picture`} />
          <span className="min-w-0 break-words text-sm leading-sm text-text-primary">{a.name}</span>
        </span>
      ),
    },
    { key: "type", label: "User Type", cell: (a) => <span className="whitespace-nowrap text-text-secondary">{AVATAR_TYPE_WORD[a.type]}</span> },
    { key: "category", label: "Category", cell: (a) => <span className="text-text-secondary">{CATEGORY_WORD[a.category]}</span> },
    {
      key: "visibility",
      label: "Visibility",
      cell: (a) => (
        <Toggle
          checked={a.visible}
          aria-label={`Show ${a.name} in the avatar list`}
          onChange={() => change((x) => withVisible(x, a.id, !a.visible), a.visible ? `${a.name} is hidden.` : `${a.name} is visible.`)}
        />
      ),
    },
  ];

  const menuOf = (a: Avatar) => {
    const items: MenuItem[] = [
      { id: "view", label: "View", onSelect: () => dialog.open(a.id) },
      { id: "delete", label: "Delete", danger: true, onSelect: () => setAsking(a) },
    ];
    return <RowMenu label={`Manage ${a.name}`} items={items} />;
  };

  return (
    <>
      <PageHeader title={TITLE} meta={META} />
      {list.length === 0 ? (
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={SmileIcon} size={32} />}
            title="No avatars found"
            body="Please create a new avatar."
            action={<AddButton hierarchy="secondary" onClick={() => dialog.open("new")} />}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <Toolbar filters={filters} onFilters={setFilters} add={<AddButton onClick={() => dialog.open("new")} />} />
          {shown.length > 0 ? (
            <>
              <DataTable<Avatar> caption="Avatars" columns={columns} rows={pageRows} rowKey={(a) => a.id} menuOf={menuOf} />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <NoMatch words={noMatchWords(filters)} onClear={() => setFilters(NO_AVATAR_FILTERS)} />
          )}
        </div>
      )}

      {adding && (
        <AddAvatarDialog
          onClose={dialog.close}
          onAdd={(form) => {
            const r = addAvatarOf(store, form, Date.now());
            if (!r) return false;
            const ok = change(() => r.store, `${r.avatar.name} added.`);
            if (ok) dialog.close();
            return ok;
          }}
        />
      )}
      {viewing && (
        <ModalFrame open onClose={dialog.close} title={viewing.name} size="md" sheet>
          {/* eslint-disable-next-line @next/next/no-img-element -- a picture kept in this browser or on the site, at its own size */}
          <img
            src={viewing.src}
            alt={`${viewing.name}, an avatar for ${AVATAR_TYPE_WORD[viewing.type]}`}
            className="mx-auto block aspect-square w-full rounded-2xl bg-bg-subtle object-cover"
          />
        </ModalFrame>
      )}
      <ConfirmDialog
        open={!!asking}
        title="Delete Avatar"
        confirmLabel="Yes, Delete"
        icon={Delete02Icon}
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          const a = asking;
          setAsking(null);
          if (a) change((x) => withoutAvatar(x, a.id), `${a.name} deleted.`);
        }}
      >
        Are you sure you want to delete this avatar from your avatar feed? If you delete this now, it will be permanently deleted from your feed.
      </ConfirmDialog>
    </>
  );
}

function noMatchWords(f: AvatarFilters): string {
  const q = f.q.trim();
  return `No avatars${q ? ` called “${q}”` : ""}${f.category !== "all" ? ` in the ${CATEGORY_WORD[f.category]} category` : ""}${f.type !== "all" ? ` for ${AVATAR_TYPE_WORD[f.type]}` : ""}.`;
}

// ── Search and the two filters ───────────────────────────────────────────────

const CATEGORY_OF = new Map(CATEGORIES.map((c) => [CATEGORY_WORD[c], c] as const));
const TYPE_OF = new Map(AVATAR_TYPES.map((t) => [AVATAR_TYPE_WORD[t], t] as const));

function Toolbar({ filters, onFilters, add }: { filters: AvatarFilters; onFilters: (f: AvatarFilters) => void; add: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
        <SearchInput
          value={filters.q}
          onValueChange={(q) => onFilters({ ...filters, q })}
          onClear={() => onFilters({ ...filters, q: "" })}
          placeholder="Search"
          aria-label="Search the avatars by name"
          containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
        />
        <div className="flex flex-wrap items-center gap-4">
          <FilterMenu
            name="Category"
            mode="one"
            anyLabel="All"
            options={CATEGORIES.map((c) => CATEGORY_WORD[c])}
            value={filters.category === "all" ? null : CATEGORY_WORD[filters.category]}
            onChange={(v) => onFilters({ ...filters, category: ((v ? CATEGORY_OF.get(v) : undefined) ?? "all") as AvatarCategory | "all" })}
            pickedLabel={(v) => `Category · ${v}`}
          />
          <FilterMenu
            name="User Type"
            mode="one"
            anyLabel="All"
            options={AVATAR_TYPES.map((t) => AVATAR_TYPE_WORD[t])}
            value={filters.type === "all" ? null : AVATAR_TYPE_WORD[filters.type]}
            onChange={(v) => onFilters({ ...filters, type: ((v ? TYPE_OF.get(v) : undefined) ?? "all") as AvatarType | "all" })}
            pickedLabel={(v) => `User Type · ${v}`}
          />
          {add}
        </div>
      </div>
      <Divider />
    </div>
  );
}

/** The row's ⋮: the DS Menu on a DS IconButton, above the row's link. */
function RowMenu({ label, items }: { label: string; items: MenuItem[] }) {
  return (
    <Menu
      label={label}
      align="end"
      items={items}
      trigger={(props) => (
        <IconButton {...props} hierarchy="ghost" size="sm" aria-label={label} className="relative z-sticky" icon={<Icon icon={MoreVerticalIcon} size={20} />} />
      )}
    />
  );
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={META} />
      <div aria-busy="true" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[36px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[360px] rounded-lg" />
        </div>
        <Rows label="Loading the avatars" />
      </div>
    </>
  );
}
