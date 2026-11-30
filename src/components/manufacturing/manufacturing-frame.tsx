"use client";

// Every Send to Manufacture page: the page frame. The one toast host for the whole feature
// (usePostToast: "Removed from Draft · Undo", "Quote request sent to 3 manufacturers") is the
// /manufacturing layout's, so a toast survives the move to the next page. The Manufacturing page
// draws its own tabs; the other pages draw a breadcrumb. `useManufacturing` is read here once;
// pages read it again through the hook (one key, one store). Until the record is read and the
// sample work planted, the frame shows a quiet skeleton so no page flashes empty.

import * as React from "react";
import { Page, Skeleton } from "@/components/ideeza";
import { useManufacturing } from "@/lib/manufacturing/store";

export function ManufacturingFrame({ children }: { children: React.ReactNode }) {
  const { hydrated } = useManufacturing();
  return <Page>{hydrated ? children : <ManufacturingSkeleton />}</Page>;
}

function ManufacturingSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-8">
      <Skeleton shape="text" size="lg" className="w-[240px]" />
      <Skeleton className="h-[44px] w-full" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-[80px] w-full" />
        <Skeleton className="h-[80px] w-full" />
        <Skeleton className="h-[80px] w-full" />
      </div>
    </div>
  );
}
