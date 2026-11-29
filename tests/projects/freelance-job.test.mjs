// Freelance hiring, the job page's words (plan B04–B07, E02–E14): the one proposal count, the
// Status filter, a direct offer's line, banner, date row and the button that funds it.
import { test } from "node:test";
import assert from "node:assert/strict";

const view = await import("../../.tmp-test/lib/freelance/job-view.js");
const money = await import("../../.tmp-test/lib/freelance/money.js");

const DAY = 24 * 60 * 60 * 1000;
const T = new Date(2026, 6, 28, 10, 0).getTime(); // 28 Jul 2026
const prop = (id, status) => ({ id, jobId: "j", freelancerId: "kael", at: T, coverLetter: "", attachments: [], price: 0, milestones: [], delivery: "", revisions: 2, status });
const fixed = { payType: "fixed", amount: 250000 };
const hourly = { payType: "hourly", rate: 4500 };
const milestone = {
  payType: "milestone",
  milestones: [
    { id: "a", title: "One", amount: 50000, due: T },
    { id: "b", title: "Two", amount: 80000, due: T },
    { id: "c", title: "Three", amount: 120000, due: T },
  ],
};
const offer = (status, extra = {}) => ({ id: "o", freelancerId: "nick", terms: fixed, sentAt: T, expiresAt: T + 3 * DAY, status, ...extra });

test("F6: one proposal count — every arrived proposal that isn't declined, the cards under All", () => {
  const list = [prop("a", "new"), prop("b", "shortlisted"), prop("c", "declined"), prop("d", "hired")];
  assert.equal(view.proposalCount(list), 3);
  assert.deepEqual(view.filterProposals(list, "all").map((p) => p.id), ["a", "b", "d"]);
  assert.deepEqual(view.filterProposals(list, "declined").map((p) => p.id), ["c"]);
  assert.deepEqual(view.filterProposals(list, "shortlisted").map((p) => p.id), ["b"]);
  assert.deepEqual(view.PROPOSAL_FILTERS.map((f) => f.label), ["All", "New", "Shortlisted", "Declined", "Hired"]);
});

test("E08: the offer line and E06's sent line, in the job's pay type", () => {
  assert.equal(view.offerLine(fixed, "1to3m"), "$2,500 · Fixed Price · 1-3 months");
  assert.equal(view.offerLine(hourly, null), "$45/hr · Hourly Rate");
  assert.equal(view.offerLine(milestone, "1to4w"), "$2,500 · Milestone · 1 to 4 weeks");
  assert.equal(view.offerSentLine(fixed), "$2,500 · Fixed Price");
  assert.deepEqual(view.offerMoneyRow(hourly), ["Rate", "$45/hr"]);
  assert.deepEqual(view.offerMoneyRow(milestone), ["Budget", "$2,500"]);
  assert.equal(view.milestoneCount(milestone), 3);
});

test("E13: the accepted offer's primary names what happens and what it costs, the 10% fee included", () => {
  assert.equal(view.fundLabel(fixed), "Fund Escrow — $2,750");
  assert.equal(view.fundLabel(milestone), "Fund Milestone 1 — $550");
  assert.equal(view.fundLabel(hourly), "Start Hourly Contract");
});

test("E02: the Send Offer note in each pay type's words", () => {
  assert.match(view.offerNote("fixed", "Nick Rough"), /^These are the terms from your job post — Nick Rough can only accept or decline them\. Nothing is charged until they accept, and the offer expires in 3 days\.$/);
  assert.match(view.offerNote("hourly", "Nick Rough"), /No upfront payment; you are charged weekly for approved hours\. The offer expires in 3 days\.$/);
  assert.match(view.offerNote("milestone", "Nick Rough"), /You fund milestone 1 after acceptance\. The offer expires in 3 days\.$/);
});

test("E07, E11, E12, E13: the banner over the offer card", () => {
  const exp = money.dateText(T + 3 * DAY);
  assert.deepEqual(view.offerBanner(offer("pending"), "Nick Rough", 2), {
    tone: "attention",
    text: `Offer sent to Nick Rough — awaiting their response. You cannot send another offer for this job until they respond or the offer expires on ${exp}.`,
  });
  const declined = view.offerBanner(offer("declined", { answeredAt: T + 2 * DAY }), "Nick Rough", 2);
  assert.equal(declined.tone, "error");
  assert.equal(declined.text, `Nick Rough declined your offer on ${money.dateText(T + 2 * DAY)}. You can send an offer to another freelancer, or review the 2 proposals below.`);
  assert.match(view.offerBanner(offer("declined"), "Nick Rough", 1).text, /review the proposal below\.$/);
  assert.match(view.offerBanner(offer("declined"), "Nick Rough", 0).text, /You can send an offer to another freelancer\.$/);
  assert.deepEqual(view.offerBanner(offer("expired"), "Nick Rough", 2), {
    tone: "attention",
    text: `Your offer to Nick Rough expired on ${exp} without a response. You can resend it or send an offer to someone else.`,
  });
  const by = money.dateText(T + 2 * DAY);
  assert.equal(view.offerBanner(offer("accepted", { fundBy: T + 2 * DAY }), "Nick Rough", 0).text, `Nick Rough accepted your offer. Fund escrow by ${by} to start the order — nothing has been charged yet.`);
  assert.equal(view.offerBanner(offer("accepted", { fundBy: T + 2 * DAY, terms: hourly }), "Nick Rough", 0).text, `Nick Rough accepted your offer. Start the contract by ${by} — nothing has been charged yet.`);
  assert.equal(view.offerBanner(offer("accepted", { terms: milestone }), "Nick Rough", 0).text, "Nick Rough accepted your offer. Fund milestone 1 to start the order — nothing has been charged yet.");
  assert.equal(view.offerBanner(offer("withdrawn"), "Nick Rough", 0), null);
  assert.equal(view.offerBanner(offer("funded"), "Nick Rough", 0), null);
});

test("E08–E13: the card's date row", () => {
  assert.deepEqual(view.offerWhen(offer("pending")), ["Sent", `${money.dateText(T)} · expires ${money.dateText(T + 3 * DAY)}`]);
  assert.deepEqual(view.offerWhen(offer("declined", { answeredAt: T + DAY })), ["Declined", money.dateText(T + DAY)]);
  assert.deepEqual(view.offerWhen(offer("expired")), ["Expired", `${money.dateText(T + 3 * DAY)} · no response`]);
  assert.deepEqual(view.offerWhen(offer("accepted", { answeredAt: T + DAY, fundBy: T + 2 * DAY })), ["Accepted", `${money.dateText(T + DAY)} · fund by ${money.dayMonth(T + 2 * DAY)}`]);
  assert.deepEqual(view.offerWhen(offer("accepted", { answeredAt: T + DAY, fundBy: T + 2 * DAY, terms: hourly })), ["Accepted", `${money.dateText(T + DAY)} · start by ${money.dayMonth(T + 2 * DAY)}`]);
});
