// Super Admin › Users › Plan & Pricing (Figma Super Admin V2 › Pricing Plan, 13544:46037) and
// Users › AI Credits (AI Credit System, 13869:99102): every starting value is the creator side's own
// (the plans, their card lines, the credit packs, the custom amount, the plan discounts, what AI work
// costs), so the admin never shows a number the app doesn't charge; the checks a change has to pass;
// people always keep a way to buy credits; and the pages drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const A = await import("../../.tmp-test/lib/admin/pricing.js");
const PL = await import("../../.tmp-test/lib/create/plans.js");
const CP = await import("../../.tmp-test/lib/create/credit-pricing.js");
const PC = await import("../../.tmp-test/lib/create/pieces.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

test("PRICE-1 the plans are IDEEZA's four, as the creator side has them", () => {
  const plans = A.plansOf(A.EMPTY_PRICING);
  assert.deepEqual(plans.map((p) => p.tier), PL.PLANS.map((p) => p.tier), "same plans, same order");
  for (const p of plans) {
    const code = PL.planOf(p.tier);
    assert.equal(p.name, code.name);
    assert.equal(p.tagline, code.tagline);
    assert.equal(p.monthly, code.monthly);
    assert.equal(p.annual, PL.priceOf(p.tier, "yearly").period, "Annual = what a year costs");
    assert.equal(p.popular, !!code.popular);
    assert.equal(p.features.credits, code.credits);
    assert.equal(p.features.projects, code.projects);
    // With nothing changed, the card's lines are the creator side's own.
    assert.deepEqual(A.cardLinesOf(p.tier, p.features, A.creditsOf(A.EMPTY_PRICING).discounts), PL.featuresOf(code), `${p.tier}: same card lines`);
  }
  assert.equal(plans.filter((p) => p.popular).length, 1, "one most popular plan");
});

test("PRICE-2 order, popular mark, pricing and features follow the admin's changes", () => {
  const order = A.movePlan(PL.PLANS.map((p) => p.tier), "builder", -1);
  assert.deepEqual(order.slice(0, 3), ["free", "builder", "tinkerer"]);
  assert.deepEqual(A.movePlan(order, "free", -1), order, "the first can't go up");
  assert.deepEqual(A.dropPlan(["free", "tinkerer", "builder", "disruptor"], "disruptor", "tinkerer"), ["free", "disruptor", "tinkerer", "builder"]);
  const s = {
    ...A.EMPTY_PRICING,
    order,
    popular: "disruptor",
    pricing: { builder: { name: "Maker", tagline: "For makers", monthly: 12, annual: 110, trial: { days: 7, label: "7-day trial" } } },
    features: { free: { ...A.planIn(A.EMPTY_PRICING, "free").features, projects: 2 } },
  };
  const plans = A.plansOf(s);
  assert.deepEqual(plans.map((p) => p.tier), order);
  assert.deepEqual(plans.filter((p) => p.popular).map((p) => p.tier), ["disruptor"], "one mark, moved");
  assert.equal(A.planIn(s, "builder").name, "Maker");
  assert.equal(A.planIn(s, "builder").trial.days, 7);
  assert.equal(A.planIn(s, "free").features.projects, 2);
  assert.ok(A.cardLinesOf("free", A.planIn(s, "free").features, A.creditsOf(s).discounts).includes("2 published projects · 4 drafts"), "drafts are twice the projects");
  assert.equal(A.plansOf({ ...A.EMPTY_PRICING, popular: null }).filter((p) => p.popular).length, 0, "the mark can be taken off");
  // A stored record that isn't well formed reads as nothing changed.
  assert.deepEqual(A.pricingStoreOf({ v: 1, order: ["free", "free"], popular: "gold" }).order, null);
  assert.equal(A.pricingStoreOf({ v: 1, popular: "gold" }).popular, undefined);
  assert.equal(A.pricingStoreOf("nope"), A.EMPTY_PRICING);
});

test("PRICE-3 Edit pricing: names, prices and the free trial are checked", () => {
  const plans = A.plansOf(A.EMPTY_PRICING);
  const form = A.pricingFormOf(A.planIn(A.EMPTY_PRICING, "builder"));
  assert.deepEqual(A.pricingErrors(form, "builder", plans), {}, "the plan as it is saves");
  assert.ok(A.pricingErrors({ ...form, name: "Tinkerer" }, "builder", plans).name, "two plans can't share a name");
  assert.ok(A.pricingErrors({ ...form, monthly: "0" }, "builder", plans).monthly);
  assert.ok(A.pricingErrors({ ...form, monthly: "ten" }, "builder", plans).monthly);
  assert.ok(A.pricingErrors({ ...form, monthly: "10", annual: "120" }, "builder", plans).annual, "a year costs less than 12 months");
  assert.ok(A.pricingErrors({ ...form, trialOn: true, trialDays: "15" }, "builder", plans).trialDays, "trials up to 14 days");
  assert.ok(A.pricingErrors({ ...form, trialOn: true, trialLabel: " " }, "builder", plans).trialLabel);
  assert.deepEqual(A.pricingErrors({ ...form, trialOn: true, trialDays: "14", trialLabel: "14-day trial" }, "builder", plans), {});
  // Free stays free and has no trial, whatever the form says.
  const free = A.pricingFrom({ ...A.pricingFormOf(A.planIn(A.EMPTY_PRICING, "free")), monthly: "9", trialOn: true }, "free");
  assert.equal(free.monthly, 0);
  assert.equal(free.trial, null);
  assert.equal(A.yearlyAt(10), PL.priceOf("builder", "yearly").period, "the hint's year = the creator side's");
});

test("PRICE-4 Manage features: whole numbers in range", () => {
  const f = A.featureFormOf(A.planIn(A.EMPTY_PRICING, "tinkerer").features);
  assert.deepEqual(A.featureErrors(f), {});
  assert.ok(A.featureErrors({ ...f, projects: "0" }).projects, "a plan holds at least one project");
  assert.ok(A.featureErrors({ ...f, credits: "1.5" }).credits);
  assert.ok(A.featureErrors({ ...f, contributors: "-1" }).contributors);
  assert.equal(A.featuresFrom({ ...f, exports: "1,200" }).exports, 1200);
});

test("PRICE-5 the credit settings are the creator side's own", () => {
  const c = A.creditsOf(A.EMPTY_PRICING);
  assert.equal(c.usdRate, Number((1 / CP.CUSTOM_RATE).toFixed(2)), "credits for $1 = the custom rate");
  assert.deepEqual([c.custom.min, c.custom.max], [CP.CUSTOM_MIN, CP.CUSTOM_MAX]);
  assert.deepEqual(c.packs.list.map((p) => [p.id, p.price, p.base, p.bonus, p.validity]), CP.CREDIT_PACKS.map((p) => [p.id, p.price, p.base, p.bonus, CP.VALIDITY_MONTHS]));
  assert.equal(c.packs.popular, CP.CREDIT_PACKS.find((p) => p.popular).id);
  for (const t of A.DISCOUNT_TIERS) for (const cyc of A.CYCLES) assert.equal(c.discounts.table[t][cyc], Math.round(CP.discountFor(t, cyc) * 100), `${t} ${cyc}`);
  // AI services: the pieces a build makes; a whole product = the creator side's price.
  for (const q of A.QUALITIES) assert.equal(A.productCost(c.services, q), PC.wholeProductCost(q), `whole product at ${q}`);
  assert.equal(A.costAt(c.services.pcb, "high"), PC.PIECES.pcb.price.high);
  assert.equal(A.costAt(c.services.optimize, "low"), PC.OPTIMIZE_COST);
  // USDT one for one, IDZ at the one IDZ price.
  assert.equal(A.creditsPer("usdt", c.usdRate), c.usdRate);
  assert.ok(A.creditsPer("idz", c.usdRate) < c.usdRate, "an IDZ is worth less than a dollar");
  assert.match(A.perCreditWords("usd", 100), /^1 credit = \$0\.0100$/);
});

test("PRICE-6 credit checks, and one way to buy credits always stays", () => {
  assert.equal(A.rateError("33.33"), null);
  assert.ok(A.rateError("0"));
  assert.ok(A.rateError("abc"));
  assert.ok(A.limitError("min", "500", 400), "the least stays under the most");
  assert.ok(A.limitError("max", "40", 50), "the most stays above the least");
  assert.equal(A.limitError("max", "20000", 50), null);
  assert.ok(A.serviceCostError("2.5"));
  assert.equal(A.serviceCostError("0"), null, "a service may cost nothing");
  assert.ok(A.discountError("95"));
  const c = A.creditsOf(A.EMPTY_PRICING);
  const pack = { name: "Mega", price: "40", validity: "12", base: "2000", bonus: "" };
  assert.deepEqual(A.packErrors(pack, c.packs.list, null), {});
  assert.ok(A.packErrors({ ...pack, name: "starter" }, c.packs.list, null).name, "names are their own");
  assert.deepEqual(A.packErrors({ ...pack, name: "Starter" }, c.packs.list, "starter"), {}, "editing keeps its own name");
  assert.ok(A.packErrors({ ...pack, validity: "40" }, c.packs.list, null).validity);
  const made = A.packFrom({ ...pack, name: "Starter" }, c.packs.list, null);
  assert.notEqual(made.id, "starter", "a new pack never takes another's id");
  assert.equal(A.formTotal({ ...pack, bonus: "250" }), 2250);
  // Custom amounts and packs can't both be off, nor every pack hidden with custom off.
  assert.equal(A.canBuyCredits(c), true);
  assert.equal(A.canBuyCredits({ custom: { ...c.custom, on: false }, packs: c.packs }), true);
  assert.equal(A.canBuyCredits({ custom: { ...c.custom, on: false }, packs: { ...c.packs, on: false } }), false);
  assert.equal(A.canBuyCredits({ custom: { ...c.custom, on: false }, packs: { ...c.packs, list: c.packs.list.map((p) => ({ ...p, visible: false })) } }), false);
  assert.match(A.discountPreview(25, 100), /^100 credits = \$0\.75 \(save \$0\.25\)$/);
});

test("PRICE-7 the pages: panel parts, one brand fill, asked before a change, Prototype only", () => {
  const plans = src("components/admin/pricing/plans-page.tsx");
  const features = src("components/admin/pricing/features-page.tsx");
  const credits = src("components/admin/pricing/credits-page.tsx");
  const dialogs = src("components/admin/pricing/pack-dialogs.tsx");
  const parts = src("components/admin/pricing/pricing-parts.tsx");
  for (const s of [plans, credits]) assert.match(s, /<DataTable/, "the panel's table");
  assert.match(plans, /Feature management/);
  assert.match(plans, /hierarchy: "secondary"/, "Feature management is a secondary: the list makes nothing new");
  assert.match(plans, /aria-keyshortcuts="ArrowUp ArrowDown"/, "the drag handle moves from the keyboard too");
  assert.match(plans, /"Edit pricing"[\s\S]*"Manage features"/, "the Figma's ⋮ rows");
  assert.match(parts, /Mark \$\{name\} as most popular/, "the star asks first");
  assert.match(features, /<PillTabs/);
  assert.match(credits, /"Base settings"[\s\S]*"AI services"[\s\S]*"Credit packs"/);
  assert.match(credits, /Add new pack/);
  assert.equal((credits.match(/hierarchy="primary"/g) ?? []).length, 1, "one brand fill on the credits page");
  for (const t of ["Update the base rate", "Update purchase limits", "Disable custom credits", "Enable custom credits", "Update service cost"]) assert.ok(credits.includes(t), `asks: ${t}`);
  assert.match(dialogs, /Create new credit pack/);
  assert.match(dialogs, /Manage credit purchase discounts/);
  assert.match(dialogs, /Preview: /);
  // Every number comes from the creator side's code, never typed here.
  const lib = src("lib/admin/pricing.ts");
  assert.ok(!/credits: (10|50|150|300|500|700|1200|1500)\b/.test(lib), "no plan credits typed in the admin");
  assert.match(lib, /from "\.\.\/create\/plans"/);
  assert.match(lib, /from "\.\.\/create\/credit-pricing"/);
  assert.match(lib, /from "\.\.\/create\/pieces"/);
  for (const s of [plans, features, credits]) assert.match(s, /Prototype only/);
  // The sidebar: Plan & Pricing and AI Credits built.
  const nav = src("components/admin/nav.ts");
  assert.match(nav, /label: "Plan & Pricing", slug: "users\/plans", icon: CreditCardIcon, built: true/);
  assert.match(nav, /label: "AI Credits", slug: "users\/credits", icon: Coins01Icon, built: true/);
});

test("PRICE-8 a report names Plan & Pricing, Feature management and AI Credits", async () => {
  const C = await import("../../.tmp-test/lib/support/page-context.js");
  assert.equal(C.pageRefFor("/admin/users/plans").page, "Super Admin › Users › Plan & Pricing");
  assert.equal(C.pageRefFor("/admin/users/plans/features").page, "Super Admin › Users › Plan & Pricing › Feature management");
  assert.equal(C.pageRefFor("/admin/users/credits").page, "Super Admin › Users › AI Credits");
});
