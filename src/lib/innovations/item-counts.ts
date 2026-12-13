// Views and appreciations for a project and a product (gap 15, owner
// 2026-12-13): one count per item, shared by its Innovations post, its
// Explore marketplace page, its own page and its cards. The item's id is its
// thread (threads.ts): `mine:<id>` / `sample:<feed>` for a project,
// `product:<project thread>:<product id>` for a product; reactions.ts keeps
// this browser's own appreciation and its views under that id.
//
// - A sample's base is its post's (sample-posts.ts). A demo project gets a
//   seeded base, worked out from its id, so a new account never reads zero
//   on the four projects it starts with; any other project of yours starts
//   at zero and counts the visits it gets.
// - A product's base is a steady share of its project's (from its id), so a
//   product never has more than its project.
// - A view is counted once a day per item by this browser, never for the
//   item's own maker (the page decides; reactions.ts keeps the days).
//
// Pure. Relative imports only.

export type ItemBase = { appreciations: number; views: number };

export const NO_BASE: ItemBase = { appreciations: 0, views: 0 };

const DEMO_PREFIX = "proj_demo_";

/** A small steady hash (FNV-1a), so one id always gives the same numbers. */
export function hashOf(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** This browser's own project: seeded for a demo project, else zero. */
export function ownProjectBaseOf(projectId: string): ItemBase {
  if (!projectId.startsWith(DEMO_PREFIX)) return NO_BASE;
  const h = hashOf(projectId);
  const views = 640 + (h % 2200);
  // 4 to 9 people in a hundred appreciate what they look at.
  const appreciations = Math.max(1, Math.round((views * (4 + ((h >>> 12) % 6))) / 100));
  return { views, appreciations };
}

/** A product's base, a steady 25–60 % of its project's. */
export function productBaseOf(projectBase: ItemBase, productThread: string): ItemBase {
  if (projectBase.views === 0 && projectBase.appreciations === 0) return NO_BASE;
  const h = hashOf(productThread);
  const share = 25 + (h % 36);
  return {
    views: Math.round((projectBase.views * share) / 100),
    appreciations: Math.round((projectBase.appreciations * (share - 5 + ((h >>> 8) % 11))) / 100),
  };
}

/** The local day a view falls on: "2026-12-13". */
export function dayKeyOf(at: number): string {
  const d = new Date(at);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "1 view" / "1.2k views". `format` is the app's short number (feed.ts formatCount). */
export function countWords(n: number, one: string, many: string, format: (n: number) => string): string {
  return `${format(n)} ${n === 1 ? one : many}`;
}
