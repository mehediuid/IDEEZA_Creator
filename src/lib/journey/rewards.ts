// What the creator journey gives beside its credits (owner 2026-12-14, business case
// https://claude.ai/artifact/8U3dfxrJwiqvVcrqBAdVUY):
//
// - Stage 3: the first sale of the user's own project or copy after the claim keeps the whole price;
//   IDEEZA takes no fee off it, once. Whether it is used is read from the sales themselves (a sale
//   of their own after the claim with a 0 fee), never kept beside them.
// - Stage 5: the moment it opens, a coupon for half off the first month of Tinkerer, billed monthly,
//   for COUPON_DAYS days. Stage 5's fourth listing is past Free's three published projects, so the
//   coupon has to come before that wall, not after it; the app's own limit card names it there.
//   It is a plan coupon like the rest (create/coupons.ts): once per account, one discount per order.
// - Stage 5 claimed: the "Founding creator" badge on the user's profile and their listings.
//
// The coupon's words are the one place the journey names a plan: it is a discount on one, and the
// owner gave it. The steps themselves never talk about plans or upgrading.
//
// Pure, relative imports only.

import { checkoutHref } from "../create/checkout-route";
import { couponEndsAt, couponsUsed, type Coupon } from "../create/coupons";
import { IDEEZA_FEE_BPS } from "../market/fee";
import type { JourneyRecord } from "./steps";

export const JOURNEY_COUPON = "JOURNEY50";
export const COUPON_PERCENT = 50;
export const COUPON_DAYS = 30;
export const FOUNDING_BADGE = "Founding creator";

const DAY = 86_400_000;
const ymd = (ts: number) => new Date(ts).toISOString().slice(0, 10);

/** The account's own coupon once Stage 5 has opened (null before). Its last day is COUPON_DAYS
 *  after the stage opened. */
export function journeyCouponOf(rec: JourneyRecord | null): Coupon | null {
  const opened = rec?.opened?.[5];
  if (opened == null) return null;
  return { code: JOURNEY_COUPON, kind: "percent", value: COUPON_PERCENT, plans: ["tinkerer"], cycles: ["monthly"], ends: ymd(opened + COUPON_DAYS * DAY) };
}

/** The coupon while it still works: Stage 5 open, not used on a plan order yet, not past its last day. */
export function liveJourneyCoupon(rec: JourneyRecord | null, orders: readonly { coupon?: { code: string } }[], now: number): Coupon | null {
  const c = journeyCouponOf(rec);
  if (!c || couponsUsed(orders).has(JOURNEY_COUPON) || couponEndsAt(c) < now) return null;
  return c;
}

/** The coupon in words: "50% off your first month of Tinkerer". */
export const COUPON_WORDS = `${COUPON_PERCENT}% off your first month of Tinkerer`;

/** What a locked Stage 5 says of its coupon. */
export const COUPON_COMES = `When it opens, a coupon: ${COUPON_WORDS}.`;

/** The checkout the coupon is for, with the code filled in. */
export function couponCheckoutHref(phone = false): string {
  const web = checkoutHref({ kind: "plan", tier: "tinkerer", cycle: "monthly" });
  return `${phone ? web.replace("/settings/plan/checkout", "/m/plans/checkout") : web}&coupon=${JOURNEY_COUPON}`;
}

/** "13 Jan": the coupon's last day. */
export function couponLastDay(c: Coupon): string {
  const [y, m, d] = c.ends.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** A sale, as these rules read it. */
type SaleLike = { projectId: string; at: number; fees: { ideezaBps: number } };

/** The fee for the next sale of `projectId`: none when Stage 3 was claimed, the project is the
 *  user's own, and no sale of their own since the claim has kept the whole price yet. */
export function journeyFeeBps(rec: JourneyRecord | null, sales: readonly SaleLike[], projectId: string, own: (id: string) => boolean): number {
  const from = rec?.claimed[3];
  if (from == null || !own(projectId)) return IDEEZA_FEE_BPS;
  const used = sales.some((s) => s.at >= from && s.fees.ideezaBps === 0 && own(s.projectId));
  return used ? IDEEZA_FEE_BPS : 0;
}

/** Whether the fee-free first sale is still to come (claimed, not used yet). */
export function feeFreeWaiting(rec: JourneyRecord | null, sales: readonly SaleLike[], own: (id: string) => boolean): boolean {
  const from = rec?.claimed[3];
  return from != null && !sales.some((s) => s.at >= from && s.fees.ideezaBps === 0 && own(s.projectId));
}

/** The badge: Stage 5's prize was claimed. */
export function foundingCreator(rec: JourneyRecord | null): boolean {
  return rec?.claimed[5] != null;
}
