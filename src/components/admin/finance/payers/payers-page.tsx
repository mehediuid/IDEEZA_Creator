"use client";

// Finance › Payers & Payees (Figma Super Admin V2 › "Payers & Payees — Redesign (Spec v1)",
// 16219:38249: List 16219:38250, Transactors filter 16224:43939, Status filter 16224:44078, Row menus
// 16224:721050 / 16224:721189, Hover 16235:48913, Empty 16235:49051), in the panel's own parts, laid out
// as Service Provider › Documents is: the page header with its one main action (Add New), search and the
// Figma's two filters (Transactors: All · Payers · Payees; Status: All · Active · Inactive), one table
// (the freelance DataTable with a ⋮ menu on each row), 10 a page; while this browser is read, the
// panel's loading rows; nobody at all, the DS state card; nothing matching, the Job Posts line.
//
// - Columns: Name (with what they are under it: the Figma had no Role column, so a Transactors filter
//   couldn't be read off a row), Email, Address, Phone Number, Status (Active · Inactive).
// - A row opens its transactions (its first role's); its ⋮ menu (the handoff's order): Edit (an added
//   one; a sample's comes from User Management or Service Providers, so it waits with why), Payer
//   Transaction (a payer), Payee Transaction (a payee), Make Active / Make Inactive (at once, said in a
//   toast with Undo; an inactive one isn't offered to a new Journal entry).
// - Add New and Edit open the Add / Edit Counterparty form (counterparty-dialog.tsx); a toast says it
//   was saved and the list shows the new one.
// - The transactions open over the list (?counterparty=<id>&view=payer|payee, so Back closes them).
// Prototype only: lib/admin/payers.ts, kept in this browser.

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  CheckmarkCircle02Icon,
  MoneyReceive02Icon,
  MoneySend02Icon,
  MoreVerticalIcon,
  PencilEdit02Icon,
  PlusSignIcon,
  UnavailableIcon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Menu, Page, PageHeader, SearchInput, Skeleton, StateCard, type MenuItem } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import {
  NO_PAYER_FILTERS,
  PAYER_STATUSES,
  PAYER_STATUS_WORD,
  ROLE_FILTER_WORD,
  filterPayers,
  isFilteredPayers,
  namedInEntries,
  rolesWords,
  type AddedPayer,
  type Payer,
  type PayerFilters,
  type PayerKind,
  type PayerRoles,
  type PayerStatus,
  type TxView,
} from "@/lib/admin/payers";
import { cn } from "@/lib/utils";
import { useJournal, usePayers } from "../journal/use-journal";
import { CounterpartyDialog } from "./counterparty-dialog";
import { TransactionsDialog } from "./transactions-dialog";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const CAPTION = "text-sm leading-sm text-text-secondary";
const PAGE_SIZE = 10;

export const PAYERS_TITLE = "Payers & Payees";

export function PayersPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Payers />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── ?counterparty=<id>&view=payer|payee opens the transactions ───────────────

/** A row's link pushes the query (Back closes it); closing goes back when this page opened it, else
 *  drops it in place (a link that arrived with it). Documents' ?document= does the same. */
function useTransactionsInAddress() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const id = search.get("counterparty");
  const view: TxView | null = search.get("view") === "payee" ? "payee" : search.get("view") === "payer" ? "payer" : null;
  const [seenWithout, setSeenWithout] = React.useState(!id);
  if (!id && !seenWithout) setSeenWithout(true);
  const openedHere = !!id && seenWithout;
  const hrefWith = React.useCallback(
    (to: { id: string; view: TxView } | null) => {
      const sp = new URLSearchParams(search.toString());
      if (to) {
        sp.set("counterparty", to.id);
        sp.set("view", to.view);
      } else {
        sp.delete("counterparty");
        sp.delete("view");
      }
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, search],
  );
  return {
    id,
    view,
    hrefWith,
    open: (to: { id: string; view: TxView }) => router.push(hrefWith(to), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith(null), { scroll: false })),
  };
}

// ── The table ────────────────────────────────────────────────────────────────

/** "a payer", "a payee", "a payer and a payee". */
const asWords = (r: PayerRoles) => (r.payer && r.payee ? "a payer and a payee" : r.payer ? "a payer" : "a payee");
const dash = (s: string) => (s ? s : <span className="text-text-secondary">—</span>);
/** What they are, under the name: the role, and (a creator, a provider, an added company) who they are. */
const aboutOf = (p: Payer) => (p.source === "books" || p.about === rolesWords(p.roles) ? rolesWords(p.roles) : `${rolesWords(p.roles)} · ${p.about}`);

export function StatusBadge({ status }: { status: PayerStatus }) {
  return <Badge tone={status === "active" ? "success" : "neutral"}>{PAYER_STATUS_WORD[status]}</Badge>;
}

const COLUMNS: Column<Payer>[] = [
  {
    key: "name",
    label: "Name",
    cell: (p) => (
      <span className="flex min-w-0 max-w-[260px] flex-col gap-1">
        <span className="truncate">{p.name}</span>
        <span className={cn(CAPTION, "truncate")}>{aboutOf(p)}</span>
      </span>
    ),
  },
  { key: "email", label: "Email", cell: (p) => <span className="block max-w-[240px] truncate">{dash(p.email)}</span> },
  { key: "address", label: "Address", cell: (p) => <span className="block max-w-[280px] truncate">{dash(p.address)}</span> },
  { key: "phone", label: "Phone Number", cell: (p) => <span className="whitespace-nowrap">{dash(p.phone)}</span> },
  { key: "status", label: "Status", cell: (p) => <StatusBadge status={p.status} /> },
];

/** Why a sample's Edit waits: its details live where it comes from. */
const EDIT_WAITS: Record<Exclude<Payer["source"], "added">, string> = {
  books: "One of the books' own names: there is nothing to edit.",
  creator: "Their details come from Users › User Management.",
  provider: "Their details come from Service Provider › Service Providers.",
};

type RowAction = { t: "edit" } | { t: "tx"; view: TxView } | { t: "status"; status: PayerStatus };

function RowMenu({ p, onAction }: { p: Payer; onAction: (a: RowAction) => void }) {
  const items: MenuItem[] = [
    p.source === "added"
      ? { id: "edit", label: "Edit", icon: <Icon icon={PencilEdit02Icon} size={18} />, onSelect: () => onAction({ t: "edit" }) }
      : { id: "edit", label: "Edit", icon: <Icon icon={PencilEdit02Icon} size={18} />, disabled: true, hint: EDIT_WAITS[p.source] },
    ...(p.roles.payer ? [{ id: "payer", label: "Payer Transaction", icon: <Icon icon={MoneyReceive02Icon} size={18} />, onSelect: () => onAction({ t: "tx", view: "payer" }) }] : []),
    ...(p.roles.payee ? [{ id: "payee", label: "Payee Transaction", icon: <Icon icon={MoneySend02Icon} size={18} />, onSelect: () => onAction({ t: "tx", view: "payee" }) }] : []),
    p.status === "active"
      ? { id: "status", label: "Make Inactive", icon: <Icon icon={UnavailableIcon} size={18} />, divider: true, onSelect: () => onAction({ t: "status", status: "inactive" }) }
      : { id: "status", label: "Make Active", icon: <Icon icon={CheckmarkCircle02Icon} size={18} />, divider: true, onSelect: () => onAction({ t: "status", status: "active" }) },
  ];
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

// ── The page ─────────────────────────────────────────────────────────────────

const META = <Badge tone="neutral">Sample payers and payees</Badge>;

function AddButton({ onClick, hierarchy = "primary" }: { onClick: () => void; hierarchy?: "primary" | "secondary" }) {
  return (
    <Button type="button" hierarchy={hierarchy} size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={onClick}>
      Add New
    </Button>
  );
}

type Editing = { t: "add" } | { t: "edit"; payer: AddedPayer } | null;

function Payers() {
  const { all, store, setStatus, restore } = usePayers();
  const { entries } = useJournal();
  const address = useTransactionsInAddress();
  const toast = usePostToast();
  const [filters, setFilters] = React.useState<PayerFilters>(NO_PAYER_FILTERS);
  const [editing, setEditing] = React.useState<Editing>(null);
  /** A counterparty just added or edited: the list goes to its page. */
  const [landOn, setLandOn] = React.useState<string | null>(null);

  const shown = React.useMemo(() => filterPayers(all ?? [], filters), [all, filters]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${filters.q}|${filters.role}|${filters.status}`);
  if (landOn) {
    const i = shown.findIndex((p) => p.id === landOn);
    if (i >= 0) {
      setPage(Math.floor(i / PAGE_SIZE) + 1);
      setLandOn(null);
    }
  }

  if (!all || !store) return <Loading />;

  const byId = new Map(all.map((p) => [p.id, p] as const));
  const txPayer = address.id ? (byId.get(address.id) ?? null) : null;
  const txView: TxView | null = txPayer ? (address.view && txPayer.roles[address.view] ? address.view : txPayer.kind) : null;

  const firstView = (p: Payer): TxView => p.kind;

  const act = (p: Payer, a: RowAction) => {
    if (a.t === "edit") {
      if (p.added) setEditing({ t: "edit", payer: p.added });
      return;
    }
    if (a.t === "tx") return address.open({ id: p.id, view: a.view });
    const before = store;
    if (!setStatus(p.id, a.status)) return toast("This browser's storage is full, so the change wasn't saved.");
    toast(a.status === "inactive" ? `${p.name} is inactive. New entries in the Journal won't offer them.` : `${p.name} is active again.`, () => restore(before));
  };

  const header = <PageHeader title={PAYERS_TITLE} meta={META} actions={all.length ? <AddButton onClick={() => setEditing({ t: "add" })} /> : undefined} />;

  return (
    <>
      {header}
      {all.length === 0 ? (
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={UserGroupIcon} size={32} />}
            title="No payers or payees yet"
            body="Add the people and companies IDEEZA gets money from or pays, to name them in the Journal's entries."
            action={<AddButton hierarchy="secondary" onClick={() => setEditing({ t: "add" })} />}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <Toolbar filters={filters} onFilters={setFilters} />
          {shown.length > 0 ? (
            <>
              <DataTable<Payer>
                caption="Payers and payees"
                columns={COLUMNS}
                rows={pageRows}
                rowKey={(p) => p.id}
                hrefOf={(p) => address.hrefWith({ id: p.id, view: firstView(p) })}
                linkScroll={false}
                rowLabel={(p) => `${p.name}, ${rolesWords(p.roles)}, ${PAYER_STATUS_WORD[p.status]}, see their ${p.kind} transactions`}
                menuOf={(p) => <RowMenu p={p} onAction={(a) => act(p, a)} />}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
              {isFilteredPayers(filters) && (
                <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_PAYER_FILTERS)}>
                  Show all payers and payees
                </Button>
              )}
            </div>
          )}
        </div>
      )}
      {txPayer && txView && !editing && <TransactionsDialog key={`${txPayer.id}-${txView}`} payer={txPayer} view={txView} onClose={address.close} />}
      {editing && (
        <CounterpartyDialog
          editing={editing.t === "edit" ? editing.payer : null}
          nameLocked={editing.t === "edit" && !!entries && namedInEntries(entries, editing.payer.name)}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            const was = editing.t === "edit" ? editing.payer : null;
            setEditing(null);
            setFilters(NO_PAYER_FILTERS);
            setLandOn(saved.id);
            toast(was ? `${saved.name}'s details saved.` : `${saved.name} added as ${asWords(saved.roles)}.`);
          }}
        />
      )}
    </>
  );
}

function noMatchWords(f: PayerFilters): string {
  const q = f.q.trim();
  const who = f.role === "all" ? "payers or payees" : ROLE_FILTER_WORD[f.role].toLowerCase();
  const status = f.status === "all" ? "" : ` ${PAYER_STATUS_WORD[f.status].toLowerCase()}`;
  return q ? `No${status} ${who} match “${q}”.` : `No${status} ${who}.`;
}

// ── Search and the Figma's two filters ───────────────────────────────────────

const ROLE_OF = new Map((Object.keys(ROLE_FILTER_WORD) as PayerKind[]).map((k) => [ROLE_FILTER_WORD[k], k] as const));
const STATUS_OF = new Map(PAYER_STATUSES.map((s) => [PAYER_STATUS_WORD[s], s] as const));

function Toolbar({ filters, onFilters }: { filters: PayerFilters; onFilters: (f: PayerFilters) => void }) {
  const set = <K extends keyof PayerFilters>(k: K, v: PayerFilters[K]) => onFilters({ ...filters, [k]: v });
  return (
    // Search on the left, the chips on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search..."
        aria-label="Search payers and payees by name, email, address or phone"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <FilterMenu
          name="Transactors"
          mode="one"
          anyLabel="All"
          options={(Object.keys(ROLE_FILTER_WORD) as PayerKind[]).map((k) => ROLE_FILTER_WORD[k])}
          value={filters.role === "all" ? null : ROLE_FILTER_WORD[filters.role]}
          onChange={(v) => set("role", (v ? ROLE_OF.get(v) : undefined) ?? "all")}
        />
        <FilterMenu
          name="Status"
          mode="one"
          anyLabel="All"
          options={PAYER_STATUSES.map((s) => PAYER_STATUS_WORD[s])}
          value={filters.status === "all" ? null : PAYER_STATUS_WORD[filters.status]}
          onChange={(v) => set("status", (v ? STATUS_OF.get(v) : undefined) ?? "all")}
        />
      </div>
    </div>
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader title={PAYERS_TITLE} meta={META} />
      <div aria-busy="true" aria-label="Loading payers and payees" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[280px] rounded-lg" />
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
