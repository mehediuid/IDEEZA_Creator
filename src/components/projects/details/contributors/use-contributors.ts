"use client";

// The Contributors tab's two jobs that run on their own (G19, Prototype only):
// - useSampleContributors: plants the sample people once per account on the
//   demo project (lib/freelance/contributor-samples.ts), through the projects
//   store, once it has read. The key rides with the account's work, so a new
//   account gets its own; a project with people already is never touched.
// - useSampleAccepts: a sample freelancer accepts an invite a few seconds after
//   it is sent (contributor-access.ts acceptDue), while the tab is open; one
//   that came due while it was closed is accepted when it opens.

import * as React from "react";
import { acceptDue, nextAcceptAt } from "@/lib/manual/contributor-access";
import type { Contributor } from "@/lib/manual/p2-types";
import { useManualProjects } from "@/lib/manual/projects";
import { SAMPLE_CONTRIBUTORS_KEY, SAMPLE_CONTRIBUTORS_PROJECT, plantsOn, sampleContributorsOf } from "@/lib/freelance/contributor-samples";

export function useSampleContributors(): void {
  const { hydrated, projects, updateProject } = useManualProjects();
  React.useEffect(() => {
    if (!hydrated) return;
    let storage: Storage;
    try {
      storage = window.localStorage;
      if (storage.getItem(SAMPLE_CONTRIBUTORS_KEY) !== null) return;
    } catch {
      return;
    }
    const now = Date.now();
    const target = projects.find((p) => p.id === SAMPLE_CONTRIBUTORS_PROJECT);
    if (target && plantsOn(target)) updateProject(target.id, { contributors: sampleContributorsOf(now) });
    try {
      storage.setItem(SAMPLE_CONTRIBUTORS_KEY, JSON.stringify({ v: 1, at: now, project: target ? target.id : null }));
    } catch {
      // Storage refused: the next visit tries again, and plantsOn keeps it from planting twice.
    }
  }, [hydrated, projects, updateProject]);
}

export function useSampleAccepts(projectId: string, list: readonly Contributor[], enabled: boolean): void {
  const { updateProject } = useManualProjects();
  const latest = React.useRef(list);
  React.useEffect(() => {
    latest.current = list;
  });
  const due = enabled ? nextAcceptAt(list) : null;
  React.useEffect(() => {
    if (due === null) return;
    const t = window.setTimeout(() => {
      const next = acceptDue(latest.current, Date.now());
      if (next) updateProject(projectId, { contributors: next });
    }, Math.max(0, due - Date.now()));
    return () => window.clearTimeout(t);
  }, [due, projectId, updateProject]);
}
