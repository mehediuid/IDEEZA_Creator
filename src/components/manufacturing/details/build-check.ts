"use client";

// UX study U9 (owner approved): a draft made from a build whose check hasn't run says so on
// Manufacturing Details, so the manufacturer gets a checked design. "Hasn't run" is the build
// check's own "Not checked" (product-facts.tsx checkWordsOf): a Draft tier whose every issue is a
// check that couldn't run. The project's products are read the way project-now.ts reads them (the
// products in the project now, each with its build); only products the draft was made from count.
// Sample work and a bought copy's draft have no project of yours to open, so they say nothing.

import * as React from "react";
import { confidenceFor } from "@/lib/create/confidence";
import { productsOf, useCreateHistory } from "@/lib/create/history";
import { buildsOf, productsOfProject } from "@/lib/manual/project-read";
import { useManualProjects } from "@/lib/manual/projects";
import type { Draft } from "@/lib/manufacturing/types";

export type UncheckedProduct = { productId: string; name: string; href: string };

/** The build check can't be run by the maker yet (lead, 2026-11-30): the U9 line stays off. */
const RUNNABLE = false;

export function useUncheckedProducts(draft: Draft | null): UncheckedProduct[] {
  const { hydrated: projectsReady, projects } = useManualProjects();
  const { hydrated: historyReady, builds } = useCreateHistory();
  return React.useMemo(() => {
    if (!draft || !projectsReady || !historyReady || !draft.projectId || draft.copy || draft.sample) return [];
    const project = projects.find((p) => p.id === draft.projectId);
    if (!project) return [];
    const madeFrom = new Set((draft.madeFrom ?? []).map((m) => m.buildId));
    const out: UncheckedProduct[] = [];
    for (const row of productsOfProject(project, buildsOf(project, builds))) {
      if (row.dropped !== null || !row.built) continue;
      if (draft.productId && row.id !== draft.productId) continue;
      const job = row.built.ref.job;
      if (!job) continue;
      if (madeFrom.size && !madeFrom.has(job.id)) continue;
      const c = confidenceFor(job, productsOf(job)).byProduct.find((x) => x.productId === row.built!.product.id);
      const notRun = !!c && c.tier === "draft" && c.issues.length > 0 && c.issues.every((i) => i.notRun);
      // Withheld until the maker can run the check: today every build is "Not checked" because the
      // design-rule checks can't run yet (confidence.ts), so the line would show on every draft and
      // ask for something nobody can do. Turn RUNNABLE on when the check can be run from the product.
      if (notRun && RUNNABLE) out.push({ productId: row.id, name: row.name, href: `/projects/${encodeURIComponent(project.id)}/products/${encodeURIComponent(row.id)}` });
    }
    return out;
  }, [draft, projectsReady, historyReady, projects, builds]);
}
