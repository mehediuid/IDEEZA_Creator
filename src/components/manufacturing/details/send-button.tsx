"use client";

// UX study U9 (owner approved): a quiet "Send to manufacturing" beside Earn on a built project's
// header, so the way in isn't only the third item of ⋯. The same action as that item (the products
// in the project now, each with its build; useSendToManufacturing) and the same greyed reason when
// it is refused. A project with nothing built shows no button: the ⋯ item says why.

import * as React from "react";
import { cn } from "@/lib/utils";
import { FactoryIcon } from "@hugeicons/core-free-icons";
import { LeaveButton } from "@/components/create/leave-button";
import type { ProjectView } from "@/lib/manual/project-read";
import type { ProjectProductLike } from "@/lib/manufacturing/from-project";
import { NOTHING_BUILT } from "@/lib/manufacturing/from-project";
import { Hint } from "../choice-chips";
import { sendBlockOf, useSendToManufacturing } from "./send-to-manufacturing";

export function SendToManufacturingButton({ project, view, className }: { project: { id: string; name: string }; view: Pick<ProjectView, "products">; className?: string }) {
  const send = useSendToManufacturing();
  const [refused, setRefused] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const reasonId = React.useId();
  const m = React.useMemo(() => {
    const mfgProject = { id: project.id, name: project.name, image: null };
    const products: ProjectProductLike[] = view.products
      .filter((p) => p.dropped === null)
      .map((p) => ({ id: p.id, name: p.name, job: p.built?.ref.job ?? null, bp: p.built?.product ?? null }));
    return { project: mfgProject, products, block: sendBlockOf(mfgProject, products) };
  }, [project.id, project.name, view.products]);
  if (m.block === NOTHING_BUILT) return null;
  const reason = m.block ?? refused;
  return (
    <Hint text={reason ?? undefined}>
      <LeaveButton
        tone="quiet"
        busy={busy}
        blocked={!!reason}
        onClick={() => {
          if (reason) return;
          setBusy(true);
          const r = send(m.project, m.products);
          if (r) {
            setBusy(false);
            setRefused(r);
          }
        }}
        icon={FactoryIcon}
        // At phone width it shares the row with Earn and ⋯: twice Earn's share, its icon left out.
        className={cn(className, "flex-[2] [@container(max-width:479px)]:px-4 [@container(max-width:479px)]:[&>span:first-child]:hidden")}
        aria-describedby={reason ? reasonId : undefined}
      >
        Send to manufacturing
      </LeaveButton>
      {reason && (
        <span id={reasonId} className="sr-only">
          {reason}
        </span>
      )}
    </Hint>
  );
}
