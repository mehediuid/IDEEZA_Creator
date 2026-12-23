// Super Admin › NFT Marketplace › Marketplace and Purchase History (Figma Super Admin V2 › "NFT
// Marketplace List" 12511:1821 and "NFT Purchase History" 12511:29520).
//
// Prototype only. The rows are the marketplace's one ledger (market-ledger.ts), which Income Sources, Users
// Cashflow and the Dashboard count too: the Marketplace rows of Users › Projects & Products (projects.ts) as
// that page shows them, and the platform's other creators' listings (no page of their own, so no link).
//   • A listing is a Main NFT, or a Physical NFT or Virtual NFT of the whole project or of one product, for
//     Personal or Business use. The Figma has no use column; a row names its use under the title (the
//     Figma's hidden caption line).
//   • Its price is the creator's own, in the listing's token (every sample lists in ETH): the Figma's
//     $IDZ appears nowhere on the creator side, and the Purchase History frame itself prices in ETH.
//   • A sale is a copy sold (or the Main NFT). IDEEZA's fee is the creator side's 2.5% on every sale
//     (lib/market/fee.ts), in the sale's token.
//   • Status in the Figma's words: Active, Transferred (the Main NFT sold), Sold Out (every copy sold). What
//     the admin restricted on Users › Projects & Products (the project, or the product) is off sale and
//     says so in that page's words, Restricted, then Removed; its past sales stay.
//     The mark by the title: Minted, Lazy Minted, Not Minted — the Main NFT's own mint; for copies,
//     each minted when it sells: none sold yet = Not Minted, some = Lazy Minted, all = Minted.
// Nothing here is kept in the browser: the admin only reads these pages.
//
// Relative imports only (node:test loads this).

import type { DayKey, DayRange } from "../blog/date-range";
import type { Coin } from "../wallet/types";
import { formatAmount, fromMicros, toMicros } from "../wallet/money";
import { personOf } from "./income";
import { ledgerOf, namedPersonOf, type LedgerListing } from "./market-ledger";
import { EMPTY_PROJECTS, KIND_WORD, STATUS_WORD, projectsOf, type AdminProjectsStore, type NftKind } from "./projects";
import { csvOf, pdfOf, xlsxOf, type Cell, type PdfColumn, type PdfRow } from "./table-export";

export type ListingCategory = "project" | "product";
export const CATEGORY_WORD: Record<ListingCategory, string> = { project: "Project", product: "Product" };
/** The table's NFT Type (the Figma's short words); the details say KIND_WORD ("Physical NFT"). */
export const KIND_SHORT: Record<NftKind, string> = { main: "Main", physical: "Physical", virtual: "Virtual" };
export { KIND_WORD };
export const NFT_KINDS: readonly NftKind[] = ["main", "physical", "virtual"];

export type ListingType = "public" | "private";
export const LISTING_TYPE_WORD: Record<ListingType, string> = { public: "Public", private: "Private" };

export type ListingStatus = "active" | "transferred" | "sold-out" | "restricted" | "removed";
export const LISTING_STATUSES: readonly ListingStatus[] = ["active", "transferred", "sold-out", "restricted", "removed"];
export const LISTING_STATUS_WORD: Record<ListingStatus, string> = { active: "Active", transferred: "Transferred", "sold-out": "Sold Out", restricted: STATUS_WORD.restricted, removed: STATUS_WORD.removed };

export type MintMark = "minted" | "lazy" | "none";
/** The Figma's tooltips over the mark. */
export const MINT_MARK_WORD: Record<MintMark, string> = { minted: "Minted", lazy: "Lazy Minted", none: "Not Minted" };

/** A person on these pages: a creator (from Users › Projects, `userId` opens User Management) or a buyer. */
export type NftPerson = { key: string; name: string; initials: string; email: string | null; color: string | null; userId: string | null };

export type NftListing = {
  /** "p7:physical:commercial:project". */
  id: string;
  /** It has a page in Users › Projects & Products (the other creators' listings have none). */
  linked: boolean;
  /** The Figma's NFT ID (#1004): the Main NFT's token when it has one, else the listing's number. */
  nftId: number;
  projectId: string;
  projectTitle: string;
  productId: string | null;
  /** The project's title, or the product's name. */
  title: string;
  /** "Personal use" / "Business use"; null for the Main NFT. */
  use: string | null;
  image: string | null;
  creator: NftPerson;
  category: ListingCategory;
  kind: NftKind;
  type: ListingType;
  /** No. of Products: the project's, or 1 for a product. */
  products: number;
  /** NFT Quantity: 1 for the Main NFT; null when the creator set no total (a Virtual NFT may be unlimited). */
  quantity: number | null;
  /** One NFT, as the creator listed it ("0.03"), and its token. */
  price: string;
  token: Coin;
  listedAt: number;
  day: DayKey;
  sold: number;
  /** When the Main NFT was bought or the last copy sold; null while some are left. */
  closedAt: number | null;
  status: ListingStatus;
  mint: MintMark;
};

export type NftSale = {
  /** "TX-1004-7". */
  id: string;
  listing: NftListing;
  buyer: NftPerson;
  seller: NftPerson;
  price: string;
  token: Coin;
  /** IDEEZA's 2.5%, in the sale's token. */
  fee: string;
  at: number;
  day: DayKey;
};

export const MARKET_FEE_BPS = 250;
export const FEE_WORDS = "2.5%";

// ── People ───────────────────────────────────────────────────────────────────

/** The person behind a ledger number: a creator or demo buyer by name (User Management's when they are
 *  there), else a sample person. */
const PERSONS = new Map<number, NftPerson>();
function nftPersonOf(n: number): NftPerson {
  const hit = PERSONS.get(n);
  if (hit) return hit;
  const k = namedPersonOf(n);
  const p = k ?? personOf(n);
  const out: NftPerson = { key: k ? `c:${k.id}` : `b:${n}`, name: p.name, initials: p.initials, email: p.email, color: k?.color ?? null, userId: k?.userId ?? null };
  if (PERSONS.size > 40000) PERSONS.clear();
  PERSONS.set(n, out);
  return out;
}

// ── The listings and their sales ─────────────────────────────────────────────

const FEES = new Map<string, string>();
/** IDEEZA's 2.5% of a price. */
function feeOf(price: string): string {
  let fee = FEES.get(price);
  if (fee === undefined) FEES.set(price, (fee = fromMicros(((toMicros(price) ?? BigInt(0)) * BigInt(MARKET_FEE_BPS)) / BigInt(10000))));
  return fee;
}

/** "6 of 50 sold" → [6, 50]; "1 sold" → [1, null]; "Sold" → [1, 1]; null → [0, null]. */
export function soldOf(s: string | null, kind: NftKind): [number, number | null] {
  if (kind === "main") return [s === "Sold" ? 1 : 0, 1];
  if (!s) return [0, null];
  const of = /^(\d+) of (\d+) sold$/.exec(s);
  if (of) return [Number(of[1]), Number(of[2])];
  const n = /^(\d+) sold$/.exec(s);
  return n ? [Number(n[1]), null] : [0, null];
}

function listingOf(l: LedgerListing, closedAt: number | null, page: { image: string | null; type: ListingType } | null): NftListing {
  const closed = l.kind === "main" ? l.sold > 0 : l.quantity !== null && l.sold >= l.quantity;
  return {
    id: l.id,
    linked: l.real,
    nftId: l.nftId,
    projectId: l.projectId,
    projectTitle: l.projectTitle,
    productId: l.productId,
    title: l.title,
    use: l.use,
    image: page?.image ?? null,
    creator: nftPersonOf(l.creator),
    category: l.productId ? "product" : "project",
    kind: l.kind,
    type: page?.type ?? "public",
    products: l.products,
    quantity: l.quantity,
    price: l.price,
    token: l.token,
    listedAt: l.listedAt,
    day: l.day,
    sold: l.sold,
    closedAt: closed ? closedAt : null,
    status: !closed ? "active" : l.kind === "main" ? "transferred" : "sold-out",
    mint: l.kind === "main" ? (l.minted || l.sold > 0 ? "minted" : "lazy") : l.sold === 0 ? "none" : closed ? "minted" : "lazy",
  };
}

type Built = { listings: NftListing[]; sales: NftSale[] };
const BUILT = new Map<DayKey, Built>();

/** The ledger as the two pages draw it, before anything the admin restricted. */
function builtOf(today: DayKey, now: number): Built {
  const hit = BUILT.get(today);
  if (hit) return hit;
  const ledger = ledgerOf(today, now);
  const projects = new Map(projectsOf(EMPTY_PROJECTS, today).map((p) => [p.id, p]));
  const last = new Map<LedgerListing, number>();
  for (const s of ledger.sales) last.set(s.listing, s.at);
  const of = new Map<LedgerListing, NftListing>();
  for (const l of ledger.listings) {
    const p = l.real ? projects.get(l.projectId) : undefined;
    const image = p ? (p.products.find((x) => x.id === l.productId)?.image ?? p.image) : null;
    of.set(l, listingOf(l, last.get(l) ?? null, p ? { image, type: p.type === "public" ? "public" : "private" } : null));
  }
  const sales = ledger.sales.map((s): NftSale => {
    const listing = of.get(s.listing)!;
    return { id: s.id, listing, buyer: nftPersonOf(s.buyer), seller: listing.creator, price: listing.price, token: listing.token, fee: feeOf(listing.price), at: s.at, day: s.day };
  });
  const built = { listings: [...of.values()].sort((a, b) => b.listedAt - a.listedAt), sales: sales.sort((a, b) => b.at - a.at) };
  if (BUILT.size > 6) BUILT.clear();
  BUILT.set(today, built);
  return built;
}

const SEEN = new WeakMap<AdminProjectsStore, { today: DayKey; built: Built }>();

/** Every listing and sale up to `today`, newest first, with what the admin restricted off sale. */
export function marketOf(today: DayKey, now: number, store: AdminProjectsStore = EMPTY_PROJECTS): Built {
  const base = builtOf(today, now);
  const hit = SEEN.get(store);
  if (hit && hit.today === today) return hit.built;
  const off = new Map<string, "restricted" | "removed">();
  for (const p of projectsOf(store, today)) {
    if (p.status !== "active") off.set(p.id, p.status);
    for (const [id, r] of Object.entries(p.productRestrictions)) if (r.status !== "active") off.set(`${p.id}/${id}`, r.status);
  }
  const changed = new Map<NftListing, NftListing>();
  for (const l of base.listings) {
    if (!l.linked || l.status !== "active") continue;
    const status = off.get(l.projectId) ?? (l.productId ? off.get(`${l.projectId}/${l.productId}`) : undefined);
    if (status) changed.set(l, { ...l, status });
  }
  const built = changed.size
    ? { listings: base.listings.map((l) => changed.get(l) ?? l), sales: base.sales.map((s) => (changed.has(s.listing) ? { ...s, listing: changed.get(s.listing)! } : s)) }
    : base;
  SEEN.set(store, { today, built });
  return built;
}

// ── Facts about a listing ────────────────────────────────────────────────────

/** Active NFT: the copies still for sale; null when the listing has no total. */
export const activeOf = (l: NftListing): number | null => (l.quantity === null ? null : Math.max(0, l.quantity - l.sold));
/** Total Price: the Main NFT's price, or every copy's (price × quantity); null with no total. */
export function totalPriceOf(l: NftListing): string | null {
  if (l.kind === "main") return l.price;
  if (l.quantity === null) return null;
  return fromMicros((toMicros(l.price) ?? BigInt(0)) * BigInt(l.quantity));
}
/** Where the title goes: the project's or the product's page in Users › Projects & Products; null for the
 *  other creators' listings, which have none. */
export const listingHrefOf = (l: Pick<NftListing, "projectId" | "productId" | "linked">) =>
  l.linked ? `/admin/users/projects/${l.projectId}${l.productId ? `/products/${l.productId}` : ""}` : null;
/** Where a person goes: their row in User Management, when they are there. */
export const personHrefOf = (p: NftPerson) => (p.userId ? `/admin/users/management?user=${encodeURIComponent(p.userId)}` : null);

// ── Words ────────────────────────────────────────────────────────────────────

export const moneyWords = (amount: string, token: Coin) => formatAmount(amount, token);
export const nftIdWords = (n: number) => `#${n}`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "8-Sep-2024", the Figma's date. */
export function dayWords(at: number): string {
  const d = new Date(at);
  return `${d.getDate()}-${MONTHS[d.getMonth()]}-${d.getFullYear()}`;
}
/** "8-Sep-2024 | 03:10 PM", the Figma's Listing Date. */
export function dateTimeWords(at: number): string {
  const d = new Date(at);
  const h = d.getHours() % 12 || 12;
  return `${dayWords(at)} | ${String(h).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} ${d.getHours() < 12 ? "AM" : "PM"}`;
}
/** Sums by token: "0.4 ETH" or "0.4 ETH + 12 USDC". */
export function sumWords(parts: readonly { amount: string; token: Coin }[]): string {
  const by = new Map<Coin, bigint>();
  for (const p of parts) by.set(p.token, (by.get(p.token) ?? BigInt(0)) + (toMicros(p.amount) ?? BigInt(0)));
  if (!by.size) return formatAmount("0", "ETH");
  return [...by].map(([t, m]) => formatAmount(fromMicros(m), t)).join(" + ");
}

// ── Marketplace: filters and cards ───────────────────────────────────────────

export type MarketFilters = {
  q: string;
  category: ListingCategory | "all";
  kind: NftKind | "all";
  type: ListingType | "all";
  status: ListingStatus | "all";
  range: DayRange | null;
};
export const NO_MARKET_FILTERS: MarketFilters = { q: "", category: "all", kind: "all", type: "all", status: "all", range: null };

const inRange = (d: DayKey, r: DayRange | null) => !r || (d >= r.from && d <= r.to);
const wordsOf = (q: string) => q.trim().toLowerCase().replace(/#/g, "").split(/\s+/).filter(Boolean);

/** The rows a search and the filters keep: a project or product name (or the creator, or the NFT ID). */
export function filterListings(rows: readonly NftListing[], f: MarketFilters): NftListing[] {
  const words = wordsOf(f.q);
  return rows.filter((l) => {
    if (f.category !== "all" && l.category !== f.category) return false;
    if (f.kind !== "all" && l.kind !== f.kind) return false;
    if (f.type !== "all" && l.type !== f.type) return false;
    if (f.status !== "all" && l.status !== f.status) return false;
    if (!inRange(l.day, f.range)) return false;
    if (!words.length) return true;
    const hay = `${l.title} ${l.projectTitle} ${l.creator.name} ${l.nftId}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
export const isMarketFiltered = (f: MarketFilters) =>
  f.q.trim() !== "" || f.category !== "all" || f.kind !== "all" || f.type !== "all" || f.status !== "all" || f.range !== null;

export type MarketCards = { total: number; active: number; closed: number; value: string };
/** The Figma's four cards over the listings made in the Date Range: how many, how many still on sale,
 *  how many sold out or transferred, and what they sold for so far ("Total Value"). */
export function marketCardsOf(listings: readonly NftListing[], sales: readonly NftSale[], range: DayRange | null): MarketCards {
  const rows = listings.filter((l) => inRange(l.day, range));
  const ids = new Set(rows.map((l) => l.id));
  return {
    total: rows.length,
    active: rows.filter((l) => l.status === "active").length,
    closed: rows.filter((l) => l.status === "transferred" || l.status === "sold-out").length,
    value: sumWords(sales.filter((s) => ids.has(s.listing.id)).map((s) => ({ amount: s.price, token: s.token }))),
  };
}

// ── Purchase History: filters and cards ──────────────────────────────────────

export type SaleFilters = { q: string; kind: NftKind | "all"; type: ListingType | "all"; range: DayRange | null };
export const NO_SALE_FILTERS: SaleFilters = { q: "", kind: "all", type: "all", range: null };

/** The rows a search (the NFT ID, or a name) and the filters keep. */
export function filterSales(rows: readonly NftSale[], f: SaleFilters): NftSale[] {
  const words = wordsOf(f.q);
  return rows.filter((s) => {
    if (f.kind !== "all" && s.listing.kind !== f.kind) return false;
    if (f.type !== "all" && s.listing.type !== f.type) return false;
    if (!inRange(s.day, f.range)) return false;
    if (!words.length) return true;
    const hay = `${s.listing.nftId} ${s.listing.title} ${s.buyer.name} ${s.seller.name}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
export const isSaleFiltered = (f: SaleFilters) => f.q.trim() !== "" || f.kind !== "all" || f.type !== "all" || f.range !== null;

export type SaleCards = { revenue: string; sales: number; activeProjects: number; activeProducts: number };
/** The Figma's four cards: IDEEZA's fees and the NFTs sold in the Date Range, and today's active
 *  listings of a project and of a product. */
export function saleCardsOf(sales: readonly NftSale[], listings: readonly NftListing[], range: DayRange | null): SaleCards {
  const rows = sales.filter((s) => inRange(s.day, range));
  return {
    revenue: sumWords(rows.map((s) => ({ amount: s.fee, token: s.token }))),
    sales: rows.length,
    activeProjects: listings.filter((l) => l.status === "active" && l.category === "project").length,
    activeProducts: listings.filter((l) => l.status === "active" && l.category === "product").length,
  };
}

// ── Files ────────────────────────────────────────────────────────────────────

export type ExportKind = "pdf" | "csv" | "xlsx";
export const exportNameOf = (today: DayKey, kind: ExportKind) => `ideeza-nft-purchase-history-${today}.${kind}`;
export const saleFileNameOf = (s: NftSale) => `ideeza-nft-${s.listing.nftId}-${s.id.toLowerCase()}.pdf`;

const HEAD = ["NFT ID", "Title", "Category", "NFT Type", "Type", "Buyer", "Seller", "Sale Price", "IDEEZA Fee", "Date"] as const;
function cellsOf(s: NftSale): Cell[] {
  const l = s.listing;
  return [
    nftIdWords(l.nftId),
    l.use ? `${l.title} (${l.use})` : l.title,
    CATEGORY_WORD[l.category],
    KIND_WORD[l.kind],
    LISTING_TYPE_WORD[l.type],
    s.buyer.name,
    s.seller.name,
    moneyWords(s.price, s.token),
    `${moneyWords(s.fee, s.token)} (${FEE_WORDS})`,
    dateTimeWords(s.at),
  ];
}

/** The rows shown as a PDF, CSV or XLSX; `period` is the line under the title. */
export function exportFileOf(rows: readonly NftSale[], kind: ExportKind, period: string, now: Date): Uint8Array {
  if (kind === "csv") return new TextEncoder().encode("\uFEFF" + csvOf([["Purchase History"], [period], [...HEAD], ...rows.map(cellsOf)]));
  if (kind === "xlsx") return xlsxOf([[...HEAD], ...rows.map(cellsOf)], "Purchase History", now);
  const cols: PdfColumn[] = [
    ["NFT ID", 40],
    ["Title", 140],
    ["NFT Type", 66],
    ["Type", 40],
    ["Buyer", 96],
    ["Seller", 96],
    ["Sale Price", 70, true],
    ["IDEEZA Fee", 90, true],
    ["Date", 100],
  ];
  const body: PdfRow[] = rows.map((s) => {
    const c = cellsOf(s).map(String);
    return { cells: [c[0]!, c[1]!, c[3]!, c[4]!, c[5]!, c[6]!, c[7]!, c[8]!, c[9]!] };
  });
  return pdfOf(cols, body, `Purchase History · ${period}`, "No purchases in this period.");
}

/** The details of one sale as a one-page PDF (the row's Export and the details' download). */
export function saleFileOf(s: NftSale): Uint8Array {
  const rows: [string, string][] = saleFactsOf(s).map((f) => [f.label, f.value]);
  return pdfOf(
    [
      ["Detail", 130],
      ["Value", 600],
    ],
    rows.map(([a, b]) => ({ cells: [a, b] })),
    `NFT Details · ${nftIdWords(s.listing.nftId)}`,
    "",
  );
}

// ── The details popups ───────────────────────────────────────────────────────

export type Fact = { label: string; value: string };

/** The Marketplace's "NFT Details": 12 rows, 10 for a Main NFT (no NFT Quantity or Active NFT). */
export function listingFactsOf(l: NftListing): Fact[] {
  const total = totalPriceOf(l);
  const active = activeOf(l);
  return [
    { label: "NFT ID", value: nftIdWords(l.nftId) },
    { label: "Title", value: l.title },
    { label: "Created by", value: l.creator.name },
    { label: "Category", value: CATEGORY_WORD[l.category] },
    { label: "NFT Type", value: l.use ? `${KIND_WORD[l.kind]} · ${l.use}` : KIND_WORD[l.kind] },
    { label: "Project/Product Type", value: LISTING_TYPE_WORD[l.type] },
    { label: "No. of Products", value: String(l.products) },
    ...(l.kind === "main"
      ? []
      : [
          { label: "NFT Quantity", value: l.quantity === null ? "No total set" : String(l.quantity) },
          { label: "Active NFT", value: active === null ? "No total set" : String(active) },
        ]),
    { label: "Total Price", value: total === null ? `${moneyWords(l.price, l.token)} each` : moneyWords(total, l.token) },
    { label: "Listing Date", value: dateTimeWords(l.listedAt) },
    { label: "Status", value: LISTING_STATUS_WORD[l.status] },
  ];
}

/** Purchase History's "NFT Details" (the Figma's 13 rows; a Main NFT has no NFT Quantity or Active NFT). */
export function saleFactsOf(s: NftSale): Fact[] {
  const l = s.listing;
  const active = activeOf(l);
  return [
    { label: "NFT ID", value: nftIdWords(l.nftId) },
    { label: "Title", value: l.title },
    { label: "Buyer", value: s.buyer.name },
    { label: "Seller", value: s.seller.name },
    { label: "Category", value: CATEGORY_WORD[l.category] },
    { label: "NFT Type", value: l.use ? `${KIND_WORD[l.kind]} · ${l.use}` : KIND_WORD[l.kind] },
    { label: "Project/Product Type", value: LISTING_TYPE_WORD[l.type] },
    { label: "No. of Products", value: String(l.products) },
    ...(l.kind === "main"
      ? []
      : [
          { label: "NFT Quantity", value: l.quantity === null ? "No total set" : String(l.quantity) },
          { label: "Active NFT", value: active === null ? "No total set" : String(active) },
        ]),
    { label: "Sale Price", value: moneyWords(s.price, s.token) },
    { label: "IDEEZA Fee", value: `${moneyWords(s.fee, s.token)} (${FEE_WORDS})` },
    { label: "Listing Date", value: dateTimeWords(l.listedAt) },
  ];
}

