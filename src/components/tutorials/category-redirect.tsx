"use client";

// /tutorials/[category]: a category has no page of its own (the Figma draws none), so its first tutorial
// page opens. The pages are the ones creators read in this browser (Super Admin › Tutorial can add, move
// and delete them), so the first page is found here once the browser was read; an unknown category, or one
// with no page left, is the tutorial "not found" card.

import * as React from "react";
import { useRouter } from "next/navigation";
import { categoryBySlug, firstPageOf, pageHref } from "@/lib/tutorials/catalog";
import { useTutorialCategories } from "@/lib/tutorials/use-tutorials";
import { TopicPage } from "./topic-page";

export function CategoryRedirect({ slug }: { slug: string }) {
  const router = useRouter();
  const { categories, hydrated } = useTutorialCategories();
  const category = categoryBySlug(categories, slug);
  const first = category ? firstPageOf(category) : null;
  const to = category && first ? pageHref(category.slug, first.slug) : null;
  React.useEffect(() => {
    if (hydrated && to) router.replace(to);
  }, [hydrated, to, router]);
  if (!hydrated || to) return null;
  // No page to open: the page view's own "Tutorial not found".
  return <TopicPage categorySlug={slug} pageSlug="" />;
}
