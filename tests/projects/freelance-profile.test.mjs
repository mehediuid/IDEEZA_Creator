// A freelancer's profile as a client sees it (plan SvLA8d9dXxoBGBi3gGNPuS): the Freelancer Panel's
// public profile fields, with numbers that agree everywhere.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";

const { FREELANCERS } = await import("../../.tmp-test/lib/freelance/people.js");
const { PROFILES } = await import("../../.tmp-test/lib/freelance/profile-data.js");
const profiles = await import("../../.tmp-test/lib/freelance/profiles.js");

const LEVELS = new Set(["Basic", "Conversational", "Fluent", "Native or bilingual"]);

test("every sample freelancer has a profile, with only the panel's public fields", () => {
  for (const f of FREELANCERS) {
    const p = PROFILES[f.id];
    assert.ok(p, `${f.id} has a profile`);
    assert.equal(p.id, f.id);
    assert.ok(p.headline.length > 10, `${f.id} headline`);
    assert.ok(p.about.length > 40, `${f.id} about`);
    assert.equal(p.highlights.length, 3, `${f.id} has three highlight lines`);
    assert.ok(p.portfolio.length >= 1, `${f.id} portfolio`);
    assert.ok(p.experience.length >= 1, `${f.id} experience`);
    assert.ok(p.education.length >= 1, `${f.id} education`);
    assert.ok(p.languages.length >= 1 && p.languages.every((l) => LEVELS.has(l.level)), `${f.id} languages use the panel's levels`);
    assert.equal(p.verified.identity, true, `${f.id}: the panel keeps a profile private until KYC`);
    assert.ok(p.jobsCompleted > 0 && p.onTime > 0 && p.onTime <= 100 && p.repeatClients >= 0 && p.repeatClients <= 100);
    assert.ok(profiles.localTimeOf(p.timeZone, Date.now()), `${f.id} has a real time zone`);
    // Nothing private from the panel: no completion, performance health, email or phone on a profile.
    for (const key of ["completion", "performance", "email", "phone", "successScore", "cancellationRate", "disputes"]) {
      assert.equal(key in p, false, `${f.id} profile has no ${key}`);
    }
  }
});

test("the stars add up to the review count and average to the rating; Show all lists exactly that many", () => {
  for (const f of FREELANCERS) {
    const p = PROFILES[f.id];
    assert.equal(p.stars.reduce((s, n) => s + n, 0), f.reviews, `${f.id} star counts = ${f.reviews} reviews`);
    assert.equal(profiles.averageOf(p).toFixed(1), f.rating.toFixed(1), `${f.id} stars average to ${f.rating}`);
    const all = profiles.reviewsOf(f);
    assert.equal(all.length, f.reviews, `${f.id}: every review is listed`);
    for (let s = 5; s >= 1; s--) assert.equal(all.filter((r) => r.stars === s).length, p.stars[5 - s], `${f.id} ${s}-star reviews`);
    for (let i = 1; i < all.length; i++) assert.ok(all[i - 1].at >= all[i].at, `${f.id} reviews newest first`);
    assert.ok(all.every((r) => r.at >= f.memberSince), `${f.id}: no review before they joined`);
    assert.ok(all.every((r) => r.amount > 0 && r.project && r.client && r.country && r.text), `${f.id} every review is complete`);
    assert.deepEqual(profiles.reviewsOf(f), all, `${f.id}: the same list every time`);
    assert.ok(all.filter((r) => r.stars < 5).every((r) => !/five stars/i.test(r.text)), `${f.id}: no "five stars" in a lower review`);
  }
});

test("Nick Rough is the Freelancer Panel's Nick (D1)", () => {
  const nick = FREELANCERS.find((f) => f.id === "nick");
  const p = PROFILES.nick;
  assert.equal(nick.location, "Dhaka, BD");
  assert.equal(profiles.placeOf(nick.location), "Dhaka, Bangladesh");
  assert.equal(nick.rate, 4500);
  assert.equal(nick.rating, 4.9);
  assert.equal(nick.reviews, 132);
  assert.equal(profiles.earnedShort(nick.earned), "$64k+");
  assert.equal(p.headline, "Hardware & Firmware Engineer · PCB / ESP32 / Embedded");
  assert.equal(p.jobsCompleted, 87);
  assert.deepEqual([nick.jobSuccess, p.onTime, p.repeatClients], [98, 96, 41]);
  assert.equal(p.topRated, true);
  assert.deepEqual(p.portfolio.map((x) => x.title), ["Smart Home Hub PCB", "Sensor Firmware ESP32", "Smart Plug Enclosure"]);
  const first = profiles.reviewsOf(nick).slice(0, 4);
  assert.deepEqual(first.map((r) => [r.client, r.stars, r.project, r.amount]), [
    ["Liam Smith", 5, "Battery Management System Schematic", 100_000],
    ["Emma Johnson", 5, "ESP32 Sensor Firmware", 140_000],
    ["Daniel Lee", 5, "Smart Plug Enclosure (3D)", 60_000],
    ["Mark T.", 4, "LED Driver Board", 12_000],
  ]);
  assert.deepEqual(profiles.starSharesOf(p), [89, 9, 2, 1, 0]);
});

test("Top Rated only where the panel gives it (D9)", () => {
  assert.deepEqual(
    FREELANCERS.filter((f) => PROFILES[f.id].topRated).map((f) => f.id),
    ["nick"],
  );
});

test("portfolio covers are pictures in the app, each used once (D7)", () => {
  const covers = FREELANCERS.flatMap((f) => PROFILES[f.id].portfolio.map((x) => x.cover)).filter(Boolean);
  assert.equal(new Set(covers).size, covers.length, "no picture used twice");
  for (const c of covers) assert.ok(existsSync(join(process.cwd(), "public", c)), `${c} exists`);
});

test("small helpers: place, initials, GMT offset", () => {
  assert.equal(profiles.placeOf("Austin, US"), "Austin, United States");
  assert.equal(profiles.placeOf("Somewhere"), "Somewhere");
  assert.equal(profiles.initialsOf("Liam Smith"), "LS");
  assert.equal(profiles.initialsOf("Mark T."), "MT");
  assert.equal(profiles.gmtOffsetOf("Asia/Dhaka", Date.UTC(2026, 10, 26)), "GMT+6");
});
