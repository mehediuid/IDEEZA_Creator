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
import { feePercentText, IDEEZA_FEE_BPS } from "../market/fee";
import { addMonths } from "../create/credit-pricing";
import type { JourneyRecord, JourneyStage } from "./steps";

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

/** The coupon while it still works: Stage 5 open, not used on a plan order yet, not past its last day,
 *  and no Tinkerer started yet — it is for the first month of Tinkerer, which is gone once the account
 *  has paid for one (QA 2026-12-15: paid with the welcome offer, the box still said "Use it"). */
export function liveJourneyCoupon(
  rec: JourneyRecord | null,
  orders: readonly { coupon?: { code: string }; tier?: string; kind?: string }[],
  now: number,
): Coupon | null {
  const c = journeyCouponOf(rec);
  if (!c || couponsUsed(orders).has(JOURNEY_COUPON) || couponEndsAt(c) < now) return null;
  if (orders.some((o) => o.tier === "tinkerer" && o.kind === "start")) return null;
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

/** Said under every "Each sale" box and payout line while the fee-free sale waits (owner 2026-12-16:
 *  the box shows 0% for the next sale and one line on why). */
export const FEE_FREE_LINE = `Your next sale keeps the whole price, a Creator journey prize. Sales after it pay ${feePercentText()}.`;

/** Whether the fee-free first sale is still to come (claimed, not used yet). */
export function feeFreeWaiting(rec: JourneyRecord | null, sales: readonly SaleLike[], own: (id: string) => boolean): boolean {
  const from = rec?.claimed[3];
  return from != null && !sales.some((s) => s.at >= from && s.fees.ideezaBps === 0 && own(s.projectId));
}

/** A prize's credits last this long from the claim (owner 2026-12-16, replacing "never expire"). They
 *  are then spent before Free's own credits, which never run out (credit-lots.ts: earliest expiry first). */
export const PRIZE_MONTHS = 12;

/** When a prize claimed at `at` runs out. */
export function prizeExpiresAt(at: number): number {
  return addMonths(at, PRIZE_MONTHS);
}

/** Said beside a prize that is still to claim. */
export const PRIZE_LASTS = `Credits last ${PRIZE_MONTHS} months after you claim them.`;

/** Said once a prize is claimed: "Your 150 credits last until 16 Dec 2027." */
export function prizeLastsLine(prize: number, claimedAt: number): string {
  const day = new Date(prizeExpiresAt(claimedAt)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  return `Your ${prize} credits last until ${day}.`;
}

/** A stage whose listing step needs more published projects than the plan holds says so, plainly
 *  (owner 2026-12-16): "Needs room for 4 published projects. Free has 3." The fact, and nothing more. */
export function roomLineOf(stage: JourneyStage, plan: { name: string; projects: number }): string | null {
  const need = stage.steps.find((s) => s.track === "public")?.goal ?? 0;
  if (need <= plan.projects) return null;
  return `Needs room for ${need} published projects. ${plan.name} has ${plan.projects}.`;
}

/** Under a stage that counts shares or listings, when a reported project isn't counted: "Smart Lamp was
 *  reported, so it doesn't count here." */
export function reportedLineOf(stage: JourneyStage, names: readonly string[] | undefined): string | null {
  if (!names?.length || !stage.steps.some((s) => s.track === "share" || s.track === "public")) return null;
  return names.length === 1 ? `${names[0]} was reported, so it doesn't count here.` : `${names.length} reported projects don't count here.`;
}

/** The badge: Stage 5's prize was claimed. */
export function foundingCreator(rec: JourneyRecord | null): boolean {
  return rec?.claimed[5] != null;
}
