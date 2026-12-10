"use client";

// A bought Physical NFT copy's Print (owner, 2026-12-10): the same Print page, over the Purchased page —
// connect the printer, see the plate and every layer, Print uses one unit of the copy.

import * as React from "react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { IconButton } from "@/components/ideeza";
import type { BuildJob, BuildProduct } from "@/lib/create/history";
import { useSlicer } from "./print-page";
import type { PrintPlace } from "./print-place";

export function PrintOverlay({ job, bp, place, onClose }: { job: BuildJob; bp: BuildProduct; place: PrintPlace; onClose: () => void }) {
  const view = useSlicer(job, bp, place);
  const headId = React.useId();
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("[role=dialog] [role=dialog], [aria-modal=true] ~ [aria-modal=true]")) onClose();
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
    <div role="dialog" aria-modal="true" aria-labelledby={headId} className="fixed inset-0 z-modal overflow-y-auto bg-bg-page [container-type:inline-size]">
      <div className="flex flex-col gap-6 px-6 py-6 [@container(min-width:1024px)]:px-10">
        <header className="flex items-center gap-3">
          <IconButton hierarchy="secondary" size="md" aria-label="Back to your copy" onClick={onClose} icon={<Icon icon={ArrowLeft01Icon} size={16} />} />
          <div className="flex min-w-0 flex-col">
            <h1 id={headId} className="text-2xl font-semibold text-text-primary">
              Print {place.title}
            </h1>
            <p className="text-md text-text-secondary">Connect your printer, check the plate and every layer, then Print.</p>
          </div>
        </header>
        <div className="grid gap-8 [@container(min-width:1024px)]:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0">{view.main}</div>
          {view.rail}
        </div>
      </div>
      {view.dialogs}
    </div>
  );
}
