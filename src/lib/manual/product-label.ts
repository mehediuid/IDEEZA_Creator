// The product page's label beside its name (dev team's gap list, item 29): the same chip the project
// header wears, in three words. "Draft" while the project is a draft, or while the product came in after
// the project was published (it isn't in what went out yet); else "Public" when people can find the
// project — shared on Innovations, or its Main NFT or any of its copies on Explore marketplace — and
// "Private" when they can't. Pure (node:test).

import type { ProjectStatus } from "./project-summary";

export type ProductLabel = "Draft" | "Public" | "Private";

export type ProductLabelFacts = {
  /** The project's status (`view.summary.status`). */
  status: ProjectStatus;
  /** Shared on Innovations now (`view.summary.showcase !== null`). */
  showcased: boolean;
  /** The Main NFT's listing is live (`view.listing.kind === "live"`). */
  mainListed: boolean;
  /** Copies (Physical NFT or Virtual NFT) of the project or one of its products listed now. */
  copiesListed: boolean;
  /** When the project was published (its mint), or null before. */
  publishedAt: number | null;
  /** When this product came into the project (`productAddedAt`). */
  addedAt: number;
};

export function productLabelOf(f: ProductLabelFacts): ProductLabel {
  if (f.status === "draft") return "Draft";
  if (f.publishedAt !== null && f.addedAt > f.publishedAt) return "Draft";
  return f.showcased || f.mainListed || f.copiesListed ? "Public" : "Private";
}

/** What the label means, said to a screen reader and in its tooltip. */
export const PRODUCT_LABEL_HINT: Record<ProductLabel, string> = {
  Draft: "Not published yet. Only you can see it.",
  Public: "People can find it on Innovations or Explore marketplace.",
  Private: "Published, but only you can see it.",
};
