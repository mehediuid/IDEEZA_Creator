// /tutorials/[category] — a category has no page of its own (the Figma draws none): its first
// tutorial page opens instead (in the browser, since Super Admin › Tutorial's changes live there), and an
// unknown category shows the tutorial "not found" card.

import type { Metadata } from "next";
import { CategoryRedirect } from "@/components/tutorials/category-redirect";

type Props = { params: Promise<{ category: string }> };

export const metadata: Metadata = { title: "Tutorials · IDEEZA" };

export default async function TutorialCategoryRoute({ params }: Props) {
  const { category } = await params;
  return <CategoryRedirect slug={category} />;
}
