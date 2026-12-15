// The creator journey (owner 2026-12-14): a push from IDEEZA's side for Free users. Five stages of
// three steps; prizes on Stages 1, 3 and 5 (150 · 200 · 500 AI credits, with sign-up's 150 = 1,000)
// along three lines that go further each time; Stages 2 and 4 carry no prize but must be passed
// (profile, business plan, a comment; a network, a quote, own pictures). A stage opens when every
// stage before it is done; every feature of the app stays open. Stage 3 also takes no fee off the
// first sale, Stage 5 hands a coupon when it opens and a badge once claimed. Steps come from the
// user's own work, the steps never talk about plans, and only Free sees it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const S = await import("../../.tmp-test/lib/journey/steps.js");
const F = await import("../../.tmp-test/lib/journey/facts.js");
const R = await import("../../.tmp-test/lib/journey/rewards.js");
const C = await import("../../.tmp-test/lib/create/coupons.js");
const P = await import("../../.tmp-test/lib/market/purchase.js");

const T0 = Date.UTC(2026, 11, 14, 12);
const DAY = 86_400_000;
const none = F.journeyFactsOf([]);
const proj = (id, o = {}) => ({ id, name: `Project ${id}`, built: 0, shared: false, public: false, ...o });
const stage = (n) => S.JOURNEY_STAGES[n - 1];
const READY = { profile: true, comments: 1, quotes: 1 };
/** Every step of every stage done. */
const all = F.journeyFactsOf(
  [
    proj("a", { built: 3, shared: true, public: true, businessPlan: true, network: true, pictures: true }),
    proj("b", { built: 1, shared: true, public: true }),
    proj("c", { built: 1, shared: true, public: true }),
    proj("d", { built: 1, public: true }),
  ],
  READY,
);

test("five stages, prizes on 1, 3 and 5: 150 · 200 · 500 with sign-up's 150 = 1,000 credits", () => {
  assert.deepEqual(S.JOURNEY_STAGES.map((s) => s.prize), [150, 0, 200, 0, 500]);
  assert.deepEqual(S.PRIZE_STAGES.map((s) => s.n), [1, 3, 5]);
  assert.equal(S.JOURNEY_SIGNUP, 150, "sign-up = Free's one grant");
  assert.equal(S.JOURNEY_PRIZES, 850);
  assert.equal(S.JOURNEY_TOTAL, 1000);
  assert.ok(S.JOURNEY_STAGES.every((s) => s.steps.length === 3));
  assert.equal(stage(3).feeFree, true);
  assert.equal(stage(5).coupon, true);
  assert.equal(stage(5).badge, true);
  assert.deepEqual(stage(2).steps.map((s) => s.id), ["profile", "businessPlan", "comment"]);
  assert.deepEqual(stage(4).steps.map((s) => s.id), ["network", "quote", "pictures"]);
});

test("a new account starts on Stage 1 with nothing done, 1,000 to earn", () => {
  const rec = S.newRecord(T0, true, none);
  const now = S.journeyNow(none, rec);
  assert.equal(now.stage.n, 1);
  assert.equal(now.doneInStage, 0);
  assert.equal(now.next.id, "build");
  assert.equal(now.left, 850);
  assert.deepEqual(S.journeyHeadline(now), { n: 1000, more: false }, "the pill leads with all 1,000 until a prize is claimed");
  assert.equal(now.claimable, null);
  assert.equal(S.stepsToGo(now), "3 steps to 150");
  assert.deepEqual(Object.keys(rec.opened), ["1"], "only Stage 1 is open");
});

test("a step never names one project: any of the user's projects counts, and the button offers each one that could move it", () => {
  // Owner 2026-12-15: sharing another project than the one the button named counts too, so no
  // step's words name a project.
  for (const st of S.JOURNEY_STAGES.flatMap((x) => x.steps)) assert.doesNotMatch(st.title, /\{|Project /, `${st.id} names no project`);
  const f = F.journeyFactsOf([proj("a", { built: 1 }), proj("b", { built: 2, shared: true, businessPlan: true }), proj("c", { built: 1 })]);
  assert.equal(f.lead.id, "b");
  assert.equal(f.builtInOneProject, 2);
  assert.deepEqual(f.picks.build.map((p) => p.id), ["b", "a", "c"], "the lead first, then the others");
  assert.deepEqual(f.picks.share.map((p) => p.id), ["a", "c"], "every built project not on Innovations yet");
  assert.deepEqual(f.picks.public.map((p) => p.id), ["b", "a", "c"]);
  assert.deepEqual(f.picks.businessPlan.map((p) => p.id), ["a", "c"], "b has its plan already");
  assert.deepEqual(f.picks.network.map((p) => p.id), ["b"], "a network needs two products");
  // Sharing c, not the lead and not the first offered, finishes the step the same way.
  const shared = F.journeyFactsOf([proj("a", { built: 1 }), proj("b", { built: 2, businessPlan: true }), proj("c", { built: 1, shared: true })]);
  assert.equal(stage(1).steps[1].done(shared), true);
});

test("a step about a project goes to My projects, where the user picks which one (any counts)", () => {
  // Owner 2026-12-15: "with 3 projects, which one would I take? send me to My projects" — no button
  // jumps into one project, and no list of projects inside the popover.
  const panel = readFileSync("src/components/journey/journey-panel.tsx", "utf8");
  assert.match(panel, /label: "Choose a project", href: phone \? "\/m\/projects" : "\/projects", how/);
  assert.match(panel, /Open a project, then ⋯ › Share to Innovations\./, "a line under the button says what to do there");
  assert.doesNotMatch(panel, /journeyOpenHref|earnMintHref|"choose" in action|`Share \$\{|`List \$\{/, "no button names or opens one project");
  assert.equal(existsSync("src/lib/journey/open.ts"), false, "nothing opens a project's dialog from the journey any more");
});

test("each prize stage goes further along the same three lines as the one before it", () => {
  for (let k = 1; k < S.PRIZE_STAGES.length; k++) {
    const st = S.PRIZE_STAGES[k];
    const prev = S.PRIZE_STAGES[k - 1];
    assert.deepEqual(st.steps.map((s) => s.track), prev.steps.map((s) => s.track), `Stage ${st.n} asks for the same kinds of work`);
    st.steps.forEach((s, i) => assert.ok(s.goal > prev.steps[i].goal, `${s.id} goes further than ${prev.steps[i].id}`));
  }
  assert.equal(stage(5).steps.find((s) => s.track === "public").goal, 4, "the fourth listing is past Free's three");
  assert.ok(S.JOURNEY_STAGES.every((s) => S.complete(s, all)));
});

test("a stage opens only when every stage before it is done; its work counts the moment it opens", () => {
  // Work enough for Stage 3, but Stage 2's small features not done.
  const far = F.journeyFactsOf([proj("a", { built: 2, shared: true, public: true }), proj("b", { built: 1, shared: true, public: true })]);
  const rec = S.newRecord(T0, true, none);
  assert.equal(S.isOpen(stage(3), far), false);
  assert.ok(S.complete(stage(3), far), "the work is there");
  let now = S.journeyNow(far, rec);
  assert.equal(now.stage.n, 2, "the user is on Stage 2");
  assert.equal(now.claimable.n, 1, "only Stage 1's prize waits");
  assert.equal(S.doneCount(far), 3, "Stage 3's steps don't count while it is locked");
  assert.equal(S.stepsToGo(now), "3 steps to open Stage 3");
  // Stage 2 done: Stage 3 opens already complete, its prize waits.
  const ready = F.journeyFactsOf([proj("a", { built: 2, shared: true, public: true, businessPlan: true }), proj("b", { built: 1, shared: true, public: true })], READY);
  now = S.journeyNow(ready, S.claimed(rec, stage(1), T0));
  assert.equal(S.isOpen(stage(3), ready), true);
  assert.equal(now.claimable.n, 3);
  assert.equal(now.stage.n, 4);
  assert.equal(S.doneCount(ready), 10, "Stage 4 is open too, and the quote already sent counts");
});

test("a stage without a prize has nothing to claim and is settled once done", () => {
  const f = F.journeyFactsOf([proj("a", { built: 1, shared: true, public: true, businessPlan: true })], READY);
  const rec = S.claimed(S.newRecord(T0, true, none), stage(1), T0);
  const settled = S.settledOf(rec, f);
  assert.equal(settled(stage(2)), true);
  assert.equal(S.claimed(rec, stage(2), T0), rec, "no prize, nothing recorded");
  assert.equal(S.journeyNow(f, rec).claimable, null);
  assert.equal(S.nextPrizeStage(2).n, 3);
  assert.equal(S.nextPrizeStage(4).n, 5);
});

test("steps count in any order, and a prize stage is claimable only when open and all three are done", () => {
  const rec = S.newRecord(T0, true, none);
  const shared = F.journeyFactsOf([proj("a", { shared: true })]);
  assert.equal(S.journeyNow(shared, rec).doneInStage, 1);
  assert.equal(S.journeyNow(shared, rec).next.id, "build");
  assert.equal(S.journeyNow(F.journeyFactsOf([proj("a", { built: 1, shared: true })]), rec).claimable, null);
  const now = S.journeyNow(F.journeyFactsOf([proj("a", { built: 1, shared: true, public: true })]), rec);
  assert.equal(now.claimable.n, 1);
  assert.equal(now.news, true);
});

test("claiming records a stage once; every prize claimed = finished, 850 earned", () => {
  let rec = S.newRecord(T0, true, none);
  for (const s of S.PRIZE_STAGES) rec = S.claimed(rec, s, T0 + s.n);
  assert.deepEqual(S.claimed(rec, stage(1), T0 + 99), rec);
  const now = S.journeyNow(all, rec);
  assert.equal(now.finished, true);
  assert.equal(now.earned, 850);
  assert.equal(now.left, 0);
  assert.equal(S.prizeOrderId(stage(5)), "journey:stage-5", "kept in the ledger under journey:stage-n, so it is added once");
});

test("stages finished before the journey counted the account are done, without a prize", () => {
  const two = F.journeyFactsOf([proj("a", { built: 1, shared: true, public: true, businessPlan: true })], READY);
  const rec = S.newRecord(T0, true, two);
  assert.deepEqual(rec.before, [1, 2]);
  const now = S.journeyNow(two, rec);
  assert.equal(now.stage.n, 3);
  assert.equal(now.claimable, null);
  assert.equal(now.left, 700);
  assert.deepEqual(S.journeyHeadline(now), { n: 700, more: true });
  assert.equal(now.news, true, "never opened: the dot shows");
  assert.equal(S.journeyNow(two, S.seen(rec, two)).news, false);
  assert.ok(rec.opened[3], "Stage 3 is open from the start");
});

test("when a stage first opens is noted once (Stage 5's coupon counts from it)", () => {
  let rec = S.newRecord(T0, true, none);
  assert.equal(S.withOpened(rec, none, T0 + 5), rec, "nothing new: the same record");
  rec = S.withOpened(rec, all, T0 + DAY);
  assert.equal(rec.opened[5], T0 + DAY);
  assert.equal(S.withOpened(rec, all, T0 + 2 * DAY).opened[5], T0 + DAY);
});

test("a record from the three-stage journey keeps its prizes on Stages 1, 3 and 5", () => {
  const old = JSON.stringify({ v: 1, startedAt: T0, free: true, claimed: { 1: T0, 2: T0 + 1 }, before: [], seenDone: 4, newCreatorsUntil: T0 + 7 * DAY });
  const rec = S.recordIn(old);
  assert.deepEqual(rec.claimed, { 1: T0, 3: T0 + 1 });
  assert.deepEqual(rec.opened, {});
  assert.equal(S.recordIn("nope"), null);
  assert.deepEqual(S.recordIn(JSON.stringify(rec)).claimed, { 1: T0, 3: T0 + 1 }, "a five-stage record is read as it is");
});

test("Stage 5's coupon: 50% off a first Tinkerer month, monthly only, 30 days from the stage opening", () => {
  assert.equal(R.journeyCouponOf(S.newRecord(T0, true, none)), null, "not before Stage 5 opens");
  const rec = S.withOpened(S.newRecord(T0, true, none), all, T0);
  const c = R.journeyCouponOf(rec);
  assert.equal(c.code, "JOURNEY50");
  assert.equal(c.value, 50);
  assert.deepEqual(c.plans, ["tinkerer"]);
  assert.deepEqual(c.cycles, ["monthly"]);
  assert.equal(c.ends, "2027-01-13");
  const list = [...C.COUPONS, c];
  const ctx = { tier: "tinkerer", due: 10, now: T0 + DAY, used: new Set(), cycle: "monthly" };
  const ok = C.checkCoupon("journey50", ctx, list);
  assert.equal(ok.ok, true);
  assert.equal(ok.saving, 5);
  assert.equal(C.checkCoupon("JOURNEY50", { ...ctx, cycle: "yearly" }, list).reason, "plan");
  assert.equal(C.checkCoupon("JOURNEY50", { ...ctx, tier: "builder" }, list).reason, "plan");
  assert.equal(C.checkCoupon("JOURNEY50", ctx).reason, "unknown", "another account doesn't have it");
  assert.equal(C.checkCoupon("JOURNEY50", { ...ctx, now: T0 + 31 * DAY }, list).reason, "ended");
  assert.equal(R.liveJourneyCoupon(rec, [], T0 + DAY).code, "JOURNEY50");
  assert.equal(R.liveJourneyCoupon(rec, [{ coupon: { code: "JOURNEY50" } }], T0 + DAY), null, "once used, gone");
  assert.equal(R.liveJourneyCoupon(rec, [], T0 + 31 * DAY), null, "past its last day, gone");
  assert.match(R.couponCheckoutHref(), /^\/settings\/plan\/checkout\?plan=tinkerer&cycle=monthly&coupon=JOURNEY50$/);
  assert.match(R.couponCheckoutHref(true), /^\/m\/plans\/checkout\?plan=tinkerer&cycle=monthly&coupon=JOURNEY50$/);
});

test("Stage 3's reward: the first own sale after the claim keeps the whole price, once", () => {
  const own = (id) => id === "mine";
  const rec = S.newRecord(T0, true, none);
  assert.equal(R.journeyFeeBps(rec, [], "mine", own), 250, "not won yet");
  const won = S.claimed(rec, stage(3), T0);
  assert.equal(R.journeyFeeBps(won, [], "mine", own), 0);
  assert.equal(R.journeyFeeBps(won, [], "theirs", own), 250, "only the user's own project");
  assert.equal(R.feeFreeWaiting(won, [], own), true);
  const sold = [{ projectId: "mine", at: T0 + 5, fees: { ideezaBps: 0 } }];
  assert.equal(R.journeyFeeBps(won, sold, "mine", own), 250, "used: the fee is back");
  assert.equal(R.feeFreeWaiting(won, sold, own), false);
  assert.equal(R.journeyFeeBps(won, [{ projectId: "mine", at: T0 + 5, fees: { ideezaBps: 250 } }], "mine", own), 0, "a sale with the fee doesn't use it");
});

test("the Founding creator badge comes with Stage 5's claim", () => {
  const rec = S.newRecord(T0, true, none);
  assert.equal(R.foundingCreator(rec), false);
  assert.equal(R.foundingCreator(S.claimed(rec, stage(3), T0)), false);
  assert.equal(R.foundingCreator(S.claimed(rec, stage(5), T0)), true);
});

test("makeSale takes the fee it is given (0 for the fee-free first sale)", () => {
  const src = readFileSync("src/lib/market/purchase.ts", "utf8");
  assert.match(src, /const feeBps = ctx\.feeBps \?\? IDEEZA_FEE_BPS;/);
  assert.match(src, /ideezaBps: feeBps/);
  assert.equal(typeof P.makeSale, "function");
  for (const f of ["src/components/projects/listing/close-auction-dialog.tsx", "src/components/mobile/project-earn/sell/main-row.tsx"])
    assert.match(readFileSync(f, "utf8"), /feeBps: journeyFeeBps\(/, `${f} passes the journey's fee`);
});

test("what counts: Keep private never; the small features from the user's own work", () => {
  const f = F.journeyFactsOf([proj("a", { built: 1 }), proj("b", { public: true, network: true, pictures: true })], { profile: false, comments: 2, quotes: 0 });
  assert.equal(f.publicProjects, 1);
  assert.equal(f.profile, 0);
  assert.equal(f.comments, 2);
  assert.equal(f.networks, 1);
  assert.equal(f.pictures, 1);
  assert.equal(f.quotes, 0);
  assert.equal(f.businessPlans, 0);
});

test("only Free sees it; after an upgrade it stays until every stage is settled; Hide for 7 days", () => {
  const rec = S.newRecord(T0, true, none);
  const now = S.journeyNow(none, rec);
  assert.equal(S.journeyShows(null, true, null), true);
  assert.equal(S.journeyShows(null, false, null), false);
  assert.equal(S.journeyShows(S.newRecord(T0, false, none), false, now), false);
  assert.equal(S.journeyShows(rec, false, now), true);
  const hidden = S.hiddenFor(rec, T0);
  assert.equal(S.hidden(hidden, T0 + 6 * DAY), true);
  assert.equal(S.hidden(hidden, T0 + 8 * DAY), false);
});

test("the New creators row is gone from Innovations (its days were dropped as a reward)", () => {
  assert.equal(existsSync("src/components/newsfeed/new-creators.tsx"), false);
  assert.doesNotMatch(readFileSync("src/components/newsfeed/newsfeed.tsx", "utf8"), /NewCreators/);
});

test("the steps never talk about plans or upgrading (the coupon's words live in rewards.ts), DS values only", () => {
  const files = ["src/lib/journey/steps.ts", "src/lib/journey/facts.ts", ...readdirSync("src/components/journey").map((f) => `src/components/journey/${f}`)];
  for (const f of new Set(files)) {
    const words = readFileSync(f, "utf8")
      .split("\n")
      .filter((l) => !/^\s*(\/\/|\*|\/\*|import\b|\} from )/.test(l))
      .join("\n")
      .replace(/business[ -]plan/g, "business-doc"); // the feature and its page, not a plan to buy
    // A string on one line (a field named `plan` in code between two strings is not words).
    assert.doesNotMatch(words, /"[^"\n]*\b(upgrade|Upgrade|plan|Plan|Tinkerer|Builder plan|Pro)\b[^"\n]*"/, `${f} names a plan`);
    assert.doesNotMatch(words, /#[0-9a-fA-F]{3,8}\b|rgba?\(/, `${f} has a colour of its own`);
    assert.doesNotMatch(words, /var\(--spacing-14\)/, `${f} uses a spacing that doesn't exist`);
  }
  assert.doesNotMatch(readFileSync("src/lib/journey/rewards.ts", "utf8"), /[Uu]pgrade/);
});

test("a locked stage names the stage right before it, and every stage's box has the same width", () => {
  const src = readFileSync("src/components/journey/journey-panel.tsx", "utf8");
  assert.match(src, /Opens when Stage \{selected\.n - 1\} is done\./);
  assert.doesNotMatch(src, /Finish Stage/, "the same line under every locked stage said nothing new");
  assert.doesNotMatch(src, /w-\[48px\]/, "the stages without a prize had a box too tight for their name");
  assert.match(src, /on && GLASS,/, "only the picked stage draws a box");
  assert.doesNotMatch(src, /hover:bg-\[/, "a hovered stage's box sat glued to the picked one");
});

test("sharing a Draft opens the mint made for sharing: titled Share to Innovations, no box to tick, Sign and share", async () => {
  // Owner 2026-12-15: "I came to share it — why a 'Keep it private' page, and why tick Share to
  // Innovations again?" A Draft is minted before it goes on Innovations; the page now says share.
  const route = await import("../../.tmp-test/lib/manual/earn-route.js");
  assert.equal(route.earnShareMintHref("proj 1"), "/projects/proj%201/earn/mint?intent=save&share=1");
  const read = (f) => readFileSync(f, "utf8");
  assert.match(read("src/components/projects/details/project-menu.tsx"), /router\.push\(earnShareMintHref\(project\.id\)\)/, "web ⋯ › Share to Innovations on a Draft");
  assert.match(read("src/components/mobile/project/sheets.tsx"), /earnShareMintHref\(project\.id\)/, "phone ⋯ › Share to Feed on a Draft");
  const app = read("src/components/brief/brief-app.tsx");
  assert.match(app, /\.\.\.\(sharing \? \{ shareToNewsfeed: true \} : null\)/, "the share is already chosen");
  const details = read("src/components/brief/step-details.tsx");
  assert.match(details, /title=\{sharing \? SHARE_HEADING : HEADING\[intent\]\}/);
  assert.match(details, /const SHARE_HEADING = "Share to Innovations";/);
  assert.match(details, /share=\{!sharing\}/, "no Share to Innovations box when the page was opened to share");
  assert.match(read("src/components/brief/step-review.tsx"), /const SHARE_CTA = "Sign and share";/);
  assert.match(read("src/components/mobile/project-earn/mint/mint-steps.tsx"), /const share = sharing \? null :/, "the phone has no Share toggle either");
  // Every video started before it can be signed (the share dialog's own rule), so the mint never
  // goes through without the post the user came for.
  assert.match(app, /const purpose = sharing \? "showcase" :/);
  assert.match(read("src/components/mobile/project-earn/mint/mint-flow.tsx"), /const purpose = sharing \? "showcase" :/);
  // Sharing mints it, and a mint takes one of the plan's projects (owner 2026-12-15: "to make it
  // private it must have room — a plain draft is never shared"): with no room, the limit card,
  // on the web and on the phone, however the mint was opened.
  assert.match(read("src/components/brief/mint-page.tsx"), /if \(status === "draft" && room\.full\)/);
  assert.match(read("src/components/mobile/project-earn/mint/mint-screen.tsx"), /if \(view\.summary\.status === "draft" && room\.full\)[\s\S]*<PublishLimitCard/);
});
