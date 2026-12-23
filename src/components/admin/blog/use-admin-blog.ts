"use client";

// What the Blog pages read and change, kept in this browser (Prototype only):
// - ideeza:admin:blog — the team's own blogs, decisions on the samples, the Featured blog, Medium posts
//   and deletions (lib/admin/blog.ts), through the panel's record slot (members/use-members.ts);
// - ideeza:blog — the blogs this browser's creator account sent to IDEEZA. A decision here is the review
//   round its writer reads (Approve copies the sent body to the live one, as the creator side's own
//   review does), Feature sets its `featured`, Post to Medium its `reuse.sharedOn`;
// - ideeza:admin:reports — read only: a blog Users › Reports took off the Newsfeed reads Removed;
// - ideeza:admin:projects — read only: so does a blog about a restricted or removed project.

import * as React from "react";
import { useAuth } from "@/lib/account/auth";
import { copyBody, readBlogNow, sweepUnusedFiles, updateBlog, useBlog } from "@/lib/blog/store";
import { slugOf } from "@/lib/blog/slug";
import { findArticle } from "@/lib/blog/article";
import type { BlogArticle, BlogData, ReviewReason } from "@/lib/blog/types";
import {
  BLOG_ADMIN_KEY,
  SAMPLE_DAY,
  adminDecide,
  blogAdminStoreOf,
  blogsOf,
  decided,
  deleting,
  featuredOf,
  featuring,
  postedToMedium,
  savingTeam,
  type AdminBlog,
  type AdminBlogStore,
  type TeamRecord,
} from "@/lib/admin/blog";
import { REPORTS_KEY, reportsStoreOf, type AdminReportsStore } from "@/lib/admin/reports";
import { PROJECTS_KEY, projectsStoreOf, type AdminProjectsStore } from "@/lib/admin/projects";
import { slot, useRecord, useToday } from "../members/use-members";

const BLOG = slot<AdminBlogStore>(BLOG_ADMIN_KEY, blogAdminStoreOf);
const REPORTS = slot<AdminReportsStore>(REPORTS_KEY, reportsStoreOf);
const PROJECTS = slot<AdminProjectsStore>(PROJECTS_KEY, projectsStoreOf);

/** Puts this browser's creator blogs back as they were (Undo of a decision on one of them). */
function restoreCreator(before: BlogArticle | null, bodies: { doc: unknown; live: unknown } | null) {
  if (!before) return;
  updateBlog((d) => ({ ...d, articles: d.articles.map((a) => (a.id === before.id ? before : a)) }));
  if (bodies) {
    try {
      if (bodies.live === null) window.localStorage.removeItem(`ideeza:blog:live:${before.id}`);
      else window.localStorage.setItem(`ideeza:blog:live:${before.id}`, JSON.stringify(bodies.live));
    } catch {
      /* the store says itself when full */
    }
  }
}

function readLive(id: string): unknown {
  try {
    const raw = window.localStorage.getItem(`ideeza:blog:live:${id}`);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

/** Every creator blog's `featured` follows the page's one Featured blog. */
function syncFeatured(id: string | null): void {
  updateBlog((d: BlogData) => {
    let changed = false;
    const articles = d.articles.map((a) => {
      const want = a.id === id && !!a.live && !a.takenDown;
      if (a.featured === want) return a;
      changed = true;
      return { ...a, featured: want };
    });
    return changed ? { ...d, articles } : null;
  });
}

export type Undo = () => void;

export function useAdminBlog() {
  const rec = useRecord(BLOG);
  const reports = useRecord(REPORTS);
  const projects = useRecord(PROJECTS);
  const creator = useBlog();
  const auth = useAuth();
  const today = useToday();
  const name = auth.account ? `${auth.account.firstName} ${auth.account.lastName}`.trim() : "";

  const rows = React.useMemo<AdminBlog[] | null>(() => {
    if (!rec.store || !creator.hydrated || !today) return null;
    return blogsOf({
      store: rec.store,
      creator: { data: creator.data, name: name || "Creator", slugOf },
      reports: reports.store ?? undefined,
      projects: projects.store ?? undefined,
      today: today > SAMPLE_DAY ? today : SAMPLE_DAY,
    });
  }, [rec.store, creator.hydrated, creator.data, reports.store, projects.store, today, name]);

  const { update, restore } = rec;

  /** Change the admin record; an Undo that puts it back. Null when the browser refused it. */
  const change = React.useCallback(
    (fn: (s: AdminBlogStore) => AdminBlogStore | null): Undo | null => {
      const before = rec.store;
      if (!before) return null;
      const next = fn(before);
      if (!next) return null;
      if (!update(() => next)) return null;
      return () => restore(before);
    },
    [rec.store, update, restore],
  );

  /** Approve or reject. A creator's blog gets its review round; a sample or team blog a decision here. */
  const decide = React.useCallback(
    (b: AdminBlog, kind: "approve" | "reject", reasons: ReviewReason[]): Undo | null => {
      const at = Date.now();
      if (b.origin !== "creator") return change((s) => decided(s, b, kind, reasons, at));
      const before = findArticle(readBlogNow(), b.id);
      if (!before?.submission) return null;
      const live = readLive(b.id);
      const res = updateBlog((d) => adminDecide(d, b.id, kind, reasons, at));
      if (!res.ok) return null;
      if (kind === "approve") {
        copyBody(b.id, "doc", "live");
        void sweepUnusedFiles(b.id);
      }
      return () => restoreCreator(before, kind === "approve" ? { doc: null, live } : null);
    },
    [change],
  );

  const feature = React.useCallback(
    (id: string | null): Undo | null => {
      const was = rec.store ? featuredOf(rec.store).id : null;
      const undo = change((s) => featuring(s, id, Date.now()));
      if (!undo) return null;
      syncFeatured(id);
      return () => {
        undo();
        syncFeatured(was);
      };
    },
    [change, rec.store],
  );

  const postToMedium = React.useCallback(
    (b: AdminBlog): Undo | null => {
      const at = Date.now();
      if (b.origin !== "creator") return change((s) => postedToMedium(s, b.id, at));
      const before = findArticle(readBlogNow(), b.id);
      if (!before) return null;
      const res = updateBlog((d) => ({
        ...d,
        articles: d.articles.map((a) => (a.id === b.id ? { ...a, reuse: { allowed: true, at: a.reuse.at, sharedOn: { where: "Medium", at } } } : a)),
      }));
      return res.ok ? () => restoreCreator(before, null) : null;
    },
    [change],
  );

  const remove = React.useCallback((id: string): Undo | null => change((s) => deleting(s, id)), [change]);
  /** A deletion's Undo after the page changed (the list says it on arrival). */
  const undelete = React.useCallback((id: string) => void update((s) => ({ ...s, deleted: s.deleted.filter((x) => x !== id) })), [update]);
  const save = React.useCallback((r: TeamRecord): Undo | null => change((s) => savingTeam(s, r)), [change]);

  return { store: rec.store, rows, today, decide, feature, postToMedium, remove, undelete, save };
}

export type AdminBlogApi = ReturnType<typeof useAdminBlog>;

/** The clock the menus' 24-hour hold reads (to the minute). */
export { useNow } from "../members/use-members";
