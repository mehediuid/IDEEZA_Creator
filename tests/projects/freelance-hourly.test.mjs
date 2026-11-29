// Freelance hiring, the hourly order screens (plan C20–C26, C29–C31, C40): the day the work diary
// opens on, the Time Zone choices, how logged time reads and how Dispute Hours reads its fields.
import { test } from "node:test";
import assert from "node:assert/strict";

const hourly = await import("../../.tmp-test/lib/freelance/hourly.js");
const diary = await import("../../.tmp-test/lib/freelance/diary.js");
const money = await import("../../.tmp-test/lib/freelance/money.js");
const { seedData } = await import("../../.tmp-test/lib/freelance/seed.js");

const NOW = new Date(2026, 10, 25, 15, 30).getTime(); // a Wednesday afternoon
const soil = () => seedData(NOW).orders.find((o) => o.id === "s-order-soil");

test("hourly: the diary opens on the newest day with logged time", () => {
  const order = soil();
  const day = hourly.latestLoggedDay(order, NOW);
  assert.ok(day <= money.dayStart(NOW));
  assert.ok(diary.diaryDay(order, day, NOW).length > 0);
  for (let d = money.addDays(day, 1); d <= money.dayStart(NOW); d = money.addDays(d, 1)) {
    assert.equal(diary.diaryDay(order, d, NOW).length, 0, "no newer day has time");
  }
});

test("hourly: a contract you started a moment ago opens on today", () => {
  const order = { ...soil(), sample: undefined, createdAt: NOW - 5_000 };
  assert.equal(hourly.latestLoggedDay(order, NOW), money.dayStart(NOW));
});

test("hourly: a contract started today never looks before its first day", () => {
  const order = { ...soil(), createdAt: money.dayStart(NOW) };
  const day = hourly.latestLoggedDay(order, NOW);
  assert.equal(day, money.dayStart(NOW));
});

test("hourly: Time Zone choices put your zone first, written (GMT+n), no repeats", () => {
  const list = hourly.diaryZoneChoices({ value: "device", zone: "Asia/Dhaka", device: true }, NOW);
  assert.equal(list[0].value, "device");
  assert.equal(list[0].label, "(GMT+6)");
  assert.match(list[0].sub, /Asia\/Dhaka · this device/);
  assert.equal(list.filter((z) => z.sub.startsWith("Asia/Dhaka")).length, 1);
  assert.equal(list.find((z) => z.value === "UTC").label, "(GMT)");
  const chosen = hourly.diaryZoneChoices({ value: "Europe/Berlin", zone: "Europe/Berlin", device: false }, NOW);
  assert.match(chosen[0].sub, /your time zone/);
  assert.equal(chosen.filter((z) => z.value === "Europe/Berlin").length, 1);
});

test("hourly: logged time reads 2h 40m, 40m, 3h and 0h", () => {
  assert.equal(hourly.loggedText(160), "2h 40m");
  assert.equal(hourly.loggedText(40), "40m");
  assert.equal(hourly.loggedText(180), "3h");
  assert.equal(hourly.loggedText(0), "0h");
  assert.equal(hourly.clockOf(270), "4:30");
  assert.equal(hourly.clockOf(0), "0:00");
});

test("hourly: whole numbers typed into Change Limit", () => {
  assert.equal(hourly.wholeOf(" 40 "), 40);
  assert.equal(hourly.wholeOf("4o"), null);
});
