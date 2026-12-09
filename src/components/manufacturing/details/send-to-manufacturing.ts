"use client";

// "Send to manufacturing" (A12, A13, D2, D3): the project's ⋯ menu, the product's ⋯ menu and a bought
// Physical copy's row all start here. The draft is made from what the build holds (from-project.ts),
// kept in the manufacturing record (rules.createDraft: a project or copy with a draft still waiting
// opens that one) and its Manufacturing Details open. A refusal comes back as its words, for the
// caller to show where the button is. A project in a presell campaign (gap item 17) is locked, so
// it waits for the campaign to end (read fresh at each ask); a bought copy is the buyer's own.

import { useRouter } from "next/navigation";
import { draftFromCopy, draftFromProject, type DraftResult, type ProjectProductLike } from "@/lib/manufacturing/from-project";
import { draftHref } from "@/lib/manufacturing/routes";
import { createDraft } from "@/lib/manufacturing/rules";
import { changeManufacturing } from "@/lib/manufacturing/store";
import type { CopySource } from "@/lib/manufacturing/types";
import { presellLockOf, presellWaitLine, readPresellNow } from "@/lib/market/presell";

type ProjectLike = { id: string; name: string; image: string | null };
/** One product of a project with several: its draft is kept apart from the project's (U42). */
type Only = { productId: string; productName: string } | null;

/** Why nothing can be sent from these products, or null (the menu item shows it, greyed). */
export function sendBlockOf(project: ProjectLike, products: readonly ProjectProductLike[], copy: CopySource | null = null, only: Only = null): string | null {
  const locked = copy ? null : presellBlockOf(project.id);
  if (locked) return locked;
  const r = copy ? draftFromCopy(copy, project, products, 0) : draftFromProject(project, products, 0, only ?? undefined);
  return r.ok ? null : r.reason;
}

/** A project in a presell campaign waits for it to end. */
function presellBlockOf(projectId: string): string | null {
  const lock = presellLockOf(readPresellNow(), projectId, Date.now());
  return lock ? presellWaitLine(lock) : null;
}

/** Makes (or reopens) the draft and opens its Manufacturing Details; returns the reason it couldn't. */
export function useSendToManufacturing(): (project: ProjectLike, products: readonly ProjectProductLike[], copy?: CopySource | null, only?: Only) => string | null {
  const router = useRouter();
  return (project, products, copy = null, only = null) => {
    const now = Date.now();
    const locked = copy ? null : presellBlockOf(project.id);
    if (locked) return locked;
    const made: DraftResult = copy ? draftFromCopy(copy, project, products, now) : draftFromProject(project, products, now, only ?? undefined);
    if (!made.ok) return made.reason;
    const r = changeManufacturing((d) => createDraft(d, made.draft, now), now);
    if (!r.ok) return r.reason;
    // A new draft says so on Manufacturing Details (U9: "Draft made from …"); one already waiting just opens.
    const id = r.id ?? made.draft.id;
    router.push(id === made.draft.id ? `${draftHref(id)}?made=1` : draftHref(id));
    return null;
  };
}
