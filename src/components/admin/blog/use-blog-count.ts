"use client";

// What counts blog posts away from the Blog page (User Analytics, User details, Top Active User): the
// records that page reads (useAdminBlog), kept as one object so blogPostsOf reads the list once. Null
// until the page has read this browser.

import * as React from "react";
import { useAuth } from "@/lib/account/auth";
import { slugOf } from "@/lib/blog/slug";
import { useBlog } from "@/lib/blog/store";
import { BLOG_ADMIN_KEY, blogAdminStoreOf, type AdminBlogStore, type BlogCountSources } from "@/lib/admin/blog";
import { PROJECTS_KEY, projectsStoreOf, type AdminProjectsStore } from "@/lib/admin/projects";
import { REPORTS_KEY, reportsStoreOf, type AdminReportsStore } from "@/lib/admin/reports";
import { slot, useRecord } from "../members/use-members";

const BLOG = slot<AdminBlogStore>(BLOG_ADMIN_KEY, blogAdminStoreOf);
const REPORTS = slot<AdminReportsStore>(REPORTS_KEY, reportsStoreOf);
const PROJECTS = slot<AdminProjectsStore>(PROJECTS_KEY, projectsStoreOf);

export function useBlogCountSources(): BlogCountSources | null {
  const { store } = useRecord(BLOG);
  const reports = useRecord(REPORTS).store;
  const projects = useRecord(PROJECTS).store;
  const { hydrated, data } = useBlog();
  const { account } = useAuth();
  const name = account ? `${account.firstName} ${account.lastName}`.trim() : "";
  return React.useMemo(
    () => (store && reports && projects && hydrated ? { store, reports, projects, creator: { data, name: name || "Creator", slugOf } } : null),
    [store, reports, projects, hydrated, data, name],
  );
}
