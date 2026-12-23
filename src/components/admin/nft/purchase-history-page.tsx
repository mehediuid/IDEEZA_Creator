"use client";

// NFT Marketplace › Purchase History (Figma Super Admin V2 › "NFT Purchase History", 12511:29520: the list
// 12511:29521, its hover 12511:29695, the NFT Type and Type menus 12511:29863 / 30032, the Date Range
// calendar 12511:30201 → 12760:300178 → 12760:301784, the download menu 12511:30370, the row's ⋮
// 12511:30539, the NFT Details popup 12511:30708, the blank state 12511:29689), every frame in the panel's
// own parts, laid out as Withdraw Request is.
// - Header: "Purchase History", "Sample purchases" (read-only: no main button).
// - The Figma's four cards: IDEEZA Total Revenue (its 2.5% of the sales in the Date Range) · Total Sale NFT
//   (the NFTs bought then) · Total Active NFT Project · Total Active NFT Product (listings still for sale,
//   now).
// - Toolbar: "Search by NFT ID" (also the title, buyer or seller); NFT Type and Type (single-choice, All
//   first; a picked chip names its pick); the Date Range calendar (the blog list's own); the download icon
//   with PDF · CSV · XLSX of the rows shown.
// - The table (freelance DataTable): NFT ID (brand ink; the row opens NFT Details, ?sale=<id>, Back closes
//   it) · NFT Type · Type · Buyer · Seller · Sale Price · IDEEZA Fee (the amount and a "2.5%" badge) · Date ·
//   ⋮ View Details · Export (this one sale as a one-page PDF); 12 a page.
// - NFT Details: the Figma's 13 rows (11 for a Main NFT), Title, Buyer and Seller as links where they lead
//   somewhere, the download icon beside the title (the same one-sale PDF).
// - Loading = DS Skeleton rows; no purchase at all = the Figma's blank state (a DS StateCard, its words made
//   English); nothing matching = the no-match line with Clear filters.
// Decisions (shared): IDEEZA's fee is the creator side's 2.5% of every sale (the Figma's 70% exists nowhere);
// prices in the sale's own token; dates in the module's words. Prototype only: lib/admin/nft-market.ts.

import * as React from "react";
import Link from "next/link";
import { Download04Icon, ShoppingBasket01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, IconButton, ModalFrame, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { DateRangeFilter } from "@/components/blog/list/date-range-filter";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { rangeLabel, type DayRange } from "@/lib/blog/date-range";
import { countWords } from "@/lib/admin/income-actions";
import {
  FEE_WORDS,
  KIND_SHORT,
  KIND_WORD,
  LISTING_TYPE_WORD,
  NO_SALE_FILTERS,
  dayWords,
  exportFileOf,
  exportNameOf,
  filterSales,
  isSaleFiltered,
  listingHrefOf,
  marketOf,
  moneyWords,
  nftIdWords,
  saleCardsOf,
  saleFactsOf,
  saleFileNameOf,
  saleFileOf,
  type ExportKind,
  type ListingType,
  type NftSale,
  type SaleFilters,
} from "@/lib/admin/nft-market";
import type { NftKind } from "@/lib/admin/projects";
import { useNow } from "../chain/use-chain-stores";
import { Totals, type Total } from "../dashboard/parts";
import { useToday } from "../dashboard/period";
import { useAdminProjects } from "../projects/use-admin-projects";
import { ExportMenu, saveFile } from "../finance/income/income-parts";
import { LINK_INK, NftFacts, NoMatch, PersonLink, RowMenu, Rows, TAP, useParamInAddress, usePagedBy } from "./nft-parts";

const TITLE = "Purchase History";
const HEADER_META = <Badge tone="neutral">Sample purchases</Badge>;

export function PurchaseHistoryPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <PurchaseHistory />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── The table ────────────────────────────────────────────────────────────────

/** The fee and its share, as the Figma: the amount, then a small grey badge. */
function FeeCell({ s }: { s: NftSale }) {
  return (
    <span className="inline-flex items-center gap-3 whitespace-nowrap">
      <span className="tabular-nums">{moneyWords(s.fee, s.token)}</span>
      <Badge tone="neutral">{FEE_WORDS}</Badge>
    </span>
  );
}

const CELL = "px-4 [@container(min-width:1120px)]:px-6";

const COLUMNS: readonly Column<NftSale>[] = [
  { key: "id", label: "NFT ID", className: CELL, cell: (s) => <span className="whitespace-nowrap font-medium tabular-nums text-text-brand">{nftIdWords(s.listing.nftId)}</span> },
  { key: "kind", label: "NFT Type", className: CELL, cell: (s) => KIND_SHORT[s.listing.kind] },
  { key: "type", label: "Type", className: CELL, cell: (s) => LISTING_TYPE_WORD[s.listing.type] },
  { key: "buyer", label: "Buyer", className: CELL, cell: (s) => <span className="block max-w-[160px] truncate">{s.buyer.name}</span> },
  { key: "seller", label: "Seller", className: CELL, cell: (s) => <span className="block max-w-[160px] truncate">{s.seller.name}</span> },
  { key: "price", label: "Sale Price", className: CELL, cell: (s) => <span className="whitespace-nowrap tabular-nums">{moneyWords(s.price, s.token)}</span> },
  { key: "fee", label: "IDEEZA Fee", className: CELL, cell: (s) => <FeeCell s={s} /> },
  { key: "date", label: "Date", className: CELL, cell: (s) => <span className="whitespace-nowrap tabular-nums">{dayWords(s.at)}</span> },
];

const rowLabelOf = (s: NftSale) =>
  `${nftIdWords(s.listing.nftId)}, ${KIND_WORD[s.listing.kind]} of ${s.listing.title}, bought by ${s.buyer.name} for ${moneyWords(s.price, s.token)}, NFT details`;

// ── The page ─────────────────────────────────────────────────────────────────

/** The Figma's order in this menu: Main, Virtual, Physical. */
const KINDS: readonly NftKind[] = ["main", "virtual", "physical"];
const KIND_OF = new Map(KINDS.map((k) => [KIND_SHORT[k], k] as const));
const TYPE_OF = new Map((["public", "private"] as const).map((t) => [LISTING_TYPE_WORD[t], t] as const));

function PurchaseHistory() {
  const today = useToday();
  const now = useNow();
  const toast = usePostToast();
  const details = useParamInAddress("sale");
  const [filters, setFilters] = React.useState<SaleFilters>(NO_SALE_FILTERS);

  const { store } = useAdminProjects();
  const market = React.useMemo(() => (today && now && store ? marketOf(today, now, store) : null), [today, now, store]);
  const listed = React.useMemo(() => (market ? filterSales(market.sales, filters) : []), [market, filters]);
  const cards = React.useMemo(() => (market ? saleCardsOf(market.sales, market.listings, filters.range) : null), [market, filters.range]);
  const resetKey = `${filters.q}|${filters.kind}|${filters.type}|${filters.range?.from ?? ""}|${filters.range?.to ?? ""}`;
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, resetKey);

  if (!market || !cards || !today) return <Loading />;

  if (market.sales.length === 0) {
    return (
      <>
        <PageHeader title={TITLE} meta={HEADER_META} />
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={ShoppingBasket01Icon} size={32} />}
            title="No NFT purchases found"
            body="A purchase shows here once someone buys an NFT on the Marketplace."
          />
        </div>
      </>
    );
  }

  const exportOne = (s: NftSale) => {
    const name = saleFileNameOf(s);
    saveFile(saleFileOf(s), "pdf", name);
    toast(`${name} is downloading.`);
  };
  const download = (kind: ExportKind) => {
    const name = exportNameOf(today, kind);
    const period = filters.range ? rangeLabel(filters.range) : "All dates";
    saveFile(exportFileOf(listed, kind, period, new Date()), kind, name);
    toast(`${name} is downloading: ${countWords(listed.length)} ${listed.length === 1 ? "purchase" : "purchases"}.`);
  };

  const open = details.id ? (market.sales.find((s) => s.id === details.id) ?? null) : null;

  return (
    <>
      <PageHeader title={TITLE} meta={HEADER_META} />
      <div className="flex flex-col gap-[var(--layout-gutter)]">
        <Cards cards={cards} range={filters.range} />
        <div className="flex flex-col gap-8">
          <Toolbar filters={filters} onFilters={setFilters} canDownload={listed.length > 0} onDownload={download} />
          {listed.length > 0 ? (
            <>
              <DataTable<NftSale>
                caption="NFT purchases"
                columns={COLUMNS}
                rows={pageRows}
                rowKey={(s) => s.id}
                hrefOf={(s) => details.hrefWith(s.id)}
                linkScroll={false}
                rowLabel={rowLabelOf}
                menuOf={(s) => (
                  <RowMenu
                    label={`Actions for ${nftIdWords(s.listing.nftId)}, bought by ${s.buyer.name}`}
                    items={[
                      { id: "details", label: "View Details", onSelect: () => details.open(s.id) },
                      { id: "export", label: "Export", hint: "This purchase as a PDF", onSelect: () => exportOne(s) },
                    ]}
                  />
                )}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <NoMatch words={noMatchWords(filters)} onClear={() => setFilters(NO_SALE_FILTERS)} />
          )}
        </div>
      </div>

      {open && <SaleDetails key={open.id} s={open} onClose={details.close} onDownload={() => exportOne(open)} />}
    </>
  );
}

function noMatchWords(f: SaleFilters): string {
  const q = f.q.trim();
  const parts = [
    f.kind !== "all" ? `of ${KIND_WORD[f.kind]}` : null,
    f.type !== "all" ? `that are ${LISTING_TYPE_WORD[f.type]}` : null,
    f.range ? `bought ${rangeLabel(f.range)}` : null,
  ].filter(Boolean);
  if (q) return `No purchases match “${q}”${parts.length ? ` ${parts.join(", ")}` : ""}.`;
  return isSaleFiltered(f) ? `No purchases ${parts.join(", ")}.` : "No purchases.";
}

// ── The Figma's four cards ───────────────────────────────────────────────────

function Cards({ cards, range }: { cards: ReturnType<typeof saleCardsOf>; range: DayRange | null }) {
  const when = range ? rangeLabel(range) : "Since launch";
  const items: Total[] = [
    { label: "IDEEZA Total Revenue", value: cards.revenue, note: `${FEE_WORDS} of every sale · ${when}` },
    { label: "Total Sale NFT", value: countWords(cards.sales), note: range ? `Bought ${when}` : when },
    { label: "Total Active NFT Project", value: countWords(cards.activeProjects), note: "Now" },
    { label: "Total Active NFT Product", value: countWords(cards.activeProducts), note: "Now" },
  ];
  return <Totals label="NFT purchases" items={items} />;
}

// ── Search, the filters, Download ────────────────────────────────────────────

function Toolbar({
  filters,
  onFilters,
  canDownload,
  onDownload,
}: {
  filters: SaleFilters;
  onFilters: (f: SaleFilters) => void;
  canDownload: boolean;
  onDownload: (kind: ExportKind) => void;
}) {
  const set = <K extends keyof SaleFilters>(k: K, v: SaleFilters[K]) => onFilters({ ...filters, [k]: v });
  return (
    // Search on the left, the chips and Download on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search by NFT ID"
        aria-label="Search by NFT ID, title, buyer or seller"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <FilterMenu
          name="NFT Type"
          mode="one"
          anyLabel="All"
          options={KINDS.map((k) => KIND_SHORT[k])}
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
        <DateRangeFilter value={filters.range} onChange={(r) => set("range", r)} />
        <ExportMenu label="Download the purchases shown" onExport={onDownload} disabled={!canDownload} />
      </div>
    </div>
  );
}

// ── NFT Details ──────────────────────────────────────────────────────────────

/** The download beside the title (the Figma's chip), with its words in the DS Tooltip. */
function DownloadOne({ onDownload }: { onDownload: () => void }) {
  const { setAnchor, show, hide, node } = useHoverTip("Download as PDF");
  return (
    <span ref={setAnchor} onPointerEnter={show} onPointerLeave={() => hide()} onFocus={show} onBlur={() => hide(true)} className="inline-flex">
      <IconButton
        type="button"
        hierarchy="secondary"
        size="sm"
        icon={<Icon icon={Download04Icon} size={18} />}
        aria-label="Download as PDF"
        className={TAP}
        onClick={onDownload}
      />
      {node}
    </span>
  );
}

/** The Figma's popup: its 13 rows (11 for a Main NFT) from the module; Title, Buyer and Seller are links
 *  where they lead somewhere; IDEEZA Fee the amount and its badge. */
function SaleDetails({ s, onClose, onDownload }: { s: NftSale; onClose: () => void; onDownload: () => void }) {
  const l = s.listing;
  const href = listingHrefOf(l);
  const rows: [React.ReactNode, React.ReactNode][] = saleFactsOf(s).map((f) => {
    if (f.label === "Title" && href)
      return [
        f.label,
        <Link key="t" href={href} className={LINK_INK}>
          {f.value}
        </Link>,
      ];
    if (f.label === "Buyer") return [f.label, <PersonLink key="b" person={s.buyer} />];
    if (f.label === "Seller") return [f.label, <PersonLink key="s" person={s.seller} />];
    if (f.label === "IDEEZA Fee") return [f.label, <FeeCell key="f" s={s} />];
    if (f.label === "Listing Date" || f.label === "NFT ID" || f.label === "Sale Price") return [f.label, <span key={f.label} className="tabular-nums">{f.value}</span>];
    return [f.label, f.value];
  });
  return (
    <ModalFrame
      open
      onClose={onClose}
      title={
        <span className="inline-flex items-center gap-4">
          NFT Details
          <DownloadOne onDownload={onDownload} />
        </span>
      }
      size="sm"
      sheet
    >
      <NftFacts rows={rows} label={`${KIND_WORD[l.kind]} of ${l.title}, bought by ${s.buyer.name}`} />
    </ModalFrame>
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={HEADER_META} />
      <div aria-busy="true" aria-label="Loading purchases" className="flex flex-col gap-[var(--layout-gutter)]">
        <Skeleton className="h-[112px] w-full rounded-2xl" />
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[440px] rounded-lg" />
        </div>
        <Rows label="Loading purchases" />
      </div>
    </>
  );
}
