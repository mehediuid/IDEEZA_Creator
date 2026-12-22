"use client";

// Finance › Chart of Accounts (Figma Super Admin V2 › Chart of Accounts, 11432:30605): every account in
// IDEEZA's books, by code, in the panel's parts.
// - Header: "Chart of Accounts", how many accounts and the day the balances are for, "Sample accounts".
// - Toolbar as the Figma's: search (name, code, Detail Type); Account Type, Status and Date Range (on the
//   Opening Date); Create New (the page's one brand fill); the download (PDF · CSV · XLSX of the
//   accounts shown).
// - The table (the freelance DataTable, stacked boxes below 720 px): Code, Name, Account Type, Detail
//   Type, Balance (today, from the books), Status; 10 a page. A row opens its Ledger Summary
//   (?ledger=<code>, Back closes it); its ⋮ menu: Ledger Summary · Edit · Make Disable / Make Enable
//   (held, with why, for an account the books record to by themselves).
// - Create New Account (?add=1 opens it: Finance Analytics' Quick Start), Add New Account Type in its
//   place, Edit Account (account-dialogs.tsx); Ledger Summary (ledger-summary.tsx). Every change is said
//   in a toast, with Undo.

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Download04Icon, Folder01Icon, MoreVerticalIcon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Menu, Page, PageHeader, SearchInput, Skeleton, StateCard, type MenuItem } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { DateRangeFilter } from "@/components/blog/list/date-range-filter";
import { TRIGGER, TRIGGER_IDLE } from "@/components/blog/list/popover";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { rangeLabel } from "@/lib/blog/date-range";
import {
  CHART_STATUSES,
  CHART_STATUS_WORD,
  KEEP_ENABLED,
  NO_CHART_FILTERS,
  chartFiltered,
  filterChart,
  statusOfAccount,
  typeNameOf,
  type Account,
  type AccountType,
  type ChartFilters,
  type ChartStatus,
} from "@/lib/admin/accounts";
import { centsWords, dayWords } from "@/lib/admin/journal";
import { balancesOn, usedNamesOf } from "@/lib/admin/ledger";
import { PAGE_SIZE } from "@/lib/freelance/catalog";
import { cn } from "@/lib/utils";
import { useBooks, useAccounts } from "../journal/use-journal";
import { CreateAccountFlow, EditAccountDialog } from "./account-dialogs";
import { EXTS, EXT_HINT, downloadChart, type Ext } from "./accounts-export";
import { LedgerSummary } from "./ledger-summary";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const TITLE = "Chart of Accounts";
const META = <Badge tone="neutral">Sample accounts</Badge>;
const STATUS_TONE: Record<ChartStatus, "success" | "warning"> = { enabled: "success", disabled: "warning" };

export function ChartOfAccountsPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Chart />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── ?ledger=<code> opens a Ledger Summary; ?add=1 opens Create New Account ───

function useAddress() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const ledger = search.get("ledger");
  const adding = search.get("add") === "1";
  const [seenWithout, setSeenWithout] = React.useState(!ledger);
  if (!ledger && !seenWithout) setSeenWithout(true);
  const openedHere = !!ledger && seenWithout;
  const hrefWith = React.useCallback(
    (code: string | null) => {
      const sp = new URLSearchParams(search.toString());
      sp.delete("add");
      if (code) sp.set("ledger", code);
      else sp.delete("ledger");
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, search],
  );
  // Finance Analytics' Quick Start arrives with ?add=1: the dialog opens once and the address drops it.
  React.useEffect(() => {
    if (!adding) return;
    const sp = new URLSearchParams(search.toString());
    sp.delete("add");
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [adding, pathname, router, search]);
  return {
    ledger,
    adding,
    hrefWith,
    open: (code: string) => router.push(hrefWith(code), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith(null), { scroll: false })),
  };
}

// ── The page ─────────────────────────────────────────────────────────────────

function Chart() {
  const books = useBooks();
  const { store, save, restore } = useAccounts();
  const address = useAddress();
  const toast = usePostToast();
  const [filters, setFilters] = React.useState<ChartFilters>(NO_CHART_FILTERS);
  const [creating, setCreating] = React.useState(false);
  const [addSeen, setAddSeen] = React.useState(false);
  const [editing, setEditing] = React.useState<string | null>(null);
  /** A new account: the list goes to its page once it is drawn. */
  const [jump, setJump] = React.useState<string | null>(null);
  if (address.adding && !addSeen) {
    setAddSeen(true);
    setCreating(true);
  }

  const balances = React.useMemo(() => (books ? balancesOn(books.postings, books.chart, books.today) : null), [books]);
  const used = React.useMemo(() => (books ? usedNamesOf(books.entries) : null), [books]);
  const shown = React.useMemo(() => (books ? filterChart(books.chart, filters) : []), [books, filters]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${filters.q}|${filters.type}|${filters.status}|${filters.range ? rangeLabel(filters.range) : ""}`);

  if (jump) {
    const at = shown.findIndex((a) => a.name === jump);
    if (at >= 0) {
      setJump(null);
      setPage(Math.floor(at / PAGE_SIZE) + 1);
    }
  }

  if (!books || !store || !balances || !used) return <Loading />;
  const { chart, types, today } = books;
  const enabled = chart.filter((a) => a.enabled).length;
  const ledgerAccount = address.ledger ? (chart.find((a) => a.code === address.ledger) ?? null) : null;
  const editAccount = editing ? (chart.find((a) => a.name === editing) ?? null) : null;

  const switchOn = (a: Account) => {
    const before = store;
    const next = { ...a, enabled: !a.enabled };
    if (!save(next)) return toast("This browser’s storage is full, so the change wasn’t saved.");
    toast(next.enabled ? `${a.name} is enabled. New entries can use it again.` : `${a.name} is disabled. It keeps its history and isn’t offered in new entries.`, () => restore(before));
  };

  const download = (ext: Ext) => {
    const title = `IDEEZA Chart of Accounts · balances on ${dayWords(today)}`;
    const name = downloadChart(ext, shown, types, balances, today, title);
    toast(`${name} is downloading: ${shown.length} ${shown.length === 1 ? "account" : "accounts"}.`);
  };

  return (
    <>
      <PageHeader
        title={TITLE}
        description={`${chart.length} accounts, ${enabled} enabled · balances on ${dayWords(today)}`}
        meta={META}
      />
      {chart.length === 0 ? (
        <Blank onCreate={() => setCreating(true)} />
      ) : (
        <div className="flex flex-col gap-8">
          <Toolbar filters={filters} onFilters={setFilters} types={types} canDownload={shown.length > 0} onDownload={download} onCreate={() => setCreating(true)} />
          {shown.length > 0 ? (
            <>
              <DataTable<Account>
                caption={`${TITLE}, balances on ${dayWords(today)}`}
                columns={columnsOf(types, balances)}
                rows={pageRows}
                rowKey={(a) => a.name}
                hrefOf={(a) => address.hrefWith(a.code)}
                linkScroll={false}
                rowLabel={(a) => `${a.code} ${a.name}, ${centsWords(balances.get(a.name) ?? 0)}, ${CHART_STATUS_WORD[statusOfAccount(a)]}: open the Ledger Summary`}
                menuOf={(a) => <RowMenu a={a} onLedger={() => address.open(a.code)} onEdit={() => setEditing(a.name)} onSwitch={() => switchOn(a)} />}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters, types)}</p>
              {chartFiltered(filters) && (
                <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_CHART_FILTERS)}>
                  Show all accounts
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {ledgerAccount && !creating && !editAccount && <LedgerSummary key={ledgerAccount.name} account={ledgerAccount} books={books} onClose={address.close} />}

      {creating && (
        <CreateAccountFlow
          today={today}
          onClose={() => setCreating(false)}
          onDone={({ account, before }) => {
            setCreating(false);
            setFilters(NO_CHART_FILTERS);
            setJump(account.name);
            toast(`${account.code} ${account.name} created.`, () => restore(before));
          }}
          onTypeSaved={(t, added) => toast(added ? `${t.name} added to the Account Types.` : `${t.name} updated.`)}
        />
      )}

      {editAccount && (
        <EditAccountDialog
          key={editAccount.name}
          account={editAccount}
          today={today}
          used={used}
          onClose={() => setEditing(null)}
          onDone={(next, before) => {
            setEditing(null);
            toast(`${next.code} ${next.name} updated.`, () => restore(before));
          }}
        />
      )}
    </>
  );
}

function noMatchWords(f: ChartFilters, types: readonly AccountType[]): string {
  const q = f.q.trim();
  const parts = [
    f.type !== "all" ? `of the type ${typeNameOf(f.type, types)}` : null,
    f.status !== "all" ? `that are ${CHART_STATUS_WORD[f.status].toLowerCase()}` : null,
    f.range ? `opened ${rangeLabel(f.range)}` : null,
  ].filter(Boolean);
  if (q) return `No accounts match “${q}”${parts.length ? ` ${parts.join(", ")}` : ""}.`;
  return `No accounts ${parts.join(", ")}.`;
}

// ── The table ────────────────────────────────────────────────────────────────

function columnsOf(types: readonly AccountType[], balances: ReadonlyMap<string, number>): Column<Account>[] {
  return [
    { key: "code", label: "Code", cell: (a) => <span className="tabular-nums">{a.code}</span> },
    { key: "name", label: "Name", cell: (a) => a.name },
    { key: "type", label: "Account Type", cell: (a) => typeNameOf(a.type, types) },
    { key: "detail", label: "Detail Type", cell: (a) => a.detail },
    { key: "balance", label: "Balance", numeric: true, cell: (a) => <span className="whitespace-nowrap tabular-nums">{centsWords(balances.get(a.name) ?? 0)}</span> },
    { key: "status", label: "Status", cell: (a) => <Badge tone={STATUS_TONE[statusOfAccount(a)]}>{CHART_STATUS_WORD[statusOfAccount(a)]}</Badge> },
  ];
}

function RowMenu({ a, onLedger, onEdit, onSwitch }: { a: Account; onLedger: () => void; onEdit: () => void; onSwitch: () => void }) {
  const kept = KEEP_ENABLED[a.name];
  const items: MenuItem[] = [
    { id: "ledger", label: "Ledger Summary", onSelect: onLedger },
    { id: "edit", label: "Edit", onSelect: onEdit },
    a.enabled
      ? { id: "disable", label: "Make Disable", disabled: !!kept, hint: kept ? `Can’t be disabled: ${kept.charAt(0).toLowerCase()}${kept.slice(1)}` : undefined, onSelect: onSwitch }
      : { id: "enable", label: "Make Enable", onSelect: onSwitch },
  ];
  return (
    <Menu
      label={`Manage ${a.code} ${a.name}`}
      items={items}
      align="end"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`More for ${a.code} ${a.name}`}
          className="inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

// ── Search, Account Type, Status, Date Range, Create New, Download ───────────

function Toolbar({
  filters,
  onFilters,
  types,
  canDownload,
  onDownload,
  onCreate,
}: {
  filters: ChartFilters;
  onFilters: (f: ChartFilters) => void;
  types: readonly AccountType[];
  canDownload: boolean;
  onDownload: (ext: Ext) => void;
  onCreate: () => void;
}) {
  const set = <K extends keyof ChartFilters>(k: K, v: ChartFilters[K]) => onFilters({ ...filters, [k]: v });
  const typeOf = new Map(types.map((t) => [t.name, t.id] as const));
  const statusOf = new Map(CHART_STATUSES.map((s) => [CHART_STATUS_WORD[s], s] as const));
  return (
    // Search on the left, the chips and actions on the right; narrower, they take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search..."
        aria-label="Search accounts by name, code or Detail Type"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <FilterMenu
          name="Account Type"
          mode="one"
          anyLabel="All"
          options={types.map((t) => t.name)}
          value={filters.type === "all" ? null : typeNameOf(filters.type, types)}
          onChange={(v) => set("type", (v ? typeOf.get(v) : undefined) ?? "all")}
        />
        <FilterMenu
          name="Status"
          mode="one"
          anyLabel="All"
          options={CHART_STATUSES.map((s) => CHART_STATUS_WORD[s])}
          value={filters.status === "all" ? null : CHART_STATUS_WORD[filters.status]}
          onChange={(v) => set("status", (v ? statusOf.get(v) : undefined) ?? "all")}
        />
        <DateRangeFilter value={filters.range} onChange={(r) => set("range", r)} />
        <Button type="button" hierarchy="primary" size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={onCreate}>
          Create New
        </Button>
        <Menu
          label="Download the accounts shown"
          align="end"
          items={EXTS.map((ext) => ({ id: ext, label: ext.toUpperCase(), hint: EXT_HINT[ext], disabled: !canDownload, onSelect: () => onDownload(ext) }))}
          trigger={(props) => (
            <button {...props} type="button" aria-label="Download the accounts shown" className={cn(TRIGGER, TRIGGER_IDLE, "px-5")}>
              <Icon icon={Download04Icon} size={20} className="text-[color:var(--color-icon-default)]" />
            </button>
          )}
        />
      </div>
    </div>
  );
}

/** The Figma's empty page: a box and Create New. */
function Blank({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center gap-8 py-24">
      <StateCard tone="empty" icon={<Icon icon={Folder01Icon} size={32} />} title="No accounts yet" body="Create the first account to start the chart." />
      <Button type="button" hierarchy="secondary" size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={onCreate}>
        Create New
      </Button>
    </div>
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={META} />
      <div aria-busy="true" aria-label="Loading the chart of accounts" className="flex flex-col gap-8">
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
