"use client";

// Users › User Management (Figma Super Admin V2 › User Management flow, 1003:17582), every frame in
// the panel's own parts — laid out as Freelance › Job Posts is: the page header with its one main
// action (Invite user), search and the filters, one table (freelance DataTable, the Contributors
// table's ⋮ menu on each row), 10 a page; while this browser is read, the Figma's loading rows
// (DS Skeleton); no one at all, the DS state card with Invite user; nobody matching, the Job Posts line.
//
// A row opens User details (?user=<id> in the address, so Back closes it); its ⋮ menu has View
// details, Remove account and Deactivate / Reactivate account, as the Figma's menus do; a removed
// account in its 30 days has Restore account, an invitation nobody took up Cancel invitation.
// Every change says so in the toast, with Undo. Prototype only: the people are samples and what you
// do is kept in this browser (lib/admin/user-management.ts).

import * as React from "react";
import { tilesOf } from "@/lib/admin/dashboard-data";
import { sampleWords } from "@/lib/admin/words";
import { useBlogCountSources } from "../blog/use-blog-count";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CheckmarkBadge01Icon, MoreVerticalIcon, PlusSignIcon, UserMultipleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Badge, Button, ConfirmDialog, Page, PageHeader, SearchInput, SelectMenu, Skeleton, StateCard, Menu, type MenuItem } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import {
  NO_FILTERS,
  PLANS,
  STATUS_WORD,
  USER_TYPES,
  actionsOf,
  changeFor,
  dayWords,
  filterUsers,
  inviteOf,
  removalFor,
  usersOf,
  type AdminUser,
  type Filters,
  type PlanName,
  type UserAction,
  type UserStatus,
  type UserType,
} from "@/lib/admin/user-management";
import { useToday } from "../dashboard/period";
import { useAdminUsers } from "./use-admin-users";
import { InviteUserDialog, RemoveUserDialog, StatusCell, UserDetailsDialog, statusWordOf } from "./user-dialogs";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

export function UserManagementPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Management />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── The table ────────────────────────────────────────────────────────────────

const DASH = <span className="text-text-secondary">—</span>;

function NameCell({ u }: { u: AdminUser }) {
  return (
    <AvatarLabelGroup
      initials={u.initials}
      color={u.color}
      supporting={u.email}
      name={
        <span className="inline-flex items-center gap-3">
          <span className="truncate">{u.name}</span>
          {u.verified && (
            <span className="inline-flex shrink-0 text-[color:var(--color-icon-success)]">
              <Icon icon={CheckmarkBadge01Icon} size={16} />
              <span className="sr-only">, identity verified</span>
            </span>
          )}
        </span>
      }
      className="max-w-[280px]"
    />
  );
}

const COLUMNS: readonly Column<AdminUser>[] = [
  { key: "name", label: "Name", cell: (u) => <NameCell u={u} /> },
  { key: "designation", label: "Designation", cell: (u) => (u.designation ? <span className="line-clamp-2 min-w-[96px] max-w-[200px]">{u.designation}</span> : DASH) },
  { key: "type", label: "User type", cell: (u) => u.type, hideStacked: true },
  { key: "plan", label: "Package plan", cell: (u) => <Badge tone="neutral">{u.plan}</Badge> },
  { key: "products", label: "Created products", numeric: true, cell: (u) => (u.joined ? u.products.toLocaleString("en-US") : DASH) },
  { key: "projects", label: "Created projects", numeric: true, cell: (u) => (u.joined ? u.projects.toLocaleString("en-US") : DASH), hideStacked: true },
  { key: "joined", label: "Joining date", cell: (u) => (u.joined ? <span className="whitespace-nowrap">{dayWords(u.joined)}</span> : DASH) },
  { key: "status", label: "Status", cell: (u) => <StatusCell u={u} /> },
];

const ACTION_WORD: Record<UserAction, string> = {
  details: "View details",
  remove: "Remove account",
  deactivate: "Deactivate account",
  reactivate: "Reactivate account",
  restore: "Restore account",
  cancelInvite: "Cancel invitation",
};

function RowMenu({ u, onAction }: { u: AdminUser; onAction: (a: UserAction) => void }) {
  const items: MenuItem[] = actionsOf(u).map((a) => ({
    id: a,
    label: ACTION_WORD[a],
    danger: a === "remove" || a === "cancelInvite",
    onSelect: () => onAction(a),
  }));
  return (
    <Menu
      label={`Manage ${u.name}`}
      items={items}
      align="end"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`More for ${u.name}`}
          className="inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

// ── The page ─────────────────────────────────────────────────────────────────

type Dialog = { kind: "invite" } | { kind: Exclude<UserAction, "details">; id: string };

function InviteButton({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" hierarchy="primary" size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={onClick}>
      Invite user
    </Button>
  );
}

/** ?user=<id> opens User details. A row's link pushes it (Back closes it); closing goes back when this
 *  page opened it, else drops it in place (a link that arrived with it). */
function useUserInAddress() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const id = search.get("user");
  // Once the page has been seen without ?user=, a ?user= that follows was pushed from here.
  const [seenWithout, setSeenWithout] = React.useState(!id);
  if (!id && !seenWithout) setSeenWithout(true);
  const openedHere = !!id && seenWithout;
  const hrefWith = React.useCallback(
    (userId: string | null) => {
      const sp = new URLSearchParams(search.toString());
      if (userId) sp.set("user", userId);
      else sp.delete("user");
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, search],
  );
  return {
    id,
    hrefWith,
    open: (userId: string) => router.push(hrefWith(userId), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith(null), { scroll: false })),
  };
}

function Management() {
  const today = useToday();
  const { store, setChange, addInvite } = useAdminUsers();
  const toast = usePostToast();
  const address = useUserInAddress();
  const [filters, setFilters] = React.useState<Filters>(NO_FILTERS);
  const [dialog, setDialog] = React.useState<Dialog | null>(null);

  const blogs = useBlogCountSources();
  const rows = React.useMemo(() => (today && store && blogs ? usersOf(store, today, blogs) : []), [today, store, blogs]);
  const shown = React.useMemo(() => filterUsers(rows, filters), [rows, filters]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${filters.q}|${filters.plan}|${filters.status}|${filters.type}`);

  const openInvite = () => setDialog({ kind: "invite" });

  if (!today || !store || !blogs) return <Loading />;

  // The accounts, not the invitations, of everyone with one.
  const sample = sampleWords(rows.filter((u) => u.status !== "invited").length, "users", tilesOf(today).users.value);
  const header = <PageHeader title="User Management" meta={<Badge tone="neutral">{sample}</Badge>} actions={<InviteButton onClick={openInvite} />} />;

  const byId = (id: string) => rows.find((u) => u.id === id) ?? null;
  const target = dialog && dialog.kind !== "invite" ? byId(dialog.id) : null;
  const details = address.id ? byId(address.id) : null;
  const first = (u: AdminUser) => u.name.split(/\s+/)[0];

  /** Write a change, say so, and offer Undo (the row's change as it was). */
  const apply = (u: AdminUser, next: Parameters<typeof setChange>[1], words: string) => {
    const before = store.changes[u.id] ?? null;
    if (!setChange(u.id, next)) {
      toast("This browser's storage is full, so the change wasn't saved.");
      return false;
    }
    setDialog(null);
    toast(words, () => setChange(u.id, before));
    return true;
  };

  const onAction = (u: AdminUser, a: UserAction) => {
    if (a === "details") address.open(u.id);
    else setDialog({ kind: a, id: u.id });
  };

  const confirmFor = (u: AdminUser, kind: "deactivate" | "reactivate" | "restore" | "cancelInvite") => {
    const change = changeFor(u, kind);
    const done = () => {
      if (!change) return setDialog(null);
      const words = {
        deactivate: `${u.name}'s account is deactivated.`,
        reactivate: `${u.name}'s account is active again.`,
        restore: `${u.name}'s account is restored.`,
        cancelInvite: `The invitation to ${u.email} is cancelled.`,
      }[kind];
      apply(u, change, words);
    };
    const text = {
      deactivate: {
        title: "Deactivate account",
        body: `Are you sure you want to deactivate ${u.name}'s account? ${first(u)} loses access to IDEEZA at once. You can reactivate it any time.`,
        confirm: "Deactivate",
        tone: "primary" as const,
      },
      reactivate: {
        title: "Reactivate account",
        body: `Are you sure you want to reactivate ${u.name}'s account? It was deactivated. ${first(u)} gets full access back, with every permission and setting they had.`,
        confirm: "Reactivate",
        tone: "primary" as const,
      },
      restore: {
        title: "Restore account",
        body: `Restore ${u.name}'s account? It comes back ${u.removal?.before === "inactive" ? "deactivated, as it was" : "as it was"}, and it won't be deleted on ${u.removal ? dayWords(u.removal.purgeOn) : "its last day"}.`,
        confirm: "Restore",
        tone: "primary" as const,
      },
      cancelInvite: {
        title: "Cancel invitation",
        body: `Cancel the invitation to ${u.email}? Its link stops working, and ${first(u)} won't be able to join with it.`,
        confirm: "Cancel invitation",
        tone: "danger" as const,
      },
    }[kind];
    return (
      <ConfirmDialog
        open
        title={text.title}
        confirmLabel={text.confirm}
        cancelLabel={kind === "cancelInvite" ? "Keep it" : "Cancel"}
        tone={text.tone}
        onConfirm={done}
        onCancel={() => setDialog(null)}
      >
        {text.body}
      </ConfirmDialog>
    );
  };

  const filtered = filters.q.trim() !== "" || filters.plan !== "all" || filters.status !== "all" || filters.type !== "all";

  return (
    <>
      {rows.length === 0 ? (
        <>
          <PageHeader title="User Management" meta={<Badge tone="neutral">Sample users</Badge>} />
          <div className="flex justify-center py-32">
            <StateCard
              tone="empty"
              icon={<Icon icon={UserMultipleIcon} size={32} />}
              title="No users yet"
              body="Invite someone to IDEEZA. Everyone who joins shows here."
              action={<InviteButton onClick={openInvite} />}
            />
          </div>
        </>
      ) : (
        <>
          {header}
          <div className="flex flex-col gap-8">
            <Toolbar filters={filters} onFilters={setFilters} />
            {shown.length > 0 ? (
              <>
                <DataTable<AdminUser>
                  caption="Users"
                  columns={COLUMNS}
                  rows={pageRows}
                  rowKey={(u) => u.id}
                  hrefOf={(u) => address.hrefWith(u.id)}
                  linkScroll={false}
                  rowLabel={(u) => `${u.name}, ${statusWordOf(u)}, open details`}
                  menuOf={(u) => <RowMenu u={u} onAction={(a) => onAction(u, a)} />}
                />
                <Pager page={page} pageCount={pageCount} onChange={setPage} />
              </>
            ) : (
              <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
                <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
                {filtered && (
                  <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_FILTERS)}>
                    Show all users
                  </Button>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {dialog?.kind === "invite" && (
        <InviteUserDialog
          rows={rows}
          today={today}
          onClose={() => setDialog(null)}
          onInvite={(form) => {
            const invite = inviteOf(form, `inv_${Date.now().toString(36)}`, today);
            if (!invite || !addInvite(invite)) return false;
            setDialog(null);
            setFilters(NO_FILTERS);
            toast(`Invitation sent to ${invite.email}.`);
            return true;
          }}
        />
      )}
      {target && dialog?.kind === "remove" && (
        <RemoveUserDialog
          u={target}
          today={today}
          onClose={() => setDialog(null)}
          onRemove={(reasons, other) => {
            const change = removalFor(target, reasons, other, today);
            if (!change) return true;
            return apply(target, change, `${target.name}'s account is removed. It is deleted for good in 30 days unless you restore it.`);
          }}
        />
      )}
      {target && (dialog?.kind === "deactivate" || dialog?.kind === "reactivate" || dialog?.kind === "restore" || dialog?.kind === "cancelInvite") &&
        confirmFor(target, dialog.kind)}
      {details && <UserDetailsDialog u={details} onClose={address.close} />}
    </>
  );
}

function noMatchWords(f: Filters): string {
  const q = f.q.trim();
  const parts = [
    f.plan !== "all" ? `on ${f.plan}` : null,
    f.status !== "all" ? `with the status ${STATUS_WORD[f.status]}` : null,
    f.type !== "all" ? `of the type ${f.type}` : null,
  ].filter(Boolean);
  if (q) return `No users match “${q}”${parts.length ? ` ${parts.join(", ")}` : ""}.`;
  return `No users ${parts.join(", ")}.`;
}

// ── Search and the filters ───────────────────────────────────────────────────

const PLAN_FILTER = [{ value: "all", label: "All plans" }, ...PLANS.map((p) => ({ value: p, label: p }))] as { value: PlanName | "all"; label: string }[];
const STATUS_FILTER = [
  { value: "all", label: "All statuses" },
  ...(["active", "inactive", "invited", "removed"] as const).map((s) => ({ value: s, label: STATUS_WORD[s] })),
] as { value: UserStatus | "all"; label: string }[];
const TYPE_FILTER = [{ value: "all", label: "All user types" }, ...USER_TYPES.map((t) => ({ value: t, label: t }))] as { value: UserType | "all"; label: string }[];

function Toolbar({ filters, onFilters }: { filters: Filters; onFilters: (f: Filters) => void }) {
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => onFilters({ ...filters, [k]: v });
  return (
    // Search on the left, the three menus on the right (as ListToolbar lays out search and Status);
    // narrower, the menus take their own row under the search.
    <div className="flex flex-wrap items-center justify-between gap-6">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search by name or email"
        aria-label="Search by name or email"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="grid w-full grid-cols-2 gap-4 [&>*:nth-child(3)]:col-span-2 [@container(min-width:560px)]:grid-cols-3 [@container(min-width:560px)]:[&>*:nth-child(3)]:col-span-1 [@container(min-width:1080px)]:flex [@container(min-width:1080px)]:w-auto">
        <SelectMenu<PlanName | "all"> value={filters.plan} onChange={(v) => set("plan", v)} options={PLAN_FILTER} placeholder="Plan" ariaLabel="Plan" className="[@container(min-width:1080px)]:w-[168px]" />
        <SelectMenu<UserStatus | "all"> value={filters.status} onChange={(v) => set("status", v)} options={STATUS_FILTER} placeholder="Status" ariaLabel="Status" className="[@container(min-width:1080px)]:w-[184px]" />
        <SelectMenu<UserType | "all"> value={filters.type} onChange={(v) => set("type", v)} options={TYPE_FILTER} placeholder="User type" ariaLabel="User type" className="[@container(min-width:1080px)]:w-[184px]" />
      </div>
    </div>
  );
}

// ── Loading (the Figma's loading frame) ──────────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader title="User Management" meta={<Badge tone="neutral">Sample users</Badge>} />
      <div aria-busy="true" aria-label="Loading users" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[560px] rounded-lg" />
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

