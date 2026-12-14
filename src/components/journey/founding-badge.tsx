"use client";

// The creator journey's Stage 5 badge (owner 2026-12-14): "Founding creator" beside the name of a
// creator who finished the journey. The journey's record is this browser's account, so it shows on
// the user's own profile and their own listings; in the real app it would be read from the account.

import { Award01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge } from "@/components/ideeza/badge";
import { FOUNDING_BADGE, foundingCreator } from "@/lib/journey/rewards";
import { useJourneyRecord } from "./use-journey";

export function FoundingBadge({ className }: { className?: string }) {
  const { record } = useJourneyRecord();
  if (!foundingCreator(record)) return null;
  return (
    <Badge tone="brand" icon={<Icon icon={Award01Icon} size={12} />} className={className}>
      {FOUNDING_BADGE}
    </Badge>
  );
}
