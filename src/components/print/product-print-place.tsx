"use client";

// The product page's print place (owner, 2026-12-10): your own product prints without units; Print on the
// 3D Module tab opens its Print page.

import * as React from "react";
import { useRouter } from "next/navigation";
import type { ManualProject } from "@/lib/manual/projects";
import type { ProjectProduct } from "@/lib/manual/project-read";
import { PrintPlaceContext, printHref, type PrintPlace } from "./print-place";

/** Lets the 3D Module tab offer Print for your own product. */
export function ProductPrintPlace({
  project,
  product,
  on,
  children,
}: {
  project: ManualProject;
  product: ProjectProduct;
  /** False where the viewer may not print it (a buyer, a preview, a post). */
  on: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const place = React.useMemo<PrintPlace | null>(
    () =>
      on
        ? {
            projectId: project.id,
            productId: product.id,
            title: product.name,
            units: null,
            open: (watch) =>
              router.push(
                printHref(project.id, product.id) + (watch ? "?watch=1" : ""),
              ),
          }
        : null,
    [on, project.id, product.id, product.name, router],
  );
  return (
    <PrintPlaceContext.Provider value={place}>
      {children}
    </PrintPlaceContext.Provider>
  );
}
