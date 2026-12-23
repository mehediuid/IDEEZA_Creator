"use client";

// Service Provider › Service Providers (Figma Super Admin V2 › Service Providers, 1068:53344), every
// frame in the panel's own parts — laid out as User Management is: the page header with its one main
// action (Invite provider), search and the Figma's three filters (Status, Rating, User type: the
// Reports page's FilterMenu chips), one table (the freelance DataTable with the ⋮ menu on each row), 10
// a page; while this browser is read, the Figma's loading rows (DS Skeleton); no one at all, the DS
// state card with Invite provider; nobody matching, the Job Posts line.
//
// A row opens Service provider details (?provider=<id>, so Back closes it). The ⋮ menus are the
// Figma's: an Active or Reopened account has View details · Suspend account · Message · Close account,
// a Suspended one View details · Reopen account · Message, an application View details · Approve ·
// Reject; a closed account in its month can be reopened, an invitation cancelled. Close account is the
// Figma's two Remove steps; Suspend, Reopen, Reject and Cancel invitation are the DS ConfirmDialog;
// Approve is one tap. Every change says so in the toast, with Undo. Message opens the admin's Messages
// with them. Prototype only: lib/admin/service-providers.ts.

import * as React from "react";
import { peopleBy } from "@/lib/admin/dashboard-data";
import { sampleWords } from "@/lib/admin/words";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MoreVerticalIcon, PlusSignIcon, UserGroupIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, ConfirmDialog, Menu, Page, PageHeader, SearchInput, Skeleton, StateCard, type MenuItem } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import {
  ACTION_WORD,
  NO_PROVIDER_FILTERS,
  RATING_STEPS,
  RATING_WORD,
  STATUSES,
  STATUS_WORD,
  USER_TYPES,
  actionsOf,
  changeFor,
  closureFor,
  dayWords,
  filterProviders,
  inviteOf,
  isFiltered,
  messageHrefOf,
  moneyWords,
  providerOf,
  providersOf,
  type ProviderAction,
  type ProviderChange,
  type ProviderFilters,
  type ProviderStatus,
  type RatingStep,
  type ServiceProvider,
  type UserType,
} from "@/lib/admin/service-providers";
import { useToday } from "../dashboard/period";
import { adminHref } from "../nav";
import { RemoveUserDialog } from "../users/user-dialogs";
import { CLOSE_WORDS, DASH, EmailWords, InviteProviderDialog, NameCell, ProviderDetails, RatingCell, StatusCell, hasWorked } from "./provider-parts";
import { useAdminProviders } from "./use-admin-providers";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

export const SERVICE_PROVIDERS_HREF = adminHref("service-provider/providers");
export const SERVICE_PROVIDERS_TITLE = "Service Providers";

export function ServiceProvidersPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Providers />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── The table ────────────────────────────────────────────────────────────────

const COLUMNS: readonly Column<ServiceProvider>[] = [
  { key: "name", label: "Name", cell: (p) => <NameCell p={p} /> },
  { key: "email", label: "E-mail", cell: (p) => <EmailWords email={p.email} /> },
  { key: "type", label: "User type", cell: (p) => p.type },
  { key: "completed", label: "Complete orders", numeric: true, cell: (p) => (hasWorked(p) ? p.completed.toLocaleString("en-US") : DASH) },
  { key: "earned", label: "Total earning", numeric: true, cell: (p) => (hasWorked(p) ? <span className="whitespace-nowrap">{moneyWords(p.earned)}</span> : DASH) },
  { key: "rating", label: "Rating", cell: (p) => <RatingCell p={p} /> },
  { key: "joined", label: "Joining date", cell: (p) => (p.joined && !p.applied ? <span className="whitespace-nowrap">{dayWords(p.joined)}</span> : DASH) },
  { key: "status", label: "Status", cell: (p) => <StatusCell p={p} /> },
];

function RowMenu({ p, onAction }: { p: ServiceProvider; onAction: (a: ProviderAction) => void }) {
  const items: MenuItem[] = actionsOf(p).map((a) =>
    a === "message"
      ? { id: a, label: ACTION_WORD[a], href: messageHrefOf(p) }
      : { id: a, label: ACTION_WORD[a], danger: a === "close" || a === "reject" || a === "cancelInvite", onSelect: () => onAction(a) },
  );
  return (
    <Menu
      label={`Manage ${p.name}`}
      items={items}
      align="end"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`More for ${p.name}`}
          className="inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

function InviteButton({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" hierarchy="primary" size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={onClick}>
      Invite provider
    </Button>
  );
}

// ── ?provider=<id> opens their details ───────────────────────────────────────

/** A row's link pushes ?provider= (Back closes it); closing goes back when this page opened it, else
 *  drops it in place (a link that arrived with it). User Management's ?user= does the same. */
function useProviderInAddress() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const id = search.get("provider");
  const [seenWithout, setSeenWithout] = React.useState(!id);
  if (!id && !seenWithout) setSeenWithout(true);
  const openedHere = !!id && seenWithout;
  const hrefWith = React.useCallback(
    (pid: string | null) => {
      const sp = new URLSearchParams(search.toString());
      if (pid) sp.set("provider", pid);
      else sp.delete("provider");
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, search],
  );
  return {
    id,
    hrefWith,
    open: (pid: string) => router.push(hrefWith(pid), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith(null), { scroll: false })),
  };
}

// ── The page ─────────────────────────────────────────────────────────────────

type Confirmed = "suspend" | "reopen" | "reject" | "cancelInvite";
type Dialog = { kind: "invite" } | { kind: "close" | Confirmed; id: string };

const titleOf = (onInvite?: () => void, words = "Sample service providers") => (
  <PageHeader title={SERVICE_PROVIDERS_TITLE} meta={<Badge tone="neutral">{words}</Badge>} actions={onInvite ? <InviteButton onClick={onInvite} /> : undefined} />
);

function Providers() {
  const today = useToday();
  const { store, setChange, addInvite } = useAdminProviders();
  const toast = usePostToast();
  const address = useProviderInAddress();
  const [filters, setFilters] = React.useState<ProviderFilters>(NO_PROVIDER_FILTERS);
  const [dialog, setDialog] = React.useState<Dialog | null>(null);

  const rows = React.useMemo(() => (today && store ? providersOf(store, today) : []), [today, store]);
  const shown = React.useMemo(() => filterProviders(rows, filters), [rows, filters]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${filters.q}|${filters.status}|${filters.rating}|${filters.type}`);

  if (!today || !store) return <Loading />;
  // Those who joined, not the applications and invitations, of everyone who works here.
  const sample = sampleWords(rows.filter((p) => p.status !== "pending").length, "service providers", peopleBy("freelancer", today, today) + peopleBy("manufacturer", today, today));

  const openInvite = () => setDialog({ kind: "invite" });
  const target = dialog && dialog.kind !== "invite" ? providerOf(rows, dialog.id) : null;
  const details = address.id ? providerOf(rows, address.id) : null;
  const first = (p: ServiceProvider) => p.name.split(/\s+/)[0];

  /** Write a change, say so, and offer Undo (the row's change as it was). */
  const apply = (p: ServiceProvider, next: ProviderChange, words: string) => {
    const before = store.changes[p.id] ?? null;
    if (!setChange(p.id, next)) {
      toast("This browser's storage is full, so the change wasn't saved.");
      return false;
    }
    setDialog(null);
    toast(words, () => setChange(p.id, before));
    return true;
  };

  const onAction = (p: ServiceProvider, a: ProviderAction) => {
    if (a === "details") address.open(p.id);
    else if (a === "approve") apply(p, changeFor("approve", today), `${p.name} is approved.`);
    else if (a !== "message") setDialog({ kind: a, id: p.id });
  };

  const confirmFor = (p: ServiceProvider, kind: Confirmed) => {
    const text = {
      suspend: {
        title: "Suspend account",
        body: `Suspend ${p.name}'s account? ${first(p)} can't sign in, take new work or get paid until you reopen it. Work in progress waits.`,
        confirm: "Suspend account",
        tone: "danger" as const,
        done: `${p.name}'s account is suspended.`,
      },
      reopen: {
        title: "Reopen account",
        body:
          p.status === "closed"
            ? `Reopen ${p.name}'s account? It won't be deleted on ${p.closure ? dayWords(p.closure.purgeOn) : "its last day"}, and ${first(p)} can work on IDEEZA again.`
            : `Reopen ${p.name}'s account? ${first(p)} can sign in, take work and get paid again.`,
        confirm: "Reopen account",
        tone: "primary" as const,
        done: `${p.name}'s account is reopened.`,
      },
      reject: {
        title: "Reject application",
        body: `Reject ${p.name}'s application? ${first(p)} can't work on IDEEZA, and the application is deleted for good in 30 days.`,
        confirm: "Reject",
        tone: "danger" as const,
        done: `${p.name}'s application is rejected.`,
      },
      cancelInvite: {
        title: "Cancel invitation",
        body: `Cancel the invitation to ${p.email}? Its link stops working, and ${first(p)} won't be able to join with it.`,
        confirm: "Cancel invitation",
        tone: "danger" as const,
        done: `The invitation to ${p.email} is cancelled.`,
      },
    }[kind];
    const change = kind === "reject" ? closureFor([], "", today, true) : changeFor(kind, today);
    return (
      <ConfirmDialog
        open
        title={text.title}
        confirmLabel={text.confirm}
        cancelLabel={kind === "cancelInvite" ? "Keep it" : "Cancel"}
        tone={text.tone}
        onConfirm={() => apply(p, change, text.done)}
        onCancel={() => setDialog(null)}
      >
        {text.body}
      </ConfirmDialog>
    );
  };

  return (
    <>
      {rows.length === 0 ? (
        <>
          {titleOf()}
          <div className="flex justify-center py-32">
            <StateCard
              tone="empty"
              icon={<Icon icon={UserGroupIcon} size={32} />}
              title="No service providers yet"
              body="Invite a freelancer or a manufacturer. Everyone who works for creators shows here."
              action={<InviteButton onClick={openInvite} />}
            />
          </div>
        </>
      ) : (
        <>
          {titleOf(openInvite, sample)}
          <div className="flex flex-col gap-8">
            <Toolbar filters={filters} onFilters={setFilters} />
            {shown.length > 0 ? (
              <>
                <DataTable<ServiceProvider>
                  caption="Service providers"
                  columns={COLUMNS}
                  rows={pageRows}
                  rowKey={(p) => p.id}
                  hrefOf={(p) => address.hrefWith(p.id)}
                  linkScroll={false}
                  rowLabel={(p) => `${p.name}, ${STATUS_WORD[p.status]}, open details`}
                  menuOf={(p) => <RowMenu p={p} onAction={(a) => onAction(p, a)} />}
                />
                <Pager page={page} pageCount={pageCount} onChange={setPage} />
              </>
            ) : (
              <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
                <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
                {isFiltered(filters) && (
                  <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_PROVIDER_FILTERS)}>
                    Show all service providers
                  </Button>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {dialog?.kind === "invite" && (
        <InviteProviderDialog
          rows={rows}
          today={today}
          onClose={() => setDialog(null)}
          onInvite={(form) => {
            const invite = inviteOf(form, `spi_${Date.now().toString(36)}`, today);
            if (!invite || !addInvite(invite)) return false;
            setDialog(null);
            // The new invitation leads the Pending list: show that list, so it is in view.
            setFilters({ ...NO_PROVIDER_FILTERS, status: "pending" });
            setPage(1);
            toast(`Invitation sent to ${invite.email}.`);
            return true;
          }}
        />
      )}
      {target && dialog?.kind === "close" && (
        <RemoveUserDialog
          u={target}
          today={today}
          words={CLOSE_WORDS}
          onClose={() => setDialog(null)}
          onRemove={(reasons, other) =>
            apply(target, closureFor(reasons, other, today), `${target.name}'s account is closed. It is deleted for good in 30 days unless you reopen it.`)
          }
        />
      )}
      {target && dialog && dialog.kind !== "invite" && dialog.kind !== "close" && confirmFor(target, dialog.kind)}
      {details && <ProviderDetails p={details} onClose={address.close} />}
    </>
  );
}

function noMatchWords(f: ProviderFilters): string {
  const q = f.q.trim();
  const parts = [
    f.status !== "all" ? `that are ${STATUS_WORD[f.status].toLowerCase()}` : null,
    f.rating !== "all" ? `rated ${RATING_WORD[f.rating].toLowerCase()}` : null,
    f.type !== "all" ? `who came in as ${f.type.toLowerCase()}` : null,
  ].filter(Boolean);
  if (q) return `No service providers named “${q}”${parts.length ? ` ${parts.join(", ")}` : ""}.`;
  return `No service providers ${parts.join(", ")}.`;
}

// ── Search and the Figma's three filters ─────────────────────────────────────

const STATUS_OF = new Map(STATUSES.map((s) => [STATUS_WORD[s], s] as const));
const RATING_OF = new Map(RATING_STEPS.map((r) => [RATING_WORD[r], r] as const));

function Toolbar({ filters, onFilters }: { filters: ProviderFilters; onFilters: (f: ProviderFilters) => void }) {
  const set = <K extends keyof ProviderFilters>(k: K, v: ProviderFilters[K]) => onFilters({ ...filters, [k]: v });
  return (
    // Search on the left, the three chips on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search by provider name"
        aria-label="Search by the provider's name or email"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <FilterMenu
          name="Status"
          mode="one"
          anyLabel="All"
          options={STATUSES.map((s) => STATUS_WORD[s])}
          value={filters.status === "all" ? null : STATUS_WORD[filters.status]}
          onChange={(v) => set("status", (v ? STATUS_OF.get(v) : undefined) ?? ("all" as ProviderStatus | "all"))}
        />
        <FilterMenu
          name="Rating"
          mode="one"
          anyLabel="All"
          options={RATING_STEPS.map((r) => RATING_WORD[r])}
          value={filters.rating === "all" ? null : RATING_WORD[filters.rating]}
          onChange={(v) => set("rating", (v ? RATING_OF.get(v) : undefined) ?? ("all" as RatingStep | "all"))}
        />
        <FilterMenu
          name="User type"
          mode="one"
          anyLabel="All"
          options={[...USER_TYPES]}
          value={filters.type === "all" ? null : filters.type}
          onChange={(v) => set("type", ((v as UserType | null) ?? "all") as UserType | "all")}
        />
      </div>
    </div>
  );
}

// ── Loading (the Figma's loading rows) ───────────────────────────────────────

function Loading() {
  return (
    <>
      {titleOf()}
      <div aria-busy="true" aria-label="Loading service providers" className="flex flex-col gap-8">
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
