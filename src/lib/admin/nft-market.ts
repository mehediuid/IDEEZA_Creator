// Super Admin › NFT Marketplace › Marketplace and Purchase History (Figma Super Admin V2 › "NFT
// Marketplace List" 12511:1821 and "NFT Purchase History" 12511:29520).
//
// Prototype only. The rows are the Marketplace Users › Projects & Products already shows (projects.ts),
// so the two pages agree with it:
//   • A listing is one of a project's Marketplace rows (AdminOffer): its Main NFT, or a Physical NFT or
//     Virtual NFT of the whole project or of one product, for Personal or Business use. The Figma has no
//     use column; a row names its use under the title (the Figma's hidden caption line).
//   • Its price is the creator's own, in the listing's token (every sample lists in ETH): the Figma's
//     $IDZ appears nowhere on the creator side, and the Purchase History frame itself prices in ETH.
//   • A sale is a copy sold (or the Main NFT): the buyers Users › Projects names first (Mira, Leo, Sam,
//     at their own times), then sample people for the rest of the row's "6 of 50 sold". IDEEZA's fee is
//     the creator side's 2.5% on every sale (lib/market/fee.ts), in the sale's token.
//   • Status in the Figma's words: Active, Transferred (the Main NFT sold), Sold Out (every copy sold).
//     The mark by the title: Minted, Lazy Minted, Not Minted — the Main NFT's own mint; for copies,
//     each minted when it sells: none sold yet = Not Minted, some = Lazy Minted, all = Minted.
// Nothing here is kept in the browser: the admin only reads these pages.
//
// Relative imports only (node:test loads this).

import { dayKey, type DayKey, type DayRange } from "../blog/date-range";
import type { Coin } from "../wallet/types";
import { formatAmount, fromMicros, toMicros } from "../wallet/money";
import { mix, personOf } from "./income";
import { EMPTY_PROJECTS, KIND_WORD, projectsOf, type AdminPerson, type NftKind } from "./projects";
import { csvOf, pdfOf, xlsxOf, type Cell, type PdfColumn, type PdfRow } from "./table-export";

export type ListingCategory = "project" | "product";
export const CATEGORY_WORD: Record<ListingCategory, string> = { project: "Project", product: "Product" };
/** The table's NFT Type (the Figma's short words); the details say KIND_WORD ("Physical NFT"). */
export const KIND_SHORT: Record<NftKind, string> = { main: "Main", physical: "Physical", virtual: "Virtual" };
export { KIND_WORD };
export const NFT_KINDS: readonly NftKind[] = ["main", "physical", "virtual"];

export type ListingType = "public" | "private";
export const LISTING_TYPE_WORD: Record<ListingType, string> = { public: "Public", private: "Private" };

export type ListingStatus = "active" | "transferred" | "sold-out";
export const LISTING_STATUSES: readonly ListingStatus[] = ["active", "transferred", "sold-out"];
export const LISTING_STATUS_WORD: Record<ListingStatus, string> = { active: "Active", transferred: "Transferred", "sold-out": "Sold Out" };

export type MintMark = "minted" | "lazy" | "none";
/** The Figma's tooltips over the mark. */
export const MINT_MARK_WORD: Record<MintMark, string> = { minted: "Minted", lazy: "Lazy Minted", none: "Not Minted" };

/** A person on these pages: a creator (from Users › Projects, `userId` opens User Management) or a buyer. */
export type NftPerson = { key: string; name: string; initials: string; email: string | null; color: string | null; userId: string | null };

export type NftListing = {
  /** "p7:physical:commercial:project". */
  id: string;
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
};

export const MARKET_FEE_BPS = 250;
export const FEE_WORDS = "2.5%";

// ── People ───────────────────────────────────────────────────────────────────

const creatorOf = (p: AdminPerson): NftPerson => ({ key: `c:${p.id}`, name: p.name, initials: p.initials, email: p.email, color: p.color, userId: p.userId });
function buyerOf(n: number): NftPerson {
  const p = personOf(n);
  return { key: `b:${n}`, name: p.name, initials: p.initials, email: p.email, color: null, userId: null };
}

// ── The listings and their sales ─────────────────────────────────────────────

const HOUR = 3600000;
const DAY = 24 * HOUR;
const FEE = (price: string) => fromMicros(((toMicros(price) ?? BigInt(0)) * BigInt(MARKET_FEE_BPS)) / BigInt(10000));

/** "0.03 ETH" → ["0.03", "ETH"]. */
function priceParts(s: string): [string, Coin] {
  const [amount, token] = s.trim().split(/\s+/);
  return [amount ?? "0", (token ?? "ETH") as Coin];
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

const USE_OF = (name: string) => (name.includes("·") ? name.split("·")[1]!.trim() : null);

type Built = { listings: NftListing[]; sales: NftSale[] };
const BUILT = new Map<string, Built>();

/** Every listing and sale as of `now` (Users › Projects' Marketplace rows, newest first). */
export function marketOf(today: DayKey, now: number): Built {
  const key = `${today}|${Math.floor(now / HOUR)}`;
  const hit = BUILT.get(key);
  if (hit) return hit;
  const listings: NftListing[] = [];
  const sales: NftSale[] = [];
  const projects = projectsOf(EMPTY_PROJECTS, today).filter((p) => p.status !== "removed" && p.offers.length > 0);
  let number = 1001;
  projects.forEach((p, pi) => {
    p.offers.forEach((o, oi) => {
      const [sold, quantity] = soldOf(o.sold, o.kind);
      const [price, token] = priceParts(o.price);
      const product = o.productId ? p.products.find((x) => x.id === o.productId) ?? null : null;
      const category: ListingCategory = o.productId ? "product" : "project";
      const use = o.kind === "main" ? null : USE_OF(o.name);
      const known = p.sales.filter((s) => s.kind === o.kind && s.name === o.name && (s.productId ?? null) === (o.productId ?? null)).sort((a, b) => a.at - b.at);
      // Listed a few days after the project was made, and before its first known sale.
      const gap = (o.kind === "main" ? 2 : 4) + Math.floor(mix(pi, oi, 301) * 20);
      let listedAt = p.createdAt + gap * DAY + Math.floor(mix(pi, oi, 302) * 10) * HOUR;
      if (known.length) listedAt = Math.min(listedAt, known[0]!.at - (1 + Math.floor(mix(pi, oi, 303) * 3)) * DAY);
      listedAt = Math.min(listedAt, now - 2 * DAY);
      const nftId = o.kind === "main" && p.chain?.tokenId ? p.chain.tokenId : number;
      number += 1;
      const listing: NftListing = {
        id: `${p.id}:${o.kind}:${use ?? "main"}:${o.productId ?? "project"}`,
        nftId,
        projectId: p.id,
        projectTitle: p.title,
        productId: o.productId,
        title: product?.name ?? p.title,
        use,
        image: product?.image ?? p.image,
        creator: creatorOf(p.creator),
        category,
        kind: o.kind,
        type: p.type === "public" ? "public" : "private",
        products: category === "product" ? 1 : p.products.length,
        quantity,
        price,
        token,
        listedAt,
        sold,
        closedAt: null,
        status: "active",
        mint: "none",
      };
      listings.push(listing);
      // Its sales: the named buyers first, then sample people spread from the listing to now.
      const times: number[] = [];
      for (let i = 0; i < sold - known.length; i++) times.push(listedAt + HOUR + Math.floor(mix(pi, oi, 310 + i) * Math.max(1, now - listedAt - 2 * HOUR)));
      const rows: { at: number; buyer: NftPerson }[] = [
        ...known.map((s) => ({ at: s.at, buyer: creatorOf(s.buyer) })),
        ...times.map((at, i) => ({ at, buyer: buyerOf(6000 + Math.floor(mix(pi, oi, 330 + i) * 40000)) })),
      ].sort((a, b) => a.at - b.at);
      rows.forEach((r, i) => {
        sales.push({ id: `TX-${nftId}-${i + 1}`, listing, buyer: r.buyer, seller: listing.creator, price, token, fee: FEE(price), at: r.at });
      });
      const last = rows.length ? rows[rows.length - 1]!.at : null;
      const closed = o.kind === "main" ? sold > 0 : quantity !== null && sold >= quantity;
      listing.closedAt = closed ? last : null;
      listing.status = !closed ? "active" : o.kind === "main" ? "transferred" : "sold-out";
      listing.mint =
        o.kind === "main" ? (p.mint === "minted" || sold > 0 ? "minted" : "lazy") : sold === 0 ? "none" : closed ? "minted" : "lazy";
    });
  });
  listings.sort((a, b) => b.listedAt - a.listedAt);
  sales.sort((a, b) => b.at - a.at);
  const built = { listings, sales };
  if (BUILT.size > 20) BUILT.clear();
  BUILT.set(key, built);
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
/** Where the title goes: the project's or the product's page in Users › Projects & Products. */
export const listingHrefOf = (l: Pick<NftListing, "projectId" | "productId">) =>
  `/admin/users/projects/${l.projectId}${l.productId ? `/products/${l.productId}` : ""}`;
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

const inRange = (at: number, r: DayRange | null) => {
  if (!r) return true;
  const d = dayKey(at);
  return d >= r.from && d <= r.to;
};
const wordsOf = (q: string) => q.trim().toLowerCase().replace(/#/g, "").split(/\s+/).filter(Boolean);

/** The rows a search and the filters keep: a project or product name (or the creator, or the NFT ID). */
export function filterListings(rows: readonly NftListing[], f: MarketFilters): NftListing[] {
  const words = wordsOf(f.q);
  return rows.filter((l) => {
    if (f.category !== "all" && l.category !== f.category) return false;
    if (f.kind !== "all" && l.kind !== f.kind) return false;
    if (f.type !== "all" && l.type !== f.type) return false;
    if (f.status !== "all" && l.status !== f.status) return false;
    if (!inRange(l.listedAt, f.range)) return false;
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
  const rows = listings.filter((l) => inRange(l.listedAt, range));
  const ids = new Set(rows.map((l) => l.id));
  return {
    total: rows.length,
    active: rows.filter((l) => l.status === "active").length,
    closed: rows.filter((l) => l.status !== "active").length,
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
    if (!inRange(s.at, f.range)) return false;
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
  const rows = sales.filter((s) => inRange(s.at, range));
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

