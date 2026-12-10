"use client";

// A bought Physical NFT copy's Print (owner, 2026-12-10): the same 3D print page, over the Purchased page —
// connect the printer, see the plate and every layer, Print uses one unit of the copy.

import * as React from "react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { IconButton } from "@/components/ideeza";
import type { BuildJob, BuildProduct } from "@/lib/create/history";
import { SlicerWorkspace, useSlicer } from "./print-page";
import type { PrintPlace } from "./print-place";

export function PrintOverlay({
  job,
  bp,
  place,
  watchFirst = false,
  onClose,
}: {
  job: BuildJob;
  bp: BuildProduct;
  place: PrintPlace;
  /** Opened from "Printing · n %": the Printing window first. */
  watchFirst?: boolean;
  onClose: () => void;
}) {
  const slicer = useSlicer(job, bp, place, watchFirst);
  const headId = React.useId();
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        // Another dialog over this one (the Printing window, Connect, a question) takes Escape itself.
        document.querySelectorAll("[aria-modal=true]").length <= 1
      )
        onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={headId}
      className="fixed inset-0 z-modal bg-bg-page"
    >
      <SlicerWorkspace
        name={place.title}
        slicer={slicer}
        headId={headId}
        back={
          <IconButton
            hierarchy="ghost"
            size="sm"
            aria-label="Back to your copy"
            onClick={onClose}
            icon={<Icon icon={ArrowLeft01Icon} />}
          />
        }
      />
    </div>
  );
}
