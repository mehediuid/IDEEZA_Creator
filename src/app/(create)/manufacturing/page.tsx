// /manufacturing — the Manufacturing page: Draft · Quotes · Active Order · Order History (plan A02–A11).

import type { Metadata } from "next";
import { ManufacturingPage } from "@/components/manufacturing/hub/hub-page";

export const metadata: Metadata = { title: "Manufacturing · IDEEZA" };

export default function Route() {
  return <ManufacturingPage />;
}
