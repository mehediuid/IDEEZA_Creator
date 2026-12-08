// The public website (website P0): Join on a hackathon page survives Sign up,
// Pricing opens signed out (both gates), and the sitemap lists every public page.
import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.window = globalThis;
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {}, key: () => null, length: 0 };

const auth = await import("../../.tmp-test/lib/account/auth.js");
const { publicPaths } = await import("../../.tmp-test/lib/site/public-paths.js");
const { HACKATHONS } = await import("../../.tmp-test/lib/hackathons/campaigns.js");
const { EVENTS } = await import("../../.tmp-test/components/landing/events/data.js");
const meta = await import("../../.tmp-test/lib/site/meta.js");

test("Join on a hackathon page comes back there after Sign up; Sign in and Sign up are never a place to return to", () => {
  assert.equal(auth.safeNext("/hackathons/east-africa-1-vs-1?join=1"), "/hackathons/east-africa-1-vs-1?join=1");
  assert.equal(auth.safeNext("/hackathons/vibe-inventing-ethiopia?ref=abc#leaderboard"), "/hackathons/vibe-inventing-ethiopia?ref=abc#leaderboard");
  assert.equal(auth.safeNext("/settings/plan"), "/settings/plan");
  for (const bad of ["/sign-in", "/sign-up", "/sign-up/check-email", "/sign-in?next=%2Fx", "/m/sign-up", "//evil.example", "/\\evil.example", "evil", "https://evil.example"]) {
    assert.equal(auth.safeNext(bad), "", bad);
  }
});

test("Pricing is open without signing in, in the gate and in the pre-paint script", () => {
  assert.equal(auth.isOpenPath("/pricing"), true);
  assert.match(auth.AUTH_PREPAINT, /sign-up\|sign-in\|landing\|pricing\|events\|hackathons\|m\)/);
  // The pre-paint script leaves /pricing alone even with nobody signed in.
  let replaced = null;
  const fn = new Function("location", "localStorage", "document", auth.AUTH_PREPAINT);
  fn({ pathname: "/pricing", search: "", replace: (u) => (replaced = u) }, { getItem: () => null }, { documentElement: { style: {} } });
  assert.equal(replaced, null);
});

test("the sitemap lists every public page: landing, pricing, each event and each real hackathon (no samples)", () => {
  const paths = publicPaths();
  for (const p of ["/landing", "/pricing", "/events", "/hackathons", "/hackathons/all"]) assert.ok(paths.includes(p), p);
  for (const e of EVENTS) assert.ok(paths.includes(`/events/${e.slug}`), e.slug);
  for (const h of HACKATHONS) assert.equal(paths.includes(`/hackathons/${h.slug}`), !h.sample, h.slug);
  for (const p of paths) assert.equal(auth.isOpenPath(p), true, p);
  assert.equal(new Set(paths).size, paths.length);
});

test("a shared link reads the plain title and a real 1200 × 630 photo", () => {
  assert.equal(meta.SITE_TITLE, "IDEEZA · Invent hardware by describing it");
  assert.equal(meta.OG_IMAGE.width, 1200);
  assert.equal(meta.OG_IMAGE.height, 630);
  assert.ok(!meta.SITE_URL.endsWith("/"));
  const m = meta.shareMetaOf("Pricing · IDEEZA", "x", "/pricing");
  assert.equal(m.openGraph.title, "Pricing · IDEEZA");
  assert.equal(m.openGraph.images[0].url, "/og/ideeza-og.jpg");
});
