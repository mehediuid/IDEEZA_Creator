// Who bought, for everyone (gaps 14 and 18): the "Sales" block on Explore marketplace's project and product
// pages — a listing of this browser's and another creator's sample alike. One row per purchase, newest first:
// the person, what they bought in the marketplace's own words ("Main NFT", "Main NFT · 25%", "Physical NFT ·
// Personal use", a resale "Physical NFT · bought from Leo"), the price and the date. It reads the same Sale
// records the owner's Earn › Money › Sales lists (manual/customers.ts, same scope rule: a product page only
// its own copies), which stays as it is; this is its public face: no payouts, fees or wallets. The word is
// "Sales", never "Customers". Commerce only (no import of the project layer).
//
// - A project page lists every sale of the project: its Main NFT, its whole-project copies, its products'
//   copies (named by the product), and the resales of any of them.
// - A product page lists only that product's copies and their resales.
// - A sample (another creator's) lists the purchases this browser made of it (phone-sample-sales.ts) and the
//   resales of its copies. Its copies are of the whole project, so its product pages have none.
//
// Pure. Relative imports only (node:test loads the compiled module).

import type { Token } from "../brief/types";
import type { DemoBuyerId } from "../wallet/types";
import { DEMO_BUYERS } from "../wallet/identities";
import { sampleSalesOf, type SampleSale } from "./phone-sample-sales";
import { buyerNameOf, type Resale } from "./resales";
import { KIND_LABEL, USE_LABEL } from "./sell-flow";
import { PROJECT_SCOPE, type Sale } from "./types";

/** How many rows the block shows before "Show all n". */
export const SALES_SHOWN = 5;

export type PublicSaleRow = {
  id: string;
  buyerId: DemoBuyerId;
  /** The person's name as Explore marketplace shows it ("Mira"). */
  name: string;
  initials: string;
  /** What they bought: "Main NFT · 25%", "Virtual NFT · Business use", "Physical NFT · bought from Leo". */
  what: string;
  price: string;
  token: Token;
  at: number;
};

const personOf = (id: DemoBuyerId) => {
  const b = DEMO_BUYERS.find((x) => x.id === id);
  return { name: b?.name ?? buyerNameOf(id), initials: b?.initials ?? "?" };
};

const KIND_NAME = { physical: "Physical NFT", virtual: "Virtual NFT" } as const;

/** A Sale's words. `withProduct`: a product's copy on its project's page names the product. */
export function saleWhatOf(item: Sale["item"], withProduct: boolean): string {
  if (item.nft === "main") return item.sharePct >= 100 ? "Main NFT" : `Main NFT · ${item.sharePct}%`;
  const base = `${KIND_LABEL[item.nft]} · ${USE_LABEL[item.use]}`;
  return withProduct && item.productId !== PROJECT_SCOPE ? `${base} · ${item.productName}` : base;
}

/** A resale's words: the copy, and whose it was before. */
export function resaleWhatOf(r: Pick<Resale, "kind" | "sellerId" | "product">, withProduct: boolean): string {
  const base = `${KIND_NAME[r.kind]} · bought from ${buyerNameOf(r.sellerId)}`;
  return withProduct && r.product ? `${KIND_NAME[r.kind]} · ${r.product} · bought from ${buyerNameOf(r.sellerId)}` : base;
}

function resaleRows(resales: readonly Resale[], keep: (r: Resale) => boolean, withProduct: boolean): PublicSaleRow[] {
  return resales
    .filter((r) => r.status === "sold" && r.sale !== null && keep(r))
    .map((r) => {
      const sale = r.sale as NonNullable<Resale["sale"]>;
      return {
        id: `resale:${r.id}`,
        buyerId: sale.buyerId,
        ...personOf(sale.buyerId),
        what: resaleWhatOf(r, withProduct),
        price: r.price,
        token: r.token,
        at: sale.at,
      };
    });
}

const newestFirst = (a: PublicSaleRow, b: PublicSaleRow) => (a.at !== b.at ? b.at - a.at : a.id < b.id ? 1 : -1);

/**
 * A listing of this browser's: the project's sales (scope "project") or one product's (scope "product"),
 * then the resales of the project's copies.
 */
export function publicSalesOf(input: {
  project: { id: string };
  sales: readonly Sale[];
  resales: readonly Resale[];
  scope: { kind: "project" } | { kind: "product"; productId: string; productName: string };
}): PublicSaleRow[] {
  const { project, scope } = input;
  const product = scope.kind === "product";
  const own: PublicSaleRow[] = input.sales
    .filter((s) => s.projectId === project.id && (!product || (s.item.nft !== "main" && s.item.productId === scope.productId)))
    .map((s) => ({
      id: s.id,
      buyerId: s.buyerId,
      ...personOf(s.buyerId),
      what: saleWhatOf(s.item, !product),
      price: s.price,
      token: s.token,
      at: s.at,
    }));
  const resold = resaleRows(
    input.resales,
    (r) => r.source === "own" && r.projectId === project.id && (!product || r.product === scope.productName),
    !product,
  );
  return [...own, ...resold].sort(newestFirst);
}

/** Another creator's sample: this browser's purchases of it, and the resales of its copies. */
export function samplePublicSalesOf(feedId: string, sales: readonly SampleSale[], resales: readonly Resale[]): PublicSaleRow[] {
  const bought: PublicSaleRow[] = sampleSalesOf(feedId, sales).map((s) => ({
    id: s.id,
    buyerId: s.buyerId,
    ...personOf(s.buyerId),
    what: s.name,
    price: s.price,
    token: s.token,
    at: s.at,
  }));
  const resold = resaleRows(resales, (r) => r.source === "sample" && r.projectId === feedId, false);
  return [...bought, ...resold].sort(newestFirst);
}

/** The block's count line: "3 sales". */
export function salesCountText(n: number): string {
  return n === 1 ? "1 sale" : `${n} sales`;
}
