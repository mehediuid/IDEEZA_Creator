// /projects/[id]/network — the project's Connection Map. Thin server wrapper;
// the project and its network are read from this browser's stores inside
// ConnectionMapPage, which shows its own not-found and empty states.

import * as React from "react";
import { ConnectionMapPage } from "@/components/network/connection-map-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Network · IDEEZA" };

export default async function ProjectNetworkPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  /** `?net=`: which of the project's networks (gap item 23). */
  searchParams: Promise<{ net?: string | string[] }>;
}) {
  const { id } = await params;
  const { net } = await searchParams;
  return <ConnectionMapPage id={id} net={typeof net === "string" ? net : null} />;
}
