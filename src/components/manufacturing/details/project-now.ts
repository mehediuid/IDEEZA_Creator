"use client";

// UX study U34: is a waiting draft still the project's build? The project is read the way its ⋯
// menu reads it for "Send to manufacturing" (the products in the project now, each with the build
// behind it), the draft from-project.ts would make from it now is built, and the two are compared
// by what they'd send a manufacturer (sourceKeyOf: parts, sizes, parts lists, files — never the
// specifications the maker chose). Only your own project's draft is checked: sample work has no
// project and a bought copy's draft follows the copy, not a project of yours.

import * as React from "react";
import { useCreateHistory } from "@/lib/create/history";
import { draftFromProject, sourceKeyOf, type ProjectProductLike } from "@/lib/manufacturing/from-project";
import type { Draft } from "@/lib/manufacturing/types";
import { buildsOf, productsOfProject } from "@/lib/manual/project-read";
import { useManualProjects } from "@/lib/manual/projects";

export type ProjectNow =
  /** Nothing to compare: sample work, a copy, the project gone, or still loading. */
  | { state: "none" }
  | { state: "same" }
  /** The project's build has changed since: `fresh` is the draft it would make now. */
  | { state: "changed"; fresh: Draft };

export function useProjectNow(draft: Draft | null): ProjectNow {
  const { hydrated: projectsReady, projects } = useManualProjects();
  const { hydrated: historyReady, builds } = useCreateHistory();
  return React.useMemo<ProjectNow>(() => {
    if (!draft || !projectsReady || !historyReady || !draft.projectId || draft.copy || draft.sample) return { state: "none" };
    const project = projects.find((p) => p.id === draft.projectId);
    if (!project) return { state: "none" };
    const rows = productsOfProject(project, buildsOf(project, builds)).filter((p) => p.dropped === null);
    const scoped = draft.productId ? rows.filter((p) => p.id === draft.productId) : rows;
    const only = draft.productId && scoped[0] ? { productId: scoped[0].id, productName: scoped[0].name } : undefined;
    const products: ProjectProductLike[] = scoped.map((p) => ({ id: p.id, name: p.name, job: p.built?.ref.job ?? null, bp: p.built?.product ?? null }));
    const made = draftFromProject({ id: project.id, name: project.name, image: null }, products, 0, only); // the time isn't kept: Update stamps its own
    if (!made.ok) return { state: "none" };
    return sourceKeyOf(made.draft) === sourceKeyOf(draft) ? { state: "same" } : { state: "changed", fresh: made.draft };
  }, [projectsReady, historyReady, projects, builds, draft]);
}
