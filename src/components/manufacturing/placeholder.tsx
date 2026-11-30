"use client";

// A screen still being built (builder 0's placeholder): the frame and one quiet card, so every
// Send to Manufacture address compiles and opens while the screen builders work.

import { FactoryIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { StateCard } from "@/components/ideeza";
import { ManufacturingFrame } from "./manufacturing-frame";

export function Placeholder({ title }: { title: string }) {
  return (
    <ManufacturingFrame>
      <StateCard tone="empty" icon={<Icon icon={FactoryIcon} size={24} />} title={title} body="Being built." />
    </ManufacturingFrame>
  );
}
