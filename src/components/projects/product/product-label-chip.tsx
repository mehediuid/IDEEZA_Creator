"use client";

// The product's label beside its name on the owner's product page (gap item 29): the project
// header's chip (status-chip.tsx: the same Badge, size and tones — Draft neutral, a published word
// success), saying Draft, Public or Private (lib/manual/product-label.ts). The owner's page only;
// the marketplace page and every preview leave it out.

import * as React from "react";
import { CircleIcon, Globe02Icon, LockIcon } from "@hugeicons/core-free-icons";
import { Icon, type IconValue } from "@/components/dashboard/icon";
import { Badge } from "@/components/ideeza";
import { productLabelOf, PRODUCT_LABEL_HINT, type ProductLabel } from "@/lib/manual/product-label";
import { productAddedAt } from "@/lib/manual/journey-dates";
import type { ProjectProduct, ProjectView } from "@/lib/manual/project-read";
import type { ManualProject } from "@/lib/manual/projects";

const ICON: Record<ProductLabel, IconValue> = { Draft: CircleIcon, Public: Globe02Icon, Private: LockIcon };

export function ProductLabelChip({ project, view, product }: { project: ManualProject; view: ProjectView; product: ProjectProduct }) {
  const label = productLabelOf({
    status: view.summary.status,
    showcased: view.summary.showcase !== null,
    mainListed: view.listing.kind === "live",
    copiesListed: view.editions.some((t) => t.listing !== null),
    publishedAt: project.mint?.at ?? view.summary.mintedAt ?? null,
    addedAt: productAddedAt(project, view.refs, product),
  });
  return (
    <span title={PRODUCT_LABEL_HINT[label]} data-product-label={label} className="inline-flex shrink-0">
      <Badge
        tone={label === "Draft" ? "neutral" : "success"}
        icon={<Icon icon={ICON[label]} size={12} />}
        className="h-[22px] items-center gap-2 px-4 py-0 text-sm font-semibold leading-sm"
      >
        {label}
        <span className="sr-only">. {PRODUCT_LABEL_HINT[label]}</span>
      </Badge>
    </span>
  );
}
