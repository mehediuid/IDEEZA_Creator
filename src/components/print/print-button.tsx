"use client";

// 3D print on the 3D Module tab (owner, 2026-12-10): one button, nothing else beside it, named for what it does with
// the model in view ("3D print", not a bare Print). It opens the 3D print page, where the printer is connected, every
// setting is, and Print sends it to the printer. While this product prints it says so ("Printing · 42 %") and opens
// the 3D print page on its Printing window.

import * as React from "react";
import { ThreeDPrinterIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button } from "@/components/ideeza";
import type { BuildJob, BuildProduct } from "@/lib/create/history";
import { isSampleModel } from "@/lib/create/build-artifacts";
import { printableOf } from "@/lib/print/parts";
import { deriveAssembly } from "@/lib/three/assembly";
import { cn } from "@/lib/utils";
import { useJobView, usePrintPlace } from "./print-place";

export function PrintButton({
  job,
  product,
  className,
}: {
  job: BuildJob;
  product: BuildProduct;
  className?: string;
}) {
  const place = usePrintPlace();
  const run = useJobView(place?.projectId ?? "", place?.productId ?? "");
  const printing = run?.status === "printing";
  const primary = product.id === "primary";
  const meshUrl =
    primary && job.modelGlbUrl && !isSampleModel(job.modelGlbUrl)
      ? job.modelGlbUrl
      : undefined;
  const printable = React.useMemo(
    () =>
      printableOf(
        deriveAssembly({
          title: product.title,
          parts: product.parts,
          spec: product.spec,
          meshUrl,
        }),
      ).printed.length > 0,
    [product.title, product.parts, product.spec, meshUrl],
  );
  if (!place || !printable) return null;
  return (
    <Button
      type="button"
      hierarchy="secondary"
      size="md"
      iconLeading={<Icon icon={ThreeDPrinterIcon} size={16} />}
      onClick={() => place.open(printing)}
      className={cn(
        "[@media(pointer:coarse)]:min-h-[var(--touch-min)]",
        printing && "tabular-nums",
        className,
      )}
    >
      {printing ? `Printing · ${Math.round(run.progress * 100)} %` : "3D print"}
    </Button>
  );
}
