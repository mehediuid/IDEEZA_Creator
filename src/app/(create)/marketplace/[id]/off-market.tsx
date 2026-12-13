"use client";

// A paused listing is off Explore marketplace (P2-LISTING-13): the owner's
// Paused card tells them buyers can't see or buy it, so its address says the
// same — "This project is off the marketplace for now" — instead of showing
// the project. A demo buyer who already holds part of it still gets the page:
// what they bought, and its files, stay theirs.
//
// Copies sell on their own (selling rules), so while the Main NFT listing is
// paused but a Physical NFT or Virtual NFT copy is still on sale, the page
// stays: the Main NFT tab says "Paused by the creator — it can't be bought
// right now." and the copies can be bought (gap 8/10, owner 2026-12-13).
//
// Wraps /marketplace/[id] and its product pages; anything but a paused
// listing renders the page as it is.

import * as React from "react";
import Link from "next/link";
import { PauseIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { StateCard, buttonVariants } from "@/components/ideeza";
import { PAGE_CONTAINER } from "@/components/projects/details/frame";
import { ProjectSkeleton } from "@/components/projects/details/page-states";
import { useMinuteClock } from "@/components/projects/details/use-project-page-data";
import { resolveProject } from "@/lib/manual/project-route";
import { useManualProjects } from "@/lib/manual/projects";
import { listingViewOf } from "@/lib/market/listing";
import { liveTracksOf } from "@/lib/market/editions";
import { useEditions } from "@/lib/market/editions-store";
import { useMarket } from "@/lib/market/market-store";
import type { ListingMetadata } from "@/lib/market/types";
import { useActiveBuyer } from "@/lib/wallet/use-demo-wallet";
import { cn } from "@/lib/utils";

// Only the listing's kind is read here, not the paused diff.
const NO_METADATA: ListingMetadata = { name: "", description: "", products: [], cover: null, at: 0 };

export function OffMarketGate({ id, children }: { id: string; children: React.ReactNode }) {
  const { hydrated, projects } = useManualProjects();
  const { hydrated: marketHydrated, data } = useMarket();
  const { buyer } = useActiveBuyer();
  const now = useMinuteClock();
  const project = hydrated ? resolveProject(projects, id) : null;
  const { hydrated: editionsHydrated, record: tracks } = useEditions(project?.id);
  if (!hydrated || !marketHydrated || (project && !editionsHydrated)) return <ProjectSkeleton />;
  if (!project) return <>{children}</>;
  const listing = listingViewOf(project.id, { ...data, now, current: NO_METADATA });
  const holds = data.sales.some((s) => s.projectId === project.id && s.buyerId === buyer.id);
  const copiesOnSale = liveTracksOf(tracks, data.sales, false).length > 0;
  if (listing.kind !== "paused" || holds || copiesOnSale) return <>{children}</>;
  return <OffMarket id={id} />;
}

/** Its title is the page's h1, which route focus lands on (COR-7). */
function OffMarket({ id }: { id: string }) {
  const titleRef = React.useRef<HTMLHeadingElement | null>(null);
  React.useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, [id]);
  return (
    <div className={PAGE_CONTAINER}>
      <div className="flex justify-center px-8 py-40">
        <StateCard
          tone="empty"
          titleAs="h1"
          titleRef={titleRef}
          icon={<Icon icon={PauseIcon} size={32} />}
          title="This project is off the marketplace for now"
          body="Its creator paused the listing to make changes. It can't be bought until they relist it, and then it's back here."
          action={
            <Link
              href="/marketplace"
              className={cn(
                buttonVariants({ hierarchy: "primary", size: "lg" }),
                "hover:text-[color:var(--color-button-primary-text)]",
              )}
            >
              Back to Explore marketplace
            </Link>
          }
        />
      </div>
    </div>
  );
}
