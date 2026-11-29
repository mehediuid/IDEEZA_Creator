// Every Send to Manufacture address (plan PtdgLH9oLasNaaMdcNmaQP). Pure, no imports.
//
// /manufacturing                       the Manufacturing page, ?tab=draft|quotes|active|history (A02)
// /manufacturing/drafts/<id>           Manufacturing Details (B01)
//   /pcb/<partId>                      PCB Details (B08)
//   /3d/<partId>                       3D Details (C01)
//   /manufacturers                     Select Manufacturer (D01), ?ids= keeps the ticks
//   /compare?ids=a,b                   Compare manufacturers (D10)
//   /request?ids=a,b                   Request Quote (D11)
// /manufacturing/quotes/<draftId>      the project's Quotes page, ?tab=all|requests|accepted|activity (E01)
// /manufacturing/checkout/<quoteId>    Secure Checkout, ?volume=n&step=review|shipping|payment (F01)
// /manufacturing/orders/<id>           an order, ?tab=overview|products|progress (G04)
//   /dispute                           the Dispute Center (H05)
// /notifications                       the Notifications page (I07)

export const MANUFACTURING_HREF = "/manufacturing";
export const NOTIFICATIONS_HREF = "/notifications";

export type HubTab = "draft" | "quotes" | "active" | "history";
export const HUB_TABS: readonly HubTab[] = ["draft", "quotes", "active", "history"];
export const hubHref = (tab: HubTab = "draft"): string => (tab === "draft" ? MANUFACTURING_HREF : `${MANUFACTURING_HREF}?tab=${tab}`);

const enc = encodeURIComponent;
const idsQuery = (ids: readonly string[]): string => (ids.length ? `?ids=${ids.map(enc).join(",")}` : "");

export const draftHref = (id: string): string => `${MANUFACTURING_HREF}/drafts/${enc(id)}`;
export const pcbSpecHref = (draftId: string, partId: string): string => `${draftHref(draftId)}/pcb/${enc(partId)}`;
export const printSpecHref = (draftId: string, partId: string): string => `${draftHref(draftId)}/3d/${enc(partId)}`;
export const selectHref = (draftId: string, ids: readonly string[] = []): string => `${draftHref(draftId)}/manufacturers${idsQuery(ids)}`;
export const compareHref = (draftId: string, ids: readonly string[]): string => `${draftHref(draftId)}/compare${idsQuery(ids)}`;
export const requestHref = (draftId: string, ids: readonly string[]): string => `${draftHref(draftId)}/request${idsQuery(ids)}`;

export type QuotesTab = "all" | "requests" | "accepted" | "activity";
export const quotesHref = (draftId: string, tab: QuotesTab = "all"): string =>
  `${MANUFACTURING_HREF}/quotes/${enc(draftId)}${tab === "all" ? "" : `?tab=${tab}`}`;

export type CheckoutStep = "review" | "shipping" | "payment";
export const checkoutHref = (quoteId: string, volume?: number, step: CheckoutStep = "review"): string => {
  const q = [volume !== undefined ? `volume=${volume}` : "", step !== "review" ? `step=${step}` : ""].filter(Boolean).join("&");
  return `${MANUFACTURING_HREF}/checkout/${enc(quoteId)}${q ? `?${q}` : ""}`;
};

export type OrderTab = "overview" | "products" | "progress";
export const orderHref = (id: string, tab: OrderTab = "overview"): string =>
  `${MANUFACTURING_HREF}/orders/${enc(id)}${tab === "overview" ? "" : `?tab=${tab}`}`;
export const disputeHref = (orderId: string): string => `${MANUFACTURING_HREF}/orders/${enc(orderId)}/dispute`;

/** `?ids=a,b` → ["a", "b"], unknown or empty parts dropped by the caller. */
export function idsOf(param: string | null | undefined): string[] {
  return (param ?? "")
    .split(",")
    .map((s) => decodeURIComponent(s.trim()))
    .filter(Boolean);
}
