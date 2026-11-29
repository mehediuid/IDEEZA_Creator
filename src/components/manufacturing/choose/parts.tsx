"use client";

// What the 3D form, Select Manufacturer, Compare and Request Quote pages share: the card for a
// draft or part that isn't here any more, the `?ids=` ticks (kept in the address so Back, Compare
// and Add Another find the same picks), and the breadcrumbs' first steps.

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { HelpCircleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { StateCard } from "@/components/ideeza";
import { LinkButton } from "@/components/freelance/job/parts";
import { hubHref, idsOf } from "@/lib/manufacturing/routes";

/** A draft, a part or a list that isn't here: what happened and the way back. */
export function Missing({ title, body, backHref = hubHref(), backLabel = "Back to Manufacturing" }: { title: string; body: string; backHref?: string; backLabel?: string }) {
  const titleRef = React.useRef<HTMLHeadingElement | null>(null);
  React.useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, [title]);
  return (
    <div className="flex justify-center py-24">
      <StateCard
        tone="empty"
        titleAs="h1"
        titleRef={titleRef}
        icon={<Icon icon={HelpCircleIcon} size={32} />}
        title={title}
        body={body}
        action={
          <LinkButton href={backHref} hierarchy="primary" size="lg">
            {backLabel}
          </LinkButton>
        }
      />
    </div>
  );
}

export const DraftMissing = () => <Missing title="We couldn't find this draft" body="It may have been removed from Draft, or the link is wrong." />;

/** The `?ids=` ticks and a setter that keeps them in the address (replacing the history entry). */
export function useTicks(clean: (ids: string[]) => string[]): [string[], (next: string[]) => void] {
  const params = useSearchParams();
  const pathname = usePathname();
  const fromUrl = React.useMemo(() => clean(idsOf(params.get("ids"))), [params, clean]);
  const [ids, setIds] = React.useState<string[]>(fromUrl);
  const set = React.useCallback(
    (next: string[]) => {
      setIds(next);
      const sp = new URLSearchParams(window.location.search);
      if (next.length) sp.set("ids", next.join(","));
      else sp.delete("ids");
      const qs = sp.toString().replace(/%2C/g, ",");
      window.history.replaceState(window.history.state, "", qs ? `${pathname}?${qs}` : pathname);
    },
    [pathname],
  );
  return [ids, set];
}
