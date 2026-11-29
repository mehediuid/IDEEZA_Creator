// Freelance › the payment page (plan B16–B25, E15–E18, D2): which hire it pays for, the summary
// and its main button, the hourly limits, and the Billing Address kept in Settings' billing details.
import { test } from "node:test";
import assert from "node:assert/strict";

const pay = await import("../../.tmp-test/lib/freelance/pay.js");
const rules = await import("../../.tmp-test/lib/freelance/rules.js");
const { seedData } = await import("../../.tmp-test/lib/freelance/seed.js");

const NOW = new Date(2026, 10, 25, 15, 30).getTime();
const fixed = { payType: "fixed", amount: 110000 };
const milestones = {
  payType: "milestone",
  milestones: [
    { id: "a", title: "Schematic + component selection", amount: 34400, due: NOW },
    { id: "b", title: "PCB layout + fabrication files", amount: 80000, due: NOW },
    { id: "c", title: "Firmware + OTA", amount: 70000, due: NOW },
  ],
};
const hourly = { payType: "hourly", rate: 4200 };
const base = { delivery: "3 weeks", duration: "1to3m", weekly: 40, monthlyLimit: null };

test("summary from a proposal: Fixed · Delivery, charged today = the price + 10% fee, the button names it (B18, B19)", () => {
  const s = pay.paySummaryOf({ ...base, source: "proposal", terms: fixed });
  assert.deepEqual([s.amount, s.amountLabel, s.time, s.timeLabel], ["$1,100", "Fixed", "3 weeks", "Delivery"]);
  assert.deepEqual(s.lines, [{ label: "Charged today", value: "$1,210.00" }]);
  assert.equal(s.escrow, 110000);
  assert.equal(s.charge, 121000);
  assert.equal(s.primary, "Confirm & Fund Escrow — $1,210");
  assert.equal(s.note, "Full amount funded into escrow. Released after you approve or auto-releases after 14 days.");
});

test("summary from a proposal: First Milestone with its cents (F9), Timeline, the schedule, milestone 1 charged (B20)", () => {
  const s = pay.paySummaryOf({ ...base, source: "proposal", terms: milestones });
  assert.deepEqual([s.amount, s.amountLabel, s.time, s.timeLabel], ["$344.00", "First Milestone", "3 weeks", "Timeline"]);
  assert.deepEqual(
    s.schedule.map((r) => `${r.title} ${r.amount}`),
    ["1. Schematic + component selection $344", "2. PCB layout + fabrication files $800", "3. Firmware + OTA $700"],
  );
  assert.deepEqual(s.lines, [{ label: "You will be charged", value: "$378.40" }]);
  assert.equal(s.escrow, 34400);
  assert.equal(s.charge, 37840);
  assert.equal(s.primary, "Fund Milestone 1 — $378.40");
  assert.equal(s.note, "You'll fund the first milestone now. Each next milestone funds before work begins.");
});

test("summary from a proposal, hourly: the weekly cap and the monthly cap follow the pick (B21, B22, F11, F12)", () => {
  let s = pay.paySummaryOf({ ...base, source: "proposal", terms: hourly, weekly: 20 });
  assert.deepEqual([s.amount, s.amountLabel, s.time, s.timeLabel], ["$42/hr", "Rate", "20 hrs/week", "Weekly cap"]);
  assert.deepEqual(s.lines, [{ label: "Monthly cap", value: "$3,360" }]);
  assert.equal(s.charge, 0);
  assert.equal(s.primary, "Start Hourly Contract");
  assert.equal(s.note, "No upfront payment. Charged weekly for verified hours you approve Mon–Wed, with the 10% platform fee on top.");
  s = pay.paySummaryOf({ ...base, source: "proposal", terms: hourly, weekly: 40, monthlyLimit: 53300 });
  assert.deepEqual(s.lines, [{ label: "Monthly cap", value: "$533" }]);
  s = pay.paySummaryOf({ ...base, source: "proposal", terms: hourly, weekly: null });
  assert.equal(s.time, "—");
  assert.deepEqual(s.lines, [{ label: "Monthly cap", value: "—" }]);
});

test("summary from an offer: Fixed-price · Deadline, Hourly · Estimate with Est. total, Milestone · Schedule (E15, E16)", () => {
  const f = pay.paySummaryOf({ ...base, source: "offer", terms: { payType: "fixed", amount: 250000 } });
  assert.deepEqual([f.amount, f.amountLabel, f.time, f.timeLabel], ["$2,500", "Fixed-price", "1-3 months", "Deadline"]);
  assert.deepEqual(f.lines, [{ label: "Charged today", value: "$2,750.00" }]);
  assert.equal(f.primary, "Confirm & Fund Escrow — $2,750");
  assert.equal(pay.paySummaryOf({ ...base, duration: null, source: "offer", terms: fixed }).time, null);

  const h = pay.paySummaryOf({ ...base, source: "offer", terms: { payType: "hourly", rate: 4500 } });
  assert.deepEqual([h.amount, h.amountLabel, h.time, h.timeLabel], ["$45/hr", "Hourly", "40 hrs est.", "Estimate"]);
  assert.deepEqual(h.lines, [
    { label: "Est. total (40 hrs)", value: "$1,800" },
    { label: "Monthly cap", value: "$7,200" },
  ]);

  const m = pay.paySummaryOf({
    ...base,
    source: "offer",
    terms: { payType: "milestone", milestones: [{ id: "a", title: "Schematic", amount: 50000, due: NOW }, { id: "b", title: "Layout", amount: 100000, due: NOW }, { id: "c", title: "Firmware", amount: 100000, due: NOW }] },
  });
  assert.deepEqual([m.amount, m.amountLabel, m.time, m.timeLabel], ["$2,500", "Milestone", "3 milestones", "Schedule"]);
  assert.deepEqual(m.lines, [{ label: "Charged today", value: "$550.00" }]);
  assert.equal(m.escrow, 50000);
  assert.equal(m.charge, 55000);
  assert.equal(m.primary, "Fund Milestone 1 — $550");
});

test("a typed weekly limit is whole hours from 1 to 168", () => {
  assert.equal(pay.weeklyHoursOf("25"), 25);
  assert.equal(pay.weeklyHoursOf(" 168 "), 168);
  for (const bad of ["", "0", "169", "12.5", "-3", "ten"]) assert.equal(pay.weeklyHoursOf(bad), null, bad);
});

test("the wallet's heading names the freelancer and, for a milestone, which one", () => {
  assert.equal(pay.fundTitleOf("fixed", "Kurt Bates"), "Fund escrow for Kurt Bates");
  assert.equal(pay.fundTitleOf("milestone", "Sarah Lindqvist"), "Fund milestone 1 for Sarah Lindqvist");
  assert.equal(pay.fundTitleOf("milestone", "Sarah Lindqvist", 2), "Fund milestone 2 for Sarah Lindqvist");
});

test("which hire: a proposal on its own terms, the accepted offer on its terms, or why it can't go", () => {
  const data = seedData(NOW);
  const motor = pay.hireTargetOf(data, "s-job-motor", "s-p-mot-kurt", NOW);
  assert.equal(motor.ok, true);
  assert.equal(motor.source, "proposal");
  assert.equal(motor.freelancerId, "kurt");
  assert.deepEqual(motor.terms, { payType: "fixed", amount: 240000 });

  const bms = pay.hireTargetOf(data, "s-job-bms", undefined, NOW);
  assert.equal(bms.ok, true);
  assert.equal(bms.source, "offer");
  assert.deepEqual(bms.terms, { payType: "hourly", rate: 4500 });

  assert.equal(pay.hireTargetOf(data, "nope", undefined, NOW).title, "This job isn't here");
  assert.equal(pay.hireTargetOf(data, "s-job-motor", "nope", NOW).title, "This proposal isn't here");
  const pending = pay.hireTargetOf(data, "s-job-app", undefined, NOW);
  assert.equal(pending.ok, false);
  assert.match(pending.body, /still waiting for an answer/);
  assert.equal(pay.hireTargetOf(data, "s-job-clip", undefined, NOW).body, "Your offer was declined, so there is nothing to pay.");

  const declined = rules.declineProposal(data, "s-p-mot-kurt");
  assert.equal(declined.ok, true);
  const d = pay.hireTargetOf(declined.data, "s-job-motor", "s-p-mot-kurt", NOW);
  assert.equal(d.ok, false);
  assert.equal(d.body, "You declined this proposal. Undo it first.");

  const hired = rules.hire(data, { jobId: "s-job-motor", freelancerId: "kurt", terms: motor.terms, proposalId: "s-p-mot-kurt" }, NOW);
  assert.equal(hired.ok, true);
  const after = pay.hireTargetOf(hired.data, "s-job-motor", "s-p-mot-kurt", NOW);
  assert.equal(after.ok, false);
  assert.equal(after.title, "You've already hired for this job");
  assert.equal(after.action.href, `/freelance/orders/${hired.orderId}`);
});

test("Billing Address: read from Settings' details (else the account), saved back keeping the street lines", () => {
  const empty = { name: "", taxId: "", address: "", email: "" };
  assert.deepEqual(pay.billingAddressOf(empty, { email: "maya@demo.test", country: "BD" }), { email: "maya@demo.test", country: "BD", postalCode: "" });
  assert.deepEqual(pay.billingAddressOf(empty, null), { email: "", country: "", postalCode: "" });

  const saved = pay.billingWithAddress(empty, { email: " pay@studio.test ", country: "BD", postalCode: "7343" });
  assert.equal(saved.email, "pay@studio.test");
  assert.equal(saved.address, "7343\nBangladesh");
  assert.deepEqual(pay.billingAddressOf(saved, { email: "x@y.test", country: "US" }), { email: "pay@studio.test", country: "BD", postalCode: "7343" });

  const street = { ...empty, address: "12 Lake Road\nDhaka\n1212\nBangladesh", email: "a@b.test" };
  assert.deepEqual(pay.billingAddressOf(street, null), { email: "a@b.test", country: "BD", postalCode: "1212" });
  const moved = pay.billingWithAddress(street, { email: "a@b.test", country: "GB", postalCode: "SW1A 1AA" });
  assert.equal(moved.address, "12 Lake Road\nDhaka\nSW1A 1AA\nUnited Kingdom");

  const noPostcode = { ...empty, address: "12 Lake Road\nDhaka" };
  assert.deepEqual(pay.billingAddressOf(noPostcode, null), { email: "", country: "", postalCode: "" });
  assert.equal(pay.billingWithAddress(noPostcode, { email: "", country: "", postalCode: "" }).address, "12 Lake Road\nDhaka");

  assert.equal(pay.postalProblem(""), null);
  assert.equal(pay.postalProblem("94103-1234"), null);
  assert.equal(pay.postalProblem("Main Street 12"), pay.POSTCODE_PROBLEM);
});
