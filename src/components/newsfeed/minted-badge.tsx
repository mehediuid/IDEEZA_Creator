// MintedBadge — small purple pill shown only on minted projects. Uses the
// pro/purple token; white-on-violet meets contrast (same pairing as the
// dashboard's primary buttons).

import { CubeIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";

export function MintedBadge() {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-bg-brand px-4 py-1 text-2xs font-bold text-text-on-brand shadow-1">
      <Icon icon={CubeIcon} size={12} strokeWidth={2} />
      Minted
    </span>
  );
}
