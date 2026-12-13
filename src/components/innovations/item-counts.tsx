"use client";

// Views and appreciations on a project's and a product's page and cards (gap
// 15, owner 2026-12-13): one quiet 12 px line, "1.2k views · 84
// appreciations", with the eye and the heart Explore marketplace's cards use,
// and the short numbers every count uses (feed.ts formatCount). One count per
// item (lib/innovations/item-counts.ts): the post, the cards and the pages
// read the same reactions under the item's thread id.
//
// - A page someone other than the maker opens (Explore marketplace's buyer
//   view, a sample's page) counts a view, once a day (`countView`); the
//   maker's own page never does.
// - Appreciate on Explore marketplace's pages is the post's own control in
//   its quiet tone (the buy box keeps the page's one brand fill): the heart,
//   "Appreciate" / "Appreciated", pressed state on the brand tint. The maker
//   never sees it.
// - Until this browser's reactions are read the line keeps its height and
//   shows nothing, so nothing moves.

import * as React from "react";
import { FavouriteIcon, ViewIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { formatCount } from "@/lib/feed";
import { countWords, ownProjectBaseOf, productBaseOf, type ItemBase } from "@/lib/innovations/item-counts";
import { countsOf, useReactions } from "@/lib/innovations/reactions";
import { productThreadId, projectThreadId, threadOpenFor } from "@/lib/innovations/threads";
import type { ProjectView } from "@/lib/manual/project-read";
import type { ManualProject } from "@/lib/manual/projects";
import { cn } from "@/lib/utils";
import { AppreciateButton } from "./post-rail";
import { usePostToast } from "./toast";

/** An item's id (its thread) and its base counts. */
export type CountedItem = { id: string; base: ItemBase };

/** This browser's own project. */
export function ownProjectItem(projectId: string): CountedItem {
  return { id: projectThreadId(projectId), base: ownProjectBaseOf(projectId) };
}

/** One product of this browser's own project. */
export function ownProductItem(projectId: string, productId: string): CountedItem {
  const id = productThreadId(projectThreadId(projectId), productId);
  return { id, base: productBaseOf(ownProjectBaseOf(projectId), id) };
}

/** A sample's project, from its post (`sample:<feed>`) and the post's own base. */
export function sampleProjectItem(post: { id: string; base: ItemBase }): CountedItem {
  return { id: post.id, base: post.base };
}

/** One product of a sample. */
export function sampleProductItem(post: { id: string; base: ItemBase }, productId: string): CountedItem {
  const id = productThreadId(post.id, productId);
  return { id, base: productBaseOf(post.base, id) };
}

export function ItemCountsLine({
  item,
  countView = false,
  className,
}: {
  item: CountedItem;
  /** Count this visit as a view (once a day): a page opened by someone other than the maker. */
  countView?: boolean;
  className?: string;
}) {
  const { hydrated, reactions, markViewed } = useReactions();
  React.useEffect(() => {
    if (hydrated && countView) markViewed(item.id);
  }, [hydrated, countView, item.id, markViewed]);
  const counts = countsOf(reactions, item.id, item.base);
  const none = counts.views === 0 && counts.appreciations === 0;
  return (
    <p
      data-item-counts={item.id}
      aria-hidden={!hydrated || undefined}
      className={cn(
        "m-0 flex min-h-[20px] flex-wrap items-center gap-x-6 gap-y-1 text-sm leading-sm text-text-secondary",
        !hydrated && "invisible",
        className,
      )}
    >
      <span className="inline-flex items-center gap-2">
        <Icon icon={ViewIcon} size={14} className="shrink-0" />
        <span className="tabular-nums">{none ? "No views yet" : countWords(counts.views, "view", "views", formatCount)}</span>
      </span>
      {!none && (
        <span className="inline-flex items-center gap-2">
          <Icon icon={FavouriteIcon} size={14} strokeWidth={counts.appreciated ? 2.2 : 1.5} className="shrink-0" />
          <span className="tabular-nums">{countWords(counts.appreciations, "appreciation", "appreciations", formatCount)}</span>
        </span>
      )}
    </p>
  );
}

/** Appreciate on a page a visitor reads: the post's control, quiet. The same appreciation the post counts. */
export function AppreciateToggle({ item, className }: { item: CountedItem; className?: string }) {
  const toast = usePostToast();
  const { hydrated, reactions, toggle } = useReactions();
  if (!hydrated) return null;
  const counts = countsOf(reactions, item.id, item.base);
  return (
    <AppreciateButton
      counts={{ ...counts, comments: null }}
      onToggle={() => {
        if (!toggle("appreciated", item.id)) toast("Couldn't save that in this browser. Try again.");
      }}
      size="sm"
      tone="quiet"
      showCount={false}
      className={className}
    />
  );
}

/** The project header's counts: on the maker's page (never counting their visit) and on Explore
 *  marketplace's buyer view (a visit, once a day). Nothing while only the maker can see it. */
export function ProjectCountsLine({ project, view, countView }: { project: ManualProject; view: ProjectView; countView: boolean }) {
  if (!threadOpenFor(view.summary.status, typeof project.showcasedAt === "number")) return null;
  return <ItemCountsLine item={ownProjectItem(project.id)} countView={countView} />;
}

/** A product header's counts, the same rule as its project's. */
export function ProductCountsLine({
  project,
  view,
  productId,
  countView,
}: {
  project: ManualProject;
  view: ProjectView;
  productId: string;
  countView: boolean;
}) {
  if (!threadOpenFor(view.summary.status, typeof project.showcasedAt === "number")) return null;
  return <ItemCountsLine item={ownProductItem(project.id, productId)} countView={countView} />;
}
