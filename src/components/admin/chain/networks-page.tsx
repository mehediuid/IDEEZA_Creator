"use client";

// Blockchain Network › Blockchain Network (Figma Super Admin V2 › "Blockchaine Netowrk" 2373:17826: the list
// 813:32456, its hover 2323:434876, the Status menu 2324:436231, the row menu 2332:21819, the delete
// confirm 2373:16439, the blank list 3051:147909), in the panel's own parts:
// - Header: "Blockchain Network", how many networks and how many are Active, "Sample networks", and
//   "Create blockchain network" (the page's one brand fill; the drawer, network-form.tsx).
// - Toolbar: "Search by chain name" (also its symbol or chain id) and the Figma's Status chip (All ·
//   Active · Inactive; the chip names the chosen one).
// - The table (freelance DataTable): Chain Name · Chain ID (the Figma's "Chin I ID": the chain's real id,
//   not the Figma's colour codes) · Symbol · Public NFT price (with its coin) · Active chain · Status · ⋮
//   (network-actions.tsx). 14 a page; a row opens its details page.
// - DS Skeleton rows while the browser is read; the no-match line with Clear filters; the Figma's blank
//   frame as a DS StateCard (its "No any [Contents] found" made a sentence) when there are none at all.
// Shared decisions: one toast with Undo for each change; a greyed action says why; samples are the
// networks the creator side and the Figma's own dropdowns know (lib/admin/chains.ts), Prototype only.

import * as React from "react";
import { Database02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider } from "@/components/innovations/toast";
import { NETWORK_STATUSES, NETWORK_STATUS_WORD, nftPriceWords, type ChainNetwork, type NetworkStatus } from "@/lib/admin/chains";
import { NetworkStatusBadge, RowMenu, TAP, networkHref, usePagedBy } from "./chain-parts";
import { useNetworkActions } from "./network-actions";

const TITLE = "Blockchain Network";
const HEADER_META = <Badge tone="neutral">Sample networks</Badge>;
/** The Figma's 14 rows a page. */
const PAGE_SIZE = 14;

type Filters = { q: string; status: NetworkStatus | "all" };
const NO_FILTERS: Filters = { q: "", status: "all" };
const STATUS_OF = new Map(NETWORK_STATUSES.map((s) => [NETWORK_STATUS_WORD[s], s] as const));
const isFiltered = (f: Filters) => f.q.trim() !== "" || f.status !== "all";

function filterNetworks(rows: readonly ChainNetwork[], f: Filters): ChainNetwork[] {
  const q = f.q.trim().toLowerCase().replace(/^#/, "");
  return rows.filter((n) => (f.status === "all" || n.status === f.status) && (!q || n.name.toLowerCase().includes(q) || n.symbol.toLowerCase().includes(q) || String(n.chainId).includes(q)));
}

const COLUMNS: readonly Column<ChainNetwork>[] = [
  { key: "name", label: "Chain Name", cell: (n) => <span className="block min-w-[160px] font-medium">{n.name}</span> },
  { key: "chainId", label: "Chain ID", cell: (n) => <span className="whitespace-nowrap tabular-nums">{n.chainId}</span> },
  { key: "symbol", label: "Symbol", cell: (n) => <span className="whitespace-nowrap text-text-secondary">{n.symbol}</span> },
  { key: "price", label: "Public NFT price", cell: (n) => <span className="whitespace-nowrap tabular-nums text-text-secondary">{nftPriceWords(n)}</span> },
  { key: "active", label: "Active chain", cell: (n) => <span className="whitespace-nowrap">{n.activeChain}</span> },
  { key: "status", label: "Status", cell: (n) => <NetworkStatusBadge status={n.status} /> },
];

export function NetworksPage() {
  return (
    <PostToastProvider>
      <Page>
        <Networks />
      </Page>
    </PostToastProvider>
  );
}

function Networks() {
  const { rows, menuItemsOf, openCreate, dialogs } = useNetworkActions();
  const [filters, setFilters] = React.useState<Filters>(NO_FILTERS);
  const listed = React.useMemo(() => (rows ? filterNetworks(rows, filters) : []), [rows, filters]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, PAGE_SIZE, `${filters.q}|${filters.status}`);

  if (!rows) return <Loading />;

  const active = rows.filter((n) => n.status === "active").length;
  const line = rows.length ? `${rows.length} ${rows.length === 1 ? "network" : "networks"}, ${active} Active` : undefined;
  const create = (
    <Button type="button" hierarchy="primary" size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={openCreate}>
      Create blockchain network
    </Button>
  );

  return (
    <>
      {/* The Figma's blank frame drops the header's controls: its card holds the one way to create. */}
      <PageHeader title={TITLE} description={line} meta={HEADER_META} actions={rows.length ? create : undefined} />
      {rows.length === 0 ? (
        <div className="flex justify-center py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={Database02Icon} size={32} />}
            title="No blockchain networks found"
            body="Please create a new blockchain network to mint collections and run campaigns on it."
            action={
              <Button type="button" hierarchy="secondary" size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={openCreate}>
                Create blockchain network
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
            <SearchInput
              value={filters.q}
              onValueChange={(q) => setFilters((f) => ({ ...f, q }))}
              onClear={() => setFilters((f) => ({ ...f, q: "" }))}
              placeholder="Search by chain name"
              aria-label="Search by chain name, symbol or chain ID"
              containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
            />
            <FilterMenu
              name="Status"
              mode="one"
              anyLabel="All"
              options={NETWORK_STATUSES.map((s) => NETWORK_STATUS_WORD[s])}
              value={filters.status === "all" ? null : NETWORK_STATUS_WORD[filters.status]}
              onChange={(v) => setFilters((f) => ({ ...f, status: (v ? STATUS_OF.get(v) : undefined) ?? "all" }))}
              pickedLabel={(v) => `Status · ${v}`}
            />
          </div>
          {listed.length > 0 ? (
            <>
              <DataTable<ChainNetwork>
                caption="Blockchain networks"
                columns={COLUMNS}
                rows={pageRows}
                rowKey={(n) => n.id}
                hrefOf={(n) => networkHref(n.id)}
                rowLabel={(n) => `${n.name}, chain ID ${n.chainId}, ${NETWORK_STATUS_WORD[n.status]}, details`}
                menuOf={(n) => <RowMenu label={`Actions for ${n.name}`} items={menuItemsOf(n)} />}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
              {isFiltered(filters) && (
                <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_FILTERS)}>
                  Clear filters
                </Button>
              )}
            </div>
          )}
        </div>
      )}
      {dialogs}
    </>
  );
}

function noMatchWords(f: Filters): string {
  const q = f.q.trim();
  const status = f.status !== "all" ? ` ${NETWORK_STATUS_WORD[f.status]}` : "";
  if (q) return `No${status} networks match “${q}”.`;
  return `No${status} networks.`;
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={HEADER_META} />
      <div aria-busy="true" aria-label="Loading blockchain networks" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-[120px] rounded-lg" />
        </div>
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}
