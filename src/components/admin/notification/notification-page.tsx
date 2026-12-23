"use client";

// Notification (Figma Super Admin V2 › "Notification", 565:74166: the list 560:16840, empty 1457:261864,
// loading 565:39641, filters 560:57127 / 560:58920, row menu 564:24439, Send New Notification 560:60081 …
// 638:10285), drawn as the Figma with the panel's own parts.
// - Header: "Manage Notification" and the panel's "Sample notifications" badge.
// - Toolbar, one row: search "Search by Notification" at the left; "Group type" ▾ (who it goes to),
//   "Select Type" ▾ (its type) and "Add New" (the page's one brand fill) at the right; a hairline under it.
//   The Figma's "Subject" chip is left out: the Figma draws no menu for it and hides it in 9 of 11 frames.
// - Table (freelance DataTable): Subject · Description (one line) · User type · Type · ⋮ Edit · Delete. A row
//   opens Edit (?notification=<id>); Add New opens ?notification=new. 15 a page, as the Figma.
// - States: DS Skeleton rows while this browser is read; nothing at all = DS StateCard with the Figma's
//   empty words filled in and a secondary Add New; nothing matching = the line with Clear filters. Send,
//   Save and Delete (asked first: DS ConfirmDialog) say themselves in a toast with Undo.
// A notification to User or All reaches the creators' bell (lib/notifications/sources.ts adminNotices).

import * as React from "react";
import { Delete02Icon, MoreVerticalIcon, Notification01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, ConfirmDialog, Divider, IconButton, Menu, Page, PageHeader, SearchInput, Skeleton, StateCard, type MenuItem } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import {
  AUDIENCES,
  AUDIENCE_WORD,
  EMPTY_FORM,
  EMPTY_NOTIFICATIONS,
  NO_FILTERS,
  editOf,
  filterNotifications,
  formOf,
  notificationsOf,
  reachesCreators,
  sendOf,
  typeNameOf,
  typesOf,
  withType,
  withoutNotification,
  type AdminNotification,
  type Audience,
  type NotificationFilters,
  type NotificationForm,
  type NotificationStore,
} from "@/lib/admin/notification";
import { useNow } from "@/components/admin/members/use-members";
import { NoMatch, Rows, TAP, useParamInAddress, usePagedBy } from "@/components/admin/nft/nft-parts";
import { NotificationDialog } from "./notification-dialog";
import { useNotificationStore } from "./use-notification";

const TITLE = "Manage Notification";
const META = <Badge tone="neutral">Sample notifications</Badge>;
/** The Figma's rows a page. */
const PAGE_SIZE = 15;
const FULL = "This browser's storage is full, so that wasn't saved.";

export function NotificationPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Notifications />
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

function Notifications() {
  const toast = usePostToast();
  const now = useNow();
  const { store, update, restore } = useNotificationStore();
  const dialog = useParamInAddress("notification");
  const [filters, setFilters] = React.useState<NotificationFilters>(NO_FILTERS);
  const [asking, setAsking] = React.useState<AdminNotification | null>(null);

  const s = store ?? EMPTY_NOTIFICATIONS;
  const types = React.useMemo(() => typesOf(s), [s]);
  const list = React.useMemo(() => (store && now ? notificationsOf(store, now) : null), [store, now]);
  const shown = React.useMemo(() => (list ? filterNotifications(list, filters) : []), [list, filters]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(shown, `${filters.q}|${filters.audience}|${filters.type}`, PAGE_SIZE);

  if (!store || !list) return <Loading />;

  const editing = dialog.id && dialog.id !== "new" ? (list.find((n) => n.id === dialog.id) ?? null) : null;
  const sending = dialog.id === "new";

  /** Changes the record, says so with Undo (the record put back as it was). */
  const change = (next: (x: NotificationStore) => NotificationStore, words: string) => {
    const before = store;
    if (!update(next)) {
      toast(FULL);
      return false;
    }
    toast(words, () => restore(before));
    return true;
  };

  const columns: readonly Column<AdminNotification>[] = [
    { key: "subject", label: "Subject", cell: (n) => <span className="line-clamp-2 min-w-[160px] max-w-[260px]">{n.subject}</span> },
    {
      key: "description",
      label: "Description",
      cell: (n) => <span className="block max-w-[min(280px,45vw)] truncate">{n.description || "No description"}</span>,
    },
    { key: "audience", label: "User type", cell: (n) => <span className="whitespace-nowrap">{AUDIENCE_WORD[n.audience]}</span> },
    { key: "type", label: "Type", cell: (n) => <span className="whitespace-nowrap text-text-secondary">{typeNameOf(types, n.type)}</span> },
  ];

  const menuOf = (n: AdminNotification) => {
    const items: MenuItem[] = [
      { id: "edit", label: "Edit", onSelect: () => dialog.open(n.id) },
      { id: "delete", label: "Delete", danger: true, onSelect: () => setAsking(n) },
    ];
    return <RowMenu label={`Manage “${n.subject}”`} items={items} />;
  };

  const addType = (name: string): string | null => {
    const r = withType(store, name);
    if (!r) return null;
    if (!update(() => r.store)) {
      toast(FULL);
      return null;
    }
    return r.type.id;
  };

  const audienceWords = (a: Audience) => (a === "all" ? "everyone" : `every ${AUDIENCE_WORD[a]}`);

  return (
    <>
      <PageHeader title={TITLE} meta={META} />
      {list.length === 0 ? (
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={Notification01Icon} size={32} />}
            title="No notifications found"
            body="Please create a new notification."
            action={<AddButton hierarchy="secondary" onClick={() => dialog.open("new")} />}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <Toolbar
            filters={filters}
            onFilters={setFilters}
            typeNames={types.map((t) => t.name)}
            typeIdOf={(name) => types.find((t) => t.name === name)?.id ?? "all"}
            typeName={(tid) => typeNameOf(types, tid)}
            add={<AddButton onClick={() => dialog.open("new")} />}
          />
          {shown.length > 0 ? (
            <>
              <DataTable<AdminNotification>
                caption="Notifications IDEEZA sent"
                columns={columns}
                rows={pageRows}
                rowKey={(n) => n.id}
                hrefOf={(n) => dialog.hrefWith(n.id)}
                linkScroll={false}
                rowLabel={(n) => `${n.subject}, to ${AUDIENCE_WORD[n.audience]}, ${typeNameOf(types, n.type)}, edit it`}
                menuOf={menuOf}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <NoMatch words={noMatchWords(filters, (tid) => typeNameOf(types, tid))} onClear={() => setFilters(NO_FILTERS)} />
          )}
        </div>
      )}

      {(sending || editing) && (
        <NotificationDialog
          key={dialog.id ?? "none"}
          mode={sending ? "send" : "edit"}
          initial={editing ? formOf(editing) : EMPTY_FORM}
          types={types}
          onAddType={addType}
          onClose={dialog.close}
          onSubmit={(form: NotificationForm) => {
            if (sending) {
              const r = sendOf(store, form, Date.now());
              if (!r) return false;
              const ok = change(
                () => r.store,
                reachesCreators(r.sent.audience)
                  ? `Sent to ${audienceWords(r.sent.audience)}. Creators see it in their notifications.`
                  : `Sent to ${audienceWords(r.sent.audience)}.`,
              );
              if (ok) dialog.close();
              return ok;
            }
            if (!editing) return false;
            const next = editOf(store, editing.id, form, Date.now());
            if (!next) return false;
            const ok = change(() => next, "Notification updated. People see the new words.");
            if (ok) dialog.close();
            return ok;
          }}
        />
      )}
      <ConfirmDialog
        open={!!asking}
        title="Delete Notification"
        confirmLabel="Yes, Delete"
        icon={Delete02Icon}
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          const n = asking;
          setAsking(null);
          if (n) change((x) => withoutNotification(x, n.id), "Notification deleted.");
        }}
      >
        {asking ? `Are you sure you want to delete “${asking.subject}”? It leaves this list and the notifications of everyone it was sent to.` : ""}
      </ConfirmDialog>
    </>
  );
}

function noMatchWords(f: NotificationFilters, typeName: (id: string) => string): string {
  const q = f.q.trim();
  const parts = [f.audience !== "all" ? `sent to ${AUDIENCE_WORD[f.audience]}` : null, f.type !== "all" ? `of the type ${typeName(f.type)}` : null].filter(
    Boolean,
  );
  if (q) return `No notifications match “${q}”${parts.length ? ` ${parts.join(", ")}` : ""}.`;
  return `No notifications ${parts.join(", ")}.`;
}

// ── Search and the two filters ───────────────────────────────────────────────

const AUDIENCE_OF = new Map(AUDIENCES.map((a) => [AUDIENCE_WORD[a], a] as const));

function Toolbar({
  filters,
  onFilters,
  typeNames,
  typeIdOf,
  typeName,
  add,
}: {
  filters: NotificationFilters;
  onFilters: (f: NotificationFilters) => void;
  typeNames: string[];
  typeIdOf: (name: string) => string;
  typeName: (id: string) => string;
  add?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
        <SearchInput
          value={filters.q}
          onValueChange={(q) => onFilters({ ...filters, q })}
          onClear={() => onFilters({ ...filters, q: "" })}
          placeholder="Search by Notification"
          aria-label="Search the notifications by subject or description"
          containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[256px]"
        />
        <div className="flex flex-wrap items-center gap-4">
          <FilterMenu
            name="Group type"
            mode="one"
            anyLabel="All"
            // "All" is the filter's own first row; a notice sent to All isn't one group's.
            options={AUDIENCES.filter((a) => a !== "all").map((a) => AUDIENCE_WORD[a])}
            value={filters.audience === "all" ? null : AUDIENCE_WORD[filters.audience]}
            onChange={(v) => onFilters({ ...filters, audience: (v ? AUDIENCE_OF.get(v) : undefined) ?? "all" })}
            pickedLabel={(v) => `Group type · ${v}`}
          />
          <FilterMenu
            name="Select Type"
            mode="one"
            anyLabel="All"
            options={typeNames}
            value={filters.type === "all" ? null : typeName(filters.type)}
            onChange={(v) => onFilters({ ...filters, type: v ? typeIdOf(v) : "all" })}
            pickedLabel={(v) => `Type · ${v}`}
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

// ── Loading ──────────────────────────────────────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={META} />
      <div aria-busy="true" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[36px] w-full max-w-[256px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[420px] rounded-lg" />
        </div>
        <Rows label="Loading the notifications" />
      </div>
    </>
  );
}
