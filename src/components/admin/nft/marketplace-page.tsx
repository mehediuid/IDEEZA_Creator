"use client";

// NFT Marketplace › Marketplace (Figma Super Admin V2 › "NFT Marketplace List", 12511:1821: the list 12511:2385,
// its hover 12511:2105, the mint tooltips 12511:1822, the Category / NFT Type / Type / Status menus 12511:2671,
// 3233, 2952, 3514, the Date Range calendar 12511:4738 → 12760:290410 → 12760:305305, the row's ⋮
// 12760:295522, the NFT Details of a copy 12760:295803 and of a Main NFT 12760:296138, the blank state
// 12511:2665), every frame in the panel's own parts, laid out as Withdraw Request and Capabilities are.
// - Header: "Marketplace", "Sample listings" (read-only: the admin makes no listing, so no main button).
// - The Figma's four cards over the listings made in the Date Range: Total Listings, Active Listings,
//   Sold Out & Transferred Listings, Total Value (what those listings sold for so far, in their token).
// - Toolbar: "Search by project name" (also a product, the creator or the NFT ID); the Figma's chips
//   Category · NFT Type · Type · Status (single-choice, All first; a picked chip names its pick) and the
//   Date Range calendar (the blog list's own).
// - The table (freelance DataTable): Title (picture, the name in brand ink with the use under it — the
//   Figma's hidden caption line —, the mint mark with its tooltip) · Created by (their User Management row)
//   · Category · NFT Type · Type · No. of Products · Price · Date · Status · ⋮ View Details; 12 a page.
//   A row opens the project or product in Users › Projects & Products (the title's link), or NFT Details
//   when it is another creator's listing, which has no page there; View Details
//   opens NFT Details (?nft=<listing>, Back closes it): 12 rows, 10 for a Main NFT.
// - Loading = DS Skeleton rows; nothing listed at all = the Figma's blank state (a DS StateCard, its words
//   made English); nothing matching = the no-match line with Clear filters.
// Decisions (shared): dates in the module's words ("8-Sep-2024", the details "8-Sep-2024 | 03:10 PM");
// prices in the listing's own token (the creator side never prices in $IDZ); counts written plainly ("1",
// not the Figma's "01"). Prototype only: lib/admin/nft-market.ts (Users › Projects & Products' Marketplace).

import * as React from "react";
import Link from "next/link";
import { Store01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, ModalFrame, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { PartThumb } from "@/components/manufacturing/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { DateRangeFilter } from "@/components/blog/list/date-range-filter";
import { PostToastProvider } from "@/components/innovations/toast";
import { rangeLabel, type DayRange } from "@/lib/blog/date-range";
import { countWords } from "@/lib/admin/income-actions";
import {
  CATEGORY_WORD,
  KIND_SHORT,
  KIND_WORD,
  LISTING_STATUSES,
  LISTING_STATUS_WORD,
  LISTING_TYPE_WORD,
  MINT_MARK_WORD,
  NFT_KINDS,
  NO_MARKET_FILTERS,
  dayWords,
  filterListings,
  isMarketFiltered,
  listingFactsOf,
  listingHrefOf,
  marketCardsOf,
  marketOf,
  moneyWords,
  type ListingCategory,
  type ListingStatus,
  type ListingType,
  type MarketFilters,
  type NftListing,
} from "@/lib/admin/nft-market";
import type { NftKind } from "@/lib/admin/projects";
import { useNow } from "../chain/use-chain-stores";
import { Totals, type Total } from "../dashboard/parts";
import { useToday } from "../dashboard/period";
import { useAdminProjects } from "../projects/use-admin-projects";
import { LINK_INK, ListingStatusBadge, NftFacts, NftMintMark, NoMatch, PersonLink, RowMenu, Rows, STATUS_INK, useParamInAddress, usePagedBy } from "./nft-parts";

const TITLE = "Marketplace";
const HEADER_META = <Badge tone="neutral">Sample listings</Badge>;

export function MarketplacePage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Marketplace />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── The table ────────────────────────────────────────────────────────────────

/** Nine columns, as the Figma: a little less room either side of each, so they fit beside the sidebar. */
const CELL = "px-4 [@container(min-width:1120px)]:px-6";

function TitleCell({ l }: { l: NftListing }) {
  return (
    <span className="flex w-[208px] items-center gap-4 [@container(min-width:720px)_and_(max-width:1119.98px)]:w-[160px]">
      <PartThumb src={l.image} size={32} />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-md font-medium leading-md text-text-brand">{l.title}</span>
          <NftMintMark mint={l.mint} />
        </span>
        {l.use && <span className="truncate text-sm font-regular leading-sm text-text-secondary">{l.use}</span>}
      </span>
    </span>
  );
}

const COLUMNS: readonly Column<NftListing>[] = [
  { key: "title", label: "Title", className: CELL, cell: (l) => <TitleCell l={l} /> },
  {
    key: "creator",
    label: "Created by",
    className: CELL,
    cell: (l) => (
      <span className="block max-w-[160px] truncate">
        <PersonLink person={l.creator} quiet />
      </span>
    ),
  },
  { key: "category", label: "Category", className: CELL, cell: (l) => CATEGORY_WORD[l.category] },
  { key: "kind", label: "NFT Type", className: CELL, cell: (l) => KIND_SHORT[l.kind] },
  { key: "type", label: "Type", className: CELL, cell: (l) => LISTING_TYPE_WORD[l.type] },
  { key: "products", label: "No. of Products", className: CELL, numeric: true, cell: (l) => <span className="tabular-nums">{l.products}</span> },
  { key: "price", label: "Price", className: CELL, cell: (l) => <span className="whitespace-nowrap tabular-nums">{moneyWords(l.price, l.token)}</span> },
  { key: "date", label: "Date", className: CELL, cell: (l) => <span className="whitespace-nowrap tabular-nums">{dayWords(l.listedAt)}</span> },
  { key: "status", label: "Status", className: CELL, cell: (l) => <ListingStatusBadge status={l.status} /> },
];

const rowLabelOf = (l: NftListing) =>
  `${l.title}${l.use ? `, ${l.use}` : ""}, ${KIND_WORD[l.kind]}, ${MINT_MARK_WORD[l.mint]}, ${LISTING_STATUS_WORD[l.status]}, ${l.linked ? "open in Projects & Products" : "NFT details"}`;

// ── The page ─────────────────────────────────────────────────────────────────

const CATEGORY_OF = new Map((["project", "product"] as const).map((c) => [CATEGORY_WORD[c], c] as const));
const KIND_OF = new Map(NFT_KINDS.map((k) => [KIND_SHORT[k], k] as const));
const TYPE_OF = new Map((["public", "private"] as const).map((t) => [LISTING_TYPE_WORD[t], t] as const));
const STATUS_OF = new Map(LISTING_STATUSES.map((s) => [LISTING_STATUS_WORD[s], s] as const));

function Marketplace() {
  const today = useToday();
  const now = useNow();
  const details = useParamInAddress("nft");
  const [filters, setFilters] = React.useState<MarketFilters>(NO_MARKET_FILTERS);

  const { store } = useAdminProjects();
  const market = React.useMemo(() => (today && now && store ? marketOf(today, now, store) : null), [today, now, store]);
  const listed = React.useMemo(() => (market ? filterListings(market.listings, filters) : []), [market, filters]);
  const cards = React.useMemo(() => (market ? marketCardsOf(market.listings, market.sales, filters.range) : null), [market, filters.range]);
  const resetKey = `${filters.q}|${filters.category}|${filters.kind}|${filters.type}|${filters.status}|${filters.range?.from ?? ""}|${filters.range?.to ?? ""}`;
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, resetKey);

  if (!market || !cards) return <Loading />;

  if (market.listings.length === 0) {
    return (
      <>
        <PageHeader title={TITLE} meta={HEADER_META} />
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={Store01Icon} size={32} />}
            title="No Marketplace projects or products found"
            body="A listing shows here once a creator puts a project or a product on the Marketplace."
          />
        </div>
      </>
    );
  }

  const open = details.id ? (market.listings.find((l) => l.id === details.id) ?? null) : null;

  return (
    <>
      <PageHeader title={TITLE} meta={HEADER_META} />
      <div className="flex flex-col gap-[var(--layout-gutter)]">
        <Cards cards={cards} range={filters.range} />
        <div className="flex flex-col gap-8">
          <Toolbar filters={filters} onFilters={setFilters} />
          {listed.length > 0 ? (
            <>
              <DataTable<NftListing>
                caption="Marketplace listings"
                columns={COLUMNS}
                rows={pageRows}
                rowKey={(l) => l.id}
                hrefOf={(l) => listingHrefOf(l) ?? details.hrefWith(l.id)}
                rowLabel={rowLabelOf}
                menuOf={(l) => (
                  <RowMenu label={`Actions for ${l.title}${l.use ? `, ${l.use}` : ""}, ${KIND_WORD[l.kind]}`} items={[{ id: "details", label: "View Details", onSelect: () => details.open(l.id) }]} />
                )}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <NoMatch words={noMatchWords(filters)} onClear={() => setFilters(NO_MARKET_FILTERS)} />
          )}
        </div>
      </div>

      {open && <ListingDetails key={open.id} l={open} onClose={details.close} />}
    </>
  );
}

function noMatchWords(f: MarketFilters): string {
  const q = f.q.trim();
  const parts = [
    f.category !== "all" ? `in ${CATEGORY_WORD[f.category]}` : null,
    f.kind !== "all" ? `of ${KIND_WORD[f.kind]}` : null,
    f.type !== "all" ? `that are ${LISTING_TYPE_WORD[f.type]}` : null,
    f.status !== "all" ? `with the status ${LISTING_STATUS_WORD[f.status]}` : null,
    f.range ? `listed ${rangeLabel(f.range)}` : null,
  ].filter(Boolean);
  if (q) return `No listings match “${q}”${parts.length ? ` ${parts.join(", ")}` : ""}.`;
  return isMarketFiltered(f) ? `No listings ${parts.join(", ")}.` : "No listings.";
}

// ── The Figma's four cards ───────────────────────────────────────────────────

function Cards({ cards, range }: { cards: ReturnType<typeof marketCardsOf>; range: DayRange | null }) {
  const when = range ? `Listed ${rangeLabel(range)}` : "Since launch";
  const items: Total[] = [
    { label: "Total Listings", value: countWords(cards.total), note: when },
    { label: "Active Listings", value: countWords(cards.active), note: "Still for sale" },
    { label: "Sold Out & Transferred Listings", value: countWords(cards.closed), note: "Every copy sold, or the Main NFT bought" },
    { label: "Total Value", value: cards.value, note: "What these listings sold for so far" },
  ];
  return <Totals label="Marketplace listings" items={items} />;
}

// ── Search and the filters ───────────────────────────────────────────────────

function Toolbar({ filters, onFilters }: { filters: MarketFilters; onFilters: (f: MarketFilters) => void }) {
  const set = <K extends keyof MarketFilters>(k: K, v: MarketFilters[K]) => onFilters({ ...filters, [k]: v });
  return (
    // Search on the left, the Figma's five chips on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search by project name"
        aria-label="Search by project or product name, creator or NFT ID"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <FilterMenu
          name="Category"
          mode="one"
          anyLabel="All"
          options={(["project", "product"] as const).map((c) => CATEGORY_WORD[c])}
          value={filters.category === "all" ? null : CATEGORY_WORD[filters.category]}
          onChange={(v) => set("category", ((v ? CATEGORY_OF.get(v) : undefined) ?? "all") as ListingCategory | "all")}
          pickedLabel={(v) => `Category · ${v}`}
        />
        <FilterMenu
          name="NFT Type"
          mode="one"
          anyLabel="All"
          options={NFT_KINDS.map((k) => KIND_SHORT[k])}
          value={filters.kind === "all" ? null : KIND_SHORT[filters.kind]}
          onChange={(v) => set("kind", ((v ? KIND_OF.get(v) : undefined) ?? "all") as NftKind | "all")}
          pickedLabel={(v) => `NFT Type · ${v}`}
        />
        <FilterMenu
          name="Type"
          mode="one"
          anyLabel="All"
          options={(["public", "private"] as const).map((t) => LISTING_TYPE_WORD[t])}
          value={filters.type === "all" ? null : LISTING_TYPE_WORD[filters.type]}
          onChange={(v) => set("type", ((v ? TYPE_OF.get(v) : undefined) ?? "all") as ListingType | "all")}
          pickedLabel={(v) => `Type · ${v}`}
        />
        <FilterMenu
          name="Status"
          mode="one"
          anyLabel="All"
          options={LISTING_STATUSES.map((s) => LISTING_STATUS_WORD[s])}
          value={filters.status === "all" ? null : LISTING_STATUS_WORD[filters.status]}
          onChange={(v) => set("status", ((v ? STATUS_OF.get(v) : undefined) ?? "all") as ListingStatus | "all")}
          pickedLabel={(v) => `Status · ${v}`}
        />
        <DateRangeFilter value={filters.range} onChange={(r) => set("range", r)} />
      </div>
    </div>
  );
}

// ── NFT Details ──────────────────────────────────────────────────────────────

/** The Figma's popup: its 12 rows (10 for a Main NFT) from the module; Title and Created by are links, the
 *  Status its tone's words. */
function ListingDetails({ l, onClose }: { l: NftListing; onClose: () => void }) {
  const href = listingHrefOf(l);
  const rows: [React.ReactNode, React.ReactNode][] = listingFactsOf(l).map((f) => {
    if (f.label === "Title" && href)
      return [
        f.label,
        <Link key="t" href={href} className={LINK_INK}>
          {f.value}
        </Link>,
      ];
    if (f.label === "Created by") return [f.label, <PersonLink key="c" person={l.creator} />];
    if (f.label === "Status") return [f.label, <span key="s" className={STATUS_INK[l.status]}>{f.value}</span>];
    if (f.label === "Listing Date" || f.label === "NFT ID") return [f.label, <span key={f.label} className="tabular-nums">{f.value}</span>];
    return [f.label, f.value];
  });
  return (
    <ModalFrame open onClose={onClose} title="NFT Details" size="sm" sheet>
      <NftFacts rows={rows} label={`${KIND_WORD[l.kind]} of ${l.title}`} />
    </ModalFrame>
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={HEADER_META} />
      <div aria-busy="true" aria-label="Loading listings" className="flex flex-col gap-[var(--layout-gutter)]">
        <Skeleton className="h-[112px] w-full rounded-2xl" />
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[560px] rounded-lg" />
        </div>
        <Rows label="Loading listings" />
      </div>
    </>
  );
}
