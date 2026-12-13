// This browser's reactions on Innovations: the posts it appreciated, saved and
// viewed, and the makers it follows or stopped following. One key,
// `ideeza:innovations:reactions`, read by the feed cards and the post page, so
// the two always show the same heart and the same count (plan P1). The API
// routes beside the feed are stubs that store nothing; this is what persists.
// The same lists count a project's or a product's page and cards (gap 15,
// item-counts.ts): a view is counted once a day per item (`days`), so coming
// back tomorrow is a new view; `viewed` stays the list of items ever seen.
//
// Relative imports only.

import * as React from "react";
import { parseStored, useStoredKey, writeStoredKey } from "../key-store";
import { dayKeyOf } from "./item-counts";

export const REACTIONS_KEY = "ideeza:innovations:reactions";

export type Reactions = {
  v: 1;
  appreciated: string[];
  saved: string[];
  viewed: string[];
  /** Per maker id: true = follows, false = stopped. Absent = the sample dataset's own answer. */
  follow: Record<string, boolean>;
  /** Per item: the days this browser viewed it (`n`) and the last of them ("2026-12-13"). */
  days: Record<string, { n: number; last: string }>;
};

export const NO_REACTIONS: Reactions = { v: 1, appreciated: [], saved: [], viewed: [], follow: {}, days: {} };

const ids = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : []);

export function reactionsIn(value: unknown): Reactions {
  if (typeof value !== "object" || value === null) return NO_REACTIONS;
  const r = value as Record<string, unknown>;
  const follow: Record<string, boolean> = {};
  if (typeof r.follow === "object" && r.follow !== null) {
    for (const [k, v] of Object.entries(r.follow as Record<string, unknown>)) if (typeof v === "boolean") follow[k] = v;
  }
  const days: Reactions["days"] = {};
  if (typeof r.days === "object" && r.days !== null) {
    for (const [k, v] of Object.entries(r.days as Record<string, unknown>)) {
      const d = v as { n?: unknown; last?: unknown } | null;
      if (d && typeof d.n === "number" && d.n > 0 && typeof d.last === "string") days[k] = { n: Math.floor(d.n), last: d.last };
    }
  }
  return { v: 1, appreciated: ids(r.appreciated), saved: ids(r.saved), viewed: ids(r.viewed), follow, days };
}

export type ReactionList = "appreciated" | "saved" | "viewed";

export function withToggled(r: Reactions, list: ReactionList, id: string): Reactions {
  const cur = r[list];
  return { ...r, [list]: cur.includes(id) ? cur.filter((x) => x !== id) : cur.concat([id]) };
}

/** A view of `id` on `day` ("2026-12-13"): once a day each. Without a day, once ever (the old rule). */
export function withViewed(r: Reactions, id: string, day?: string): Reactions {
  const seen = r.viewed.includes(id);
  const days = r.days ?? {};
  const cur = days[id];
  if (day === undefined || (cur && cur.last === day)) return seen ? r : { ...r, viewed: r.viewed.concat([id]) };
  // An item seen before days were kept counts that first view too.
  const n = cur ? cur.n + 1 : seen ? 2 : 1;
  return { ...r, viewed: seen ? r.viewed : r.viewed.concat([id]), days: { ...days, [id]: { n, last: day } } };
}

/** How many views this browser added to an item: one a day it opened it. */
export function viewsBy(r: Reactions, id: string): number {
  return Math.max(r.viewed.includes(id) ? 1 : 0, r.days?.[id]?.n ?? 0);
}

export function withFollow(r: Reactions, makerId: string, on: boolean): Reactions {
  return { ...r, follow: { ...r.follow, [makerId]: on } };
}

/** Whether this browser follows a maker: its own choice, else the dataset's. */
export function follows(r: Reactions, makerId: string, datasetSays: boolean): boolean {
  return r.follow[makerId] ?? datasetSays;
}

/** A post's counts with this browser's own appreciation and view folded in. */
export function countsOf(r: Reactions, postId: string, base: { appreciations: number; views: number }) {
  const appreciated = r.appreciated.includes(postId);
  return {
    appreciated,
    saved: r.saved.includes(postId),
    appreciations: base.appreciations + (appreciated ? 1 : 0),
    views: base.views + viewsBy(r, postId),
  };
}

export function useReactions(): {
  hydrated: boolean;
  reactions: Reactions;
  toggle: (list: Exclude<ReactionList, "viewed">, postId: string) => boolean;
  markViewed: (postId: string) => void;
  setFollow: (makerId: string, on: boolean) => boolean;
} {
  const { hydrated, raw } = useStoredKey(REACTIONS_KEY);
  const reactions = React.useMemo(() => {
    const { value } = parseStored(raw);
    return value === undefined ? NO_REACTIONS : reactionsIn(value);
  }, [raw]);
  // Writes read the key afresh through the same store, so two quick presses never lose one.
  // Nothing is written before the key is read, or a first press would wipe what is stored.
  const ref = React.useRef(reactions);
  const readRef = React.useRef(hydrated);
  React.useEffect(() => {
    ref.current = reactions;
    readRef.current = hydrated;
  }, [reactions, hydrated]);
  const save = React.useCallback((next: Reactions) => {
    if (!readRef.current) return false;
    ref.current = next;
    return writeStoredKey(REACTIONS_KEY, next).ok;
  }, []);
  const toggle = React.useCallback(
    (list: Exclude<ReactionList, "viewed">, postId: string) => save(withToggled(ref.current, list, postId)),
    [save],
  );
  const markViewed = React.useCallback(
    (postId: string) => {
      const next = withViewed(ref.current, postId, dayKeyOf(Date.now()));
      if (next !== ref.current) save(next);
    },
    [save],
  );
  const setFollow = React.useCallback((makerId: string, on: boolean) => save(withFollow(ref.current, makerId, on)), [save]);
  return { hydrated, reactions, toggle, markViewed, setFollow };
}
