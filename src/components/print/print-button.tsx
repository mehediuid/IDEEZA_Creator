"use client";

// Print on the 3D Module tab (owner, 2026-12-10): one Print button, nothing else beside it. It opens the
// Print page, where the printer is connected, everything is shown, and Print sends it to the printer.

import * as React from "react";
import { ThreeDPrinterIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button } from "@/components/ideeza";
import type { BuildJob, BuildProduct } from "@/lib/create/history";
import { isSampleModel } from "@/lib/create/build-artifacts";
import { printableOf } from "@/lib/print/parts";
import { deriveAssembly } from "@/lib/three/assembly";
import { cn } from "@/lib/utils";
import { usePrintPlace } from "./print-place";

export function PrintButton({ job, product, className }: { job: BuildJob; product: BuildProduct; className?: string }) {
  const place = usePrintPlace();
  const primary = product.id === "primary";
  const meshUrl = primary && job.modelGlbUrl && !isSampleModel(job.modelGlbUrl) ? job.modelGlbUrl : undefined;
  const printable = React.useMemo(
    () => printableOf(deriveAssembly({ title: product.title, parts: product.parts, spec: product.spec, meshUrl })).printed.length > 0,
    [product.title, product.parts, product.spec, meshUrl],
  );
  if (!place || !printable) return null;
  return (
    <Button
      type="button"
      hierarchy="secondary"
      size="md"
      iconLeading={<Icon icon={ThreeDPrinterIcon} size={16} />}
      onClick={place.open}
      className={cn("[@media(pointer:coarse)]:min-h-[var(--touch-min)]", className)}
    >
      Print
    </Button>
  );
}
