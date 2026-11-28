// Freelance hiring (plan 6kb82MWB4NLBRsTMShKyaJ, owner 2026-11-26 "sob recommended"): the money
// rules, every change a creator makes, the sample freelancers' planned moves and the sample work.
import { test } from "node:test";
import assert from "node:assert/strict";

const money = await import("../../.tmp-test/lib/freelance/money.js");
const rules = await import("../../.tmp-test/lib/freelance/rules.js");
const sim = await import("../../.tmp-test/lib/freelance/sim.js");
const { seedData } = await import("../../.tmp-test/lib/freelance/seed.js");
const diary = await import("../../.tmp-test/lib/freelance/diary.js");
const { decodeFreelance } = await import("../../.tmp-test/lib/freelance/store.js");

const NOW = new Date(2026, 10, 25, 15, 30).getTime(); // a Wednesday afternoon
const empty = () => ({ version: 1, seeded: 1, jobs: [], proposals: [], orders: [], payments: [] });
const ok = (r) => {
  assert.equal(r.ok, true, r.ok ? "" : r.reason);
  return r.data;
};

test("money: usd, the 10% fee on top of what the creator pays; the freelancer gets it all (owner 2026-11-26)", () => {
  assert.equal(money.usd(110000), "$1,100");
  assert.equal(money.usd(16250), "$162.50");
  assert.equal(money.usd2(10800), "$108.00");
  assert.equal(money.feeOf(18000), 1800);
  assert.equal(money.withFee(1400), 1540); // a $14 offer: you pay $15.40, the freelancer gets $14
  assert.equal(money.withFee(18000), 19800);
  assert.equal(money.escrowNoteOf(18000), "$180.00 held in escrow until you approve · $18.00 platform fee (10%)");
  assert.equal(money.releaseNoteOf(18000), "Freelancer receives the full $180.00");
  assert.equal(money.centsOf("1,500"), 150000);
  assert.equal(money.centsOf("42.5"), 4250);
  assert.equal(money.centsOf("0"), null);
  assert.equal(money.centsOf("4.555"), null);
  assert.equal(money.typedOf(4250), "42.50");
});

test("money: hourly caps (B21, B22, F11, F12, F21)", () => {
  assert.equal(money.weeklyCapOf(4500, 40), 180000);
  assert.equal(money.monthlyCapOf(4200, 40, null), 672000);
  assert.equal(money.monthlyCapOf(4200, 40, 53300), 53300);
  assert.equal(money.chargeFor(8 * 60, 4200), 33600); // 8 hrs at $42 = $336.00
  assert.equal(money.hoursText(160), "2h 40m");
  assert.equal(money.clockHours(32 * 60), "32:00 hrs");
});

test("money: an offer is on the job's terms (E04) and its fee box (E03)", () => {
  const f = { rate: 4500 };
  assert.deepEqual(money.offerTermsOf({ payType: "fixed", max: 250000, milestones: [] }, f), { payType: "fixed", amount: 250000 });
  assert.deepEqual(money.offerTermsOf({ payType: "hourly", max: 6000, milestones: [] }, f), { payType: "hourly", rate: 4500 });
  const ms = [{ id: "a", title: "One", amount: 50000, due: 1 }, { id: "b", title: "Two", amount: 200000, due: 2 }];
  const t = money.offerTermsOf({ payType: "milestone", max: 0, milestones: ms }, f);
  assert.equal(money.termsAmount(t), 250000);
  assert.deepEqual(money.feeBoxOf(t), { amount: 250000, fee: 25000, total: 275000, gets: 250000, fundedNow: 55000, payType: "milestone" });
  assert.deepEqual(money.feeBoxOf({ payType: "fixed", amount: 1400 }), { amount: 1400, fee: 140, total: 1540, gets: 1400, fundedNow: null, payType: "fixed" });
  assert.equal(money.budgetText({ payType: "hourly", min: 3000, max: 6000, milestones: [] }), "$30 – $60/hr");
  assert.equal(money.chargedToday("milestone", 0, ms), 50000);
  assert.equal(money.chargedToday("hourly", 4500, []), 0);
});

const input = (over = {}) => ({ ...rules.EMPTY_JOB_INPUT, title: "Motor board", category: "pcb", description: "Layout please", payType: "fixed", min: 150000, max: 250000, duration: "1to4w", skills: ["PCB Design"], ...over });

test("Post a Job: each step says why Next waits (A10), Max can't be below Min (A12)", () => {
  assert.equal(rules.stepProblem(input({ title: " " }), "details"), "Write a job title first.");
  assert.equal(rules.stepProblem(input({ min: 300000 }), "budget"), "Max budget can't be below the min.");
  assert.equal(rules.stepProblem(input({ payType: "hourly", min: 0 }), "budget"), "Enter a min and max rate.");
  assert.equal(rules.stepProblem(input({ payType: "milestone", milestones: [] }), "budget"), "Add at least one milestone.");
  assert.equal(rules.stepProblem(input({ skills: [] }), "skills"), "Add at least one skill.");
  assert.equal(rules.stepProblem(input(), "review"), null);
  assert.equal(rules.firstOpenStep(input({ duration: null })), "budget");
});

test("Post a Job: posting plans 3 proposals in the job's pay type (F7, X10); a draft keeps any step", () => {
  const r = rules.postJob(empty(), input(), NOW);
  const data = ok(r);
  assert.equal(data.jobs[0].status, "open");
  assert.equal(data.proposals.length, 3);
  assert.equal(rules.proposalsOf(data, r.jobId, NOW).length, 0, "none have arrived yet");
  assert.equal(rules.proposalsOf(data, r.jobId, NOW + 20_000).length, 3);
  for (const p of data.proposals) {
    assert.ok(p.price >= 150000 && p.price <= 250000);
    assert.equal(p.milestones.length, 0);
  }
  const d = rules.saveDraft(empty(), { ...rules.EMPTY_JOB_INPUT, title: "Half done" }, NOW);
  assert.equal(ok(d).jobs[0].status, "draft");
  assert.equal(rules.jobStateOf(d.data.jobs[0]), "draft");
  const posted = rules.postJob(d.data, input({ title: "Half done" }), NOW, d.jobId);
  assert.equal(ok(posted).jobs.length, 1);
  assert.equal(posted.data.jobs[0].status, "open");
});

test("Close Job: closed, a waiting offer withdrawn, proposals not yet arrived dropped (A27)", () => {
  const r = rules.postJob(empty(), input(), NOW);
  const closed = ok(rules.closeJob(r.data, r.jobId, NOW + 5_000));
  assert.equal(closed.jobs[0].status, "closed");
  assert.equal(closed.proposals.length, 1, "only the one that had arrived stays");
  assert.equal(rules.closeJob(closed, r.jobId, NOW).ok, false);
});

test("Decline, Undo and Shortlist (B06, B07)", () => {
  let data = seedData(NOW);
  data = ok(rules.declineProposal(data, "s-p-mot-kael"));
  assert.equal(data.proposals.find((p) => p.id === "s-p-mot-kael").status, "declined");
  data = ok(rules.undoDecline(data, "s-p-mot-kael"));
  assert.equal(data.proposals.find((p) => p.id === "s-p-mot-kael").status, "shortlisted");
  data = ok(rules.shortlistProposal(data, "s-p-mot-kurt"));
  assert.equal(data.proposals.find((p) => p.id === "s-p-mot-kurt").status, "shortlisted");
  assert.equal(rules.declineProposal(data, "s-p-hub-kurt").ok, false, "a hired proposal stays");
});

test("Hire from a profile: their proposal while it can be hired, nothing after a decline, else Send Offer", () => {
  let data = seedData(NOW);
  const job = () => data.jobs.find((j) => j.id === "s-job-motor");
  assert.deepEqual(rules.hireStateFor(data, job(), "kael", NOW), { proposalId: "s-p-mot-kael", blocked: null });
  assert.deepEqual(rules.hireStateFor(data, job(), "nick", NOW), { proposalId: null, blocked: null }, "no proposal: Send Offer");
  data = ok(rules.declineProposal(data, "s-p-mot-kael"));
  const declined = rules.hireStateFor(data, job(), "kael", NOW);
  assert.equal(declined.proposalId, null);
  assert.match(declined.blocked, /^You declined Kael's proposal\./);
  const hub = data.jobs.find((j) => j.id === "s-job-hub");
  assert.equal(rules.hireStateFor(data, hub, "kurt", NOW).blocked, "You've hired for this job. Its order is in Orders.");
});

test("A shortlisted proposal comes off the shortlist, or is declined and Undo brings it back shortlisted", () => {
  let data = seedData(NOW);
  const status = (id) => data.proposals.find((p) => p.id === id).status;
  data = ok(rules.unshortlistProposal(data, "s-p-mot-kael"));
  assert.equal(status("s-p-mot-kael"), "new");
  assert.equal(rules.unshortlistProposal(data, "s-p-mot-kael").ok, false, "only a shortlisted proposal comes off");
  data = ok(rules.shortlistProposal(data, "s-p-mot-kael"));
  data = ok(rules.declineProposal(data, "s-p-mot-kael"));
  assert.equal(status("s-p-mot-kael"), "declined");
  data = ok(rules.undoDecline(data, "s-p-mot-kael"));
  assert.equal(status("s-p-mot-kael"), "shortlisted");
  assert.equal(rules.unshortlistProposal(data, "s-p-hub-kurt").ok, false, "a hired proposal stays");
});

test("Direct offer: one at a time, accepted by the sample person, withdraw / cancel / resend (E02–E14)", () => {
  let data = seedData(NOW);
  const job = () => data.jobs.find((j) => j.id === "s-job-motor");
  data = ok(rules.sendOffer(data, "s-job-motor", "nick", NOW));
  assert.equal(rules.jobStateOf(job()), "offerPending");
  assert.deepEqual(rules.currentOffer(job()).terms, { payType: "fixed", amount: 250000 }, "the job's Max Budget (F28)");
  assert.equal(rules.sendOffer(data, "s-job-motor", "kurt", NOW).ok, false, "one offer at a time");
  assert.equal(rules.canHire(job()), false);
  // withdraw → open again
  const w = ok(rules.withdrawOffer(data, "s-job-motor", NOW + 1000));
  assert.equal(rules.jobStateOf(w.jobs.find((j) => j.id === "s-job-motor")), "open");
  // the sample person accepts after a few seconds
  const s = sim.settle(data, NOW + 7_000);
  assert.equal(s.changed, true);
  data = s.data;
  assert.equal(rules.jobStateOf(job()), "awaitingPayment");
  assert.ok(rules.currentOffer(job()).fundBy > NOW);
  // cancel the accepted offer → open again
  const c = ok(rules.cancelAcceptedOffer(data, "s-job-motor", NOW + 8_000));
  assert.equal(rules.jobStateOf(c.jobs.find((j) => j.id === "s-job-motor")), "open");
  // the sample expired offer can be resent
  const re = ok(rules.resendOffer(seedData(NOW), "s-job-lamp", NOW));
  assert.equal(rules.jobStateOf(re.jobs.find((j) => j.id === "s-job-lamp")), "offerPending");
  // an offer nobody answers expires after 3 days
  const app = sim.settle(seedData(NOW), NOW + 4 * money.DAY_MS).data.jobs.find((j) => j.id === "s-job-app");
  assert.equal(rules.currentOffer(app).status, "expired");
});

test("Hire from a fixed proposal: escrow funded, Hired, Order created, a Payments row (B19, B25, D6)", () => {
  let data = seedData(NOW);
  const r = rules.hire(data, { jobId: "s-job-motor", freelancerId: "kurt", proposalId: "s-p-mot-kurt", terms: { payType: "fixed", amount: 240000 } }, NOW);
  data = ok(r);
  const order = data.orders.find((o) => o.id === r.orderId);
  assert.equal(order.steps.length, 1);
  assert.equal(order.steps[0].status, "escrow");
  assert.equal(data.proposals.find((p) => p.id === "s-p-mot-kurt").status, "hired");
  assert.equal(rules.jobStateOf(data.jobs.find((j) => j.id === "s-job-motor")), "orderCreated");
  const row = data.payments.find((p) => p.orderId === r.orderId);
  assert.equal(row.type, "escrow");
  assert.equal(row.amount, 264000, "what left your wallet: $2,400 into escrow + $240 fee");
  assert.equal(row.note, "$2,400.00 held in escrow until you approve · $240.00 platform fee (10%)");
  assert.equal(rules.hire(data, { jobId: "s-job-motor", freelancerId: "kael", proposalId: "s-p-mot-kael", terms: { payType: "fixed", amount: 210000 } }, NOW).ok, false, "no second hire");
  assert.equal(rules.hiredCopy(order).title, "Escrow funded — order started");
});

test("Milestone order: delivery, Revision, Approve with the fee, Fund the next (C08–C13)", () => {
  let data = seedData(NOW);
  const r = rules.hire(data, { jobId: "s-job-lora", freelancerId: "sarah", proposalId: "s-p-lora-sarah", terms: { payType: "milestone", milestones: data.proposals.find((p) => p.id === "s-p-lora-sarah").milestones } }, NOW);
  data = ok(r);
  const order = () => data.orders.find((o) => o.id === r.orderId);
  assert.deepEqual(order().steps.map((s) => s.status), ["escrow", "awaiting"]);
  assert.equal(rules.fundStep(data, r.orderId, order().steps[1].id, NOW).ok, true, "a later milestone can be funded early");
  data = sim.settle(data, NOW + 13_000).data;
  assert.equal(order().steps[0].status, "review");
  assert.equal(order().steps[0].files.length, 3);
  assert.equal(rules.orderStateOf(order()), "review");
  assert.equal(rules.fundingNeeded(order()).id, order().steps[1].id, "the next milestone holds the work up");
  data = ok(rules.requestRevision(data, r.orderId, order().steps[0].id, "Move the antenna", NOW + 14_000));
  assert.equal(order().steps[0].status, "revision");
  data = sim.settle(data, NOW + 30_000).data;
  assert.equal(order().steps[0].status, "review");
  const copy = rules.approveCopy(order(), order().steps[0]);
  assert.match(copy.body, /gets the full \$380\.00\. The 10% platform fee was paid when you funded it/);
  data = ok(rules.releaseStep(data, r.orderId, order().steps[0].id, NOW + 31_000));
  assert.equal(order().steps[0].status, "released");
  const rel = data.payments.find((p) => p.type === "release" && p.orderId === r.orderId);
  assert.equal(rel.note, "Freelancer receives the full $380.00");
  assert.equal(data.payments.find((p) => p.type === "escrow" && p.stepId === order().steps[0].id).status, "done");
  data = ok(rules.fundStep(data, r.orderId, order().steps[1].id, NOW + 32_000));
  assert.equal(order().steps[1].status, "escrow");
  assert.equal(rules.fundingNeeded(order()), null);
});

test("A delivery nobody answers releases after 14 days", () => {
  const data = sim.settle(seedData(NOW), NOW + 15 * money.DAY_MS).data;
  const step = data.orders.find((o) => o.id === "s-order-hub").steps[1];
  assert.equal(step.status, "released");
  assert.equal(step.autoReleased, true);
});

test("Requests: refund up to what was paid, one of each kind, a line on the order (C33–C43)", () => {
  let data = seedData(NOW);
  const order = () => data.orders.find((o) => o.id === "s-order-hub");
  assert.equal(rules.paidOn(data, "s-order-hub"), 52800, "$180 + $300 into escrow, each with its 10% fee");
  assert.equal(rules.sendRequest(data, "s-order-hub", { kind: "refund", amount: 99999, reason: "poorQuality", message: "x" }, NOW).ok, false);
  assert.equal(rules.sendRequest(data, "s-order-hub", { kind: "refund", amount: 1000, reason: "wrongHours", message: "x" }, NOW).ok, false, "hourly-only reason");
  data = ok(rules.sendRequest(data, "s-order-hub", { kind: "refund", amount: 12000, reason: "poorQuality", message: "The DRC fails" }, NOW));
  assert.equal(rules.sendRequest(data, "s-order-hub", { kind: "refund", amount: 1000, reason: "other", message: "again" }, NOW).ok, false, "not twice");
  data = ok(rules.sendRequest(data, "s-order-hub", { kind: "cancel", reason: "unresponsive", details: "" }, NOW + 1));
  assert.deepEqual(rules.requestLines(order()).map((l) => l.line), ["Cancellation requested · Kurt has 3 days to answer", "Refund requested · $120.00"]);
});

test("Hourly: limits, manual time, pause; the diary adds up one way (C26–C32, F16)", () => {
  let data = seedData(NOW);
  assert.equal(rules.changeLimit(data, "s-order-soil", 0, null).ok, false);
  data = ok(rules.changeLimit(data, "s-order-soil", 20, 53300));
  assert.deepEqual([data.orders.find((o) => o.id === "s-order-soil").hourly.weeklyLimit, data.orders.find((o) => o.id === "s-order-soil").hourly.monthlyLimit], [20, 53300]);
  data = ok(rules.setManualAllowed(data, "s-order-soil", false));
  data = ok(rules.setPaused(data, "s-order-soil", true));
  assert.equal(rules.orderStateOf(data.orders.find((o) => o.id === "s-order-soil")), "paused");
  const soil = seedData(NOW).orders.find((o) => o.id === "s-order-soil");
  const t = diary.hourlyTotals(soil, NOW);
  assert.ok(t.sinceStart >= t.lastWeek + t.thisWeek);
  assert.equal(t.lastWeekCost, money.chargeFor(t.lastWeek, 5500));
  const days = Array.from({ length: 7 }, (_, i) => diary.dayMinutes(soil, money.addDays(t.lastWeekStart, i), NOW).total);
  assert.equal(days.reduce((a, b) => a + b, 0), t.lastWeek);
  assert.deepEqual(diary.diaryDay(soil, NOW, NOW), diary.diaryDay(soil, NOW, NOW), "the same day reads the same");
  const hours = rules.sendRequest(seedData(NOW), "s-order-soil", { kind: "disputeHours", sessions: [NOW + 1], reasons: ["idle"], explanation: "x", certified: true }, NOW);
  assert.equal(hours.ok, false, "only a session waiting for review");
});

test("Sample work: every state the Figma draws is planted, and the stats count it", () => {
  const data = seedData(NOW);
  const states = new Set(data.jobs.map(rules.jobStateOf));
  for (const s of ["draft", "open", "offerPending", "awaitingPayment", "orderCreated", "closed"]) assert.ok(states.has(s), s);
  const offerStates = new Set(data.jobs.flatMap((j) => j.offers.map((o) => o.status)));
  for (const s of ["pending", "accepted", "declined", "expired"]) assert.ok(offerStates.has(s), s);
  const orderStates = new Set(data.orders.map(rules.orderStateOf));
  for (const s of ["progress", "review", "completed", "paused"]) assert.ok(orderStates.has(s), s);
  assert.deepEqual(rules.awaitingFunding(data.orders).map((o) => o.id), ["s-order-hub"]);
  const st = rules.orderStats(data);
  assert.equal(st.inEscrow, 110000);
  assert.ok(st.totalSpent >= 18000 + 30000 + 80000 + 45000);
  assert.equal(rules.jobStats(data.jobs).offersPending, 1);
  assert.equal(data.jobs.length, 14, "more than one page of jobs");
  assert.equal(sim.settle(data, NOW).changed, false, "nothing is due the moment it is planted");
});

test("decodeFreelance: rows written when the fee came out of the payout read as fee on top", () => {
  const old = [
    { id: "e", type: "escrow", status: "escrow", note: "Held in escrow until you approve", amount: 1400 },
    { id: "r", type: "release", status: "done", note: "Freelancer receives $12.60 after 10% fee", amount: 1400 },
  ];
  const d = decodeFreelance(JSON.stringify({ version: 1, seeded: 1, jobs: [], proposals: [], orders: [], payments: old }));
  assert.deepEqual(d.payments.map((p) => [p.amount, p.note]), [
    [1540, "$14.00 held in escrow until you approve · $1.40 platform fee (10%)"],
    [1400, "Freelancer receives the full $14.00"],
  ]);
  const again = decodeFreelance(JSON.stringify({ ...d }));
  assert.deepEqual(again.payments, d.payments, "read twice, the same");
});

test("decodeFreelance: keeps well-formed rows, refuses what isn't the record", () => {
  const d = decodeFreelance(JSON.stringify({ version: 1, seeded: 1, jobs: [{ id: "j" }, { nope: 1 }], proposals: [], orders: [], payments: [] }));
  assert.equal(d.jobs.length, 1);
  assert.deepEqual(d.jobs[0].offers, []);
  assert.equal(decodeFreelance("not json"), null);
  assert.equal(decodeFreelance(JSON.stringify({ version: 2 })), null);
});

test("Messages: a freelancer conversation is about the job (job subject, fl: people)", async () => {
  const links = await import("../../.tmp-test/lib/messages/links.js");
  const rulesM = await import("../../.tmp-test/lib/messages/rules.js");
  const peopleM = await import("../../.tmp-test/lib/messages/people.js");
  const { freelancerMessageHref } = await import("../../.tmp-test/lib/freelance/routes.js");
  const href = freelancerMessageHref("kurt", "s-job-hub");
  const start = links.parseStart(new URL(href, "http://x").searchParams);
  assert.deepEqual(start, { kind: "job", to: "fl:kurt", jobId: "s-job-hub" });
  assert.equal(links.startHref(start), href);
  const subject = { kind: "job", jobId: "s-job-hub", title: "Smart Home Hub PCB" };
  assert.equal(rulesM.subjectKeyOf(subject), "j:s-job-hub");
  assert.equal(rulesM.subjectNameOf(subject), "Smart Home Hub PCB");
  assert.equal(peopleM.sourceOf("fl:kurt"), "freelance");
  assert.equal(peopleM.personOf("fl:kurt", { creators: [], teams: [] }).name, "Kurt Bates");
  assert.equal(peopleM.contextLineOf({ kind: "job" }), "Freelance job");
});

// A contract you start yourself (owner 2026-11-26: "Hire korle order a data asena"): the sample
// freelancer starts tracking at the hire, the way the other sample moves land on their own.
const hireSolar = (over = {}) => {
  const data = seedData(NOW);
  const r = rules.hire(data, { jobId: "s-job-solar", freelancerId: "kurt", proposalId: "s-p-solar-kurt", terms: { payType: "hourly", rate: 6000 }, weeklyLimit: 20, monthlyLimit: null, manualAllowed: false, ...over }, NOW);
  assert.equal(r.ok, true);
  return { data: r.data, order: r.data.orders.find((o) => o.id === r.orderId) };
};
const cellsOn = (order, day, now) => diary.diaryDay(order, day, now).flatMap((h) => h.cells);

test("Hourly you started: the freelancer starts tracking at the hire, one screenshot every 10 minutes", () => {
  const { order } = hireSolar();
  assert.equal(diary.hasDiary(order), true);
  assert.equal(cellsOn(order, NOW, NOW + 11_000).length, 0, "nothing before the first screenshot");
  const first = cellsOn(order, NOW, NOW + 13_000);
  assert.equal(first.length, 1);
  assert.equal(first[0].at, NOW, "the first slot opens at the hire");
  assert.equal(diary.diaryDay(order, NOW, NOW + 13_000)[0].kind, "tracked");
  assert.equal(cellsOn(order, NOW, NOW + 25 * 60_000).length, 3, "0, 10 and 20 minutes in");
  assert.ok(cellsOn(order, NOW, NOW + 6 * 3_600_000).every((c) => c.at >= NOW), "never before the hire");
  assert.equal(diary.dayMinutes(order, NOW, NOW + 25 * 60_000).total, 30);
});

test("Hourly you started: later weekdays follow Manual Time and the weekly limit; the page wakes for the next screenshot", () => {
  const { data, order } = hireSolar();
  const thu = money.addDays(money.dayStart(NOW), 1);
  const fri = money.addDays(thu, 1) + 12 * 3_600_000;
  const blocks = diary.diaryDay(order, thu, fri);
  assert.ok(blocks.length > 0, "Thursday has work");
  assert.ok(blocks.every((b) => b.kind === "tracked"), "manual time is off");
  const nextMon = money.addDays(money.weekStart(NOW), 7);
  assert.ok(diary.minutesBetween(order, nextMon, 7, money.addDays(nextMon, 8)) <= 20 * 60, "never past 20 hrs a week");
  const wake = sim.nextEventAt(data, NOW);
  assert.ok(wake > NOW && wake <= NOW + 12_000, "wakes for the first screenshot");
});

test("Hourly you started: the running week shows in Payments once time is logged, written once", () => {
  const { data, order } = hireSolar();
  const at = NOW + 25 * 60_000;
  const s = sim.settle(data, at);
  assert.equal(s.changed, true);
  const row = s.data.payments.find((p) => p.orderId === order.id && p.type === "hourly");
  assert.ok(row, "a Week of row");
  assert.equal(row.status, "inProgress");
  assert.equal(row.amount, money.withFee(money.chargeFor(30, 6000)), "the hours and the 10% fee on top");
  assert.equal(row.note, "0h 30m at $60/hr = $30.00 · $3.00 platform fee (10%)");
  assert.match(row.description, /^Week of .+ — Solar Charger Board Redesign$/);
  assert.equal(sim.settle(s.data, at).changed, false, "nothing new to write");
  assert.equal(sim.settle(data, NOW + 5_000).changed, false, "no row before any time is logged");
});

// Hourly review by session (owner 2026-11-26, "sob recommended"): each hour session of the diary is
// approved or disputed on its own; a session you leave is approved on its own once the Wednesday
// after its week ends; a disputed one is held out of the weekly charge until IDEEZA decides.
// Approving pays nothing: the money stays with the week's charge row.
const LATER = NOW + 4 * 3_600_000; // the first session (at most 3 hours) is over

test("Session review: a session still being tracked can't be reviewed yet", () => {
  const { order } = hireSolar();
  const [block] = diary.diaryDay(order, NOW, NOW + 13_000);
  assert.equal(diary.sessionStateOf(order, block, NOW + 13_000), "live");
  assert.equal(diary.pendingReview(order, NOW + 13_000).minutes, 0);
});

test("Session review: approve one session, dispute another, the rest wait; each only once", () => {
  const { data, order } = hireSolar();
  const p = diary.pendingReview(order, LATER);
  assert.ok(p.sessions.length >= 2, "the first session spans two or three hours");
  assert.equal(p.minutes, diary.dayMinutes(order, NOW, LATER).total);
  assert.equal(p.autoAt, money.addDays(money.weekStart(NOW), 10));
  const [s0, s1] = p.sessions;
  const a = rules.approveSessions(data, order.id, [s0], LATER);
  assert.equal(a.ok, true);
  assert.equal(a.data.payments.length, data.payments.length, "approving writes no payment");
  const d = rules.sendRequest(a.data, order.id, { kind: "disputeHours", sessions: [s1], reasons: ["idle"], explanation: "Idle most of the hour", certified: true }, LATER);
  assert.equal(d.ok, true);
  const o = d.data.orders.find((x) => x.id === order.id);
  const blocks = diary.diaryDay(o, NOW, LATER);
  const stateAt = (start) => diary.sessionStateOf(o, blocks.find((b) => b.start === start), LATER);
  assert.deepEqual([stateAt(s0), stateAt(s1)], ["approved", "disputed"]);
  const req = o.requests.find((r) => r.kind === "disputeHours");
  assert.deepEqual(req.sessions, [s1]);
  assert.equal(req.minutes, diary.blockMinutes(blocks.find((b) => b.start === s1)));
  assert.equal(rules.approveSessions(d.data, order.id, [s1], LATER).ok, false, "a disputed session can't be approved");
  assert.equal(rules.sendRequest(d.data, order.id, { kind: "disputeHours", sessions: [s0], reasons: ["idle"], explanation: "x", certified: true }, LATER).ok, false, "an approved session can't be disputed");
  assert.equal(rules.sendRequest(d.data, order.id, { kind: "disputeHours", sessions: [], reasons: ["idle"], explanation: "x", certified: true }, LATER).ok, false, "pick at least one session");
  assert.deepEqual(diary.pendingReview(o, LATER).sessions, p.sessions.filter((x) => x !== s0 && x !== s1));
  const auto = money.addDays(money.weekStart(NOW), 10) + 1;
  for (const b of blocks.filter((b) => b.start !== s0 && b.start !== s1)) assert.equal(diary.sessionStateOf(o, b, auto), "auto");
  assert.equal(diary.sessionStateOf(o, blocks.find((b) => b.start === s1), auto), "disputed", "a disputed session stays disputed");
});

test("Session review: the week's charge keeps every hour but the disputed ones, which are held", () => {
  const { data, order } = hireSolar();
  const p = diary.pendingReview(order, LATER);
  const [s0, s1] = p.sessions;
  const approved = rules.approveSessions(sim.settle(data, LATER).data, order.id, [s0], LATER).data;
  const weekRow = (dd) => dd.payments.find((x) => x.orderId === order.id && x.description.startsWith("Week of"));
  assert.equal(weekRow(sim.settle(approved, LATER).data).amount, money.withFee(money.chargeFor(p.minutes, 6000)), "approval doesn't change the charge");
  const disputed = rules.sendRequest(approved, order.id, { kind: "disputeHours", sessions: [s1], reasons: ["unrelated"], explanation: "Not this project", certified: true }, LATER).data;
  const held = diary.blockMinutes(diary.diaryDay(order, NOW, LATER).find((b) => b.start === s1));
  const row = weekRow(sim.settle(disputed, LATER).data);
  assert.equal(row.amount, money.withFee(money.chargeFor(p.minutes - held, 6000)));
  assert.match(row.note, /held in a dispute/);
  const auto = money.addDays(money.weekStart(NOW), 10) + 1;
  const charged = weekRow(sim.settle(disputed, auto).data);
  assert.equal(charged.status, "done");
  const week = diary.minutesBetween(order, money.weekStart(NOW), 7, auto);
  assert.equal(charged.amount, money.withFee(money.chargeFor(week - held, 6000)), "every hour of the week is charged but the disputed one");
});
