"use client";

// The Contributors tab as everyone but the owner reads it (Build and Earn P0;
// D11): who is on the project, by name and role, from `teamOf` — the people
// with access now. A buyer preview, a demo buyer on Explore marketplace and a
// contributor preview read it; the owner gives access in the same tab
// (contributors/contributors-panel.tsx), and the ownership % is Earn › Splits'.
//
// The tab shows for a contributor preview always, for a buyer only with ≥ 1
// contributor (`projectTabsFor`); with nobody on the team it says nothing.

import { initialsOf, teamOf } from "@/lib/manual/contributors";
import type { SlotProps } from "./slots";

export function TeamTab({ project, now }: SlotProps) {
  const team = teamOf(project.contributors ?? [], now);
  if (!team.length) return null;
  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-2xl font-semibold leading-2xl text-text-primary">Contributors</h2>
      <ul className="flex flex-col gap-4">
        {team.map((t) => (
          <li key={t.id} className="flex items-center gap-3">
            <span
              aria-hidden
              className="inline-flex size-[24px] shrink-0 items-center justify-center rounded-full bg-bg-subtle text-sm font-semibold text-text-secondary"
            >
              {initialsOf(t.name)}
            </span>
            <span className="min-w-0 text-md text-text-primary">
              {t.name} <span className="text-text-secondary">· {t.role}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
