"use client";

// The PCB tab's "Download production files" (dev team's gap list, item 3): one .zip of what a factory needs
// to make this product's board — Gerber layers, drill files, pick-and-place and the parts list — written from
// the board the build drew (product-files.ts, lib/pcb/production-files.ts). For a viewer who may take the
// files (`DeliverablesAccess`) where the piece shows its downloads (`PieceDownloads`); while the board isn't
// built it stays, disabled, with the reason under it.

import * as React from "react";
import { Button } from "@/components/ideeza";
import type { BuildJob, BuildProduct } from "@/lib/create/history";
import { downloadProductionFiles, productionBlockOf } from "./product-files";

export function ProductionDownload({
  job,
  product,
  allowed,
  shown,
}: {
  job: BuildJob;
  product: BuildProduct;
  /** `DeliverablesAccess`: this viewer may take the files. */
  allowed: boolean;
  /** `PieceDownloads`: this page shows a piece's own downloads. */
  shown: boolean;
}) {
  const reasonId = React.useId();
  const [failed, setFailed] = React.useState<string | null>(null);
  if (!allowed || !shown) return null;
  const block = productionBlockOf(product);
  const reason = block ?? failed;
  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        hierarchy="secondary"
        size="md"
        disabled={block !== null}
        aria-describedby={reason ? reasonId : undefined}
        onClick={() => {
          try {
            setFailed(downloadProductionFiles(job, product) ? null : "This board has no parts on it yet, so there are no files to make.");
          } catch {
            setFailed("The production files couldn't be made. Try again.");
          }
        }}
        data-production-download
        className="self-start [@media(pointer:coarse)]:min-h-[var(--touch-min)]"
      >
        Download production files
      </Button>
      <p id={reasonId} aria-live="polite" className={reason === failed && failed ? "text-sm text-text-error" : "text-sm text-text-secondary"}>
        {reason ?? "Gerber layers, drill files, pick-and-place and the parts list, in one .zip."}
      </p>
    </div>
  );
}
