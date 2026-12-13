"use client";

// The project's App block in the rail (dev team's gap list, item 3): shown once the project has a built app
// (project ⋯ Add App, the App Builder's record; lib/project-app/app-record.ts) — its name, then "Version 1.0 ·
// 1 KB". Who gets what:
// - the owner, and on Explore marketplace a buyer who holds an NFT of the project (its Main NFT, or any
//   Physical NFT or Virtual NFT copy of it or of one of its products): "Download app (.apk)";
// - a visitor on Explore marketplace who holds nothing: "Ask the owner for the app", a conversation with the
//   creator about the project with "Could you share the {project} app?" typed for them;
// - Preview as buyer and a contributor preview: the facts, and who can download it, no button (previews never act).
// No built app → no block. The demo's sample app (Smart Plant Pot · PlantPal) says "Sample app · Prototype only";
// any other carries the Prototype only badge, since the App Builder makes no installable app yet.

import * as React from "react";
import Link from "next/link";
import { Download04Icon, Message01Icon, SmartPhone01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, buttonVariants } from "@/components/ideeza";
import { saveBlob } from "@/components/projects/product/product-deliverables";
import { useStoredKey } from "@/lib/key-store";
import { startHref, withStartText } from "@/lib/messages/links";
import { ME } from "@/lib/messages/types";
import { holdingOf } from "@/lib/market/sales";
import { appKey, appLineOf, askForAppText, projectAppOf } from "@/lib/project-app/app-record";
import { cn } from "@/lib/utils";
import { RailBlock, useRailStacked } from "./rail-block";
import type { SlotProps } from "./slots";

export function RailApp({ project, view, viewer }: SlotProps) {
  const { hydrated, raw } = useStoredKey(appKey(project.id));
  const app = React.useMemo(() => {
    if (!hydrated || !raw) return null;
    try {
      return projectAppOf(JSON.parse(raw), project.id);
    } catch {
      return null;
    }
  }, [hydrated, raw, project.id]);
  if (!app) return null;

  const buyer = viewer.kind === "demo-buyer" ? viewer.buyerId : null;
  // A Main NFT share, or any copy of the project or of one of its products (sales.ts `holdingOf`).
  const holds =
    buyer !== null &&
    (holdingOf(project.id, buyer, view.sales) !== null ||
      view.products.some((p) => (holdingOf(project.id, buyer, view.sales, { productId: p.id })?.editions.length ?? 0) > 0));
  const may = viewer.kind === "local-owner" || holds;
  const download = () => saveBlob(new Blob([app.text], { type: "application/vnd.android.package-archive" }), app.filename);

  return (
    <RailBlock title="App" meta={app.name}>
      <div className="flex items-start gap-4">
        <span aria-hidden className="mt-1 inline-flex size-[32px] shrink-0 items-center justify-center rounded-lg bg-bg-subtle text-text-secondary">
          <Icon icon={SmartPhone01Icon} size={18} />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="m-0 truncate text-md font-semibold leading-md text-text-primary">{app.name}</p>
          <p className="m-0 text-sm leading-sm text-text-secondary tabular-nums">{appLineOf(app)}</p>
        </div>
      </div>
      {app.sample ? (
        <p className="m-0 text-sm leading-sm text-text-secondary">Sample app · Prototype only</p>
      ) : (
        <div>
          <Badge tone="neutral">Prototype only</Badge>
        </div>
      )}
      <Wide>
        {(WIDE) => may ? (
          <Button
            type="button"
            hierarchy="secondary"
            size="md"
            iconLeading={<Icon icon={Download04Icon} size={16} />}
            onClick={download}
            data-app-download
            className={WIDE}
          >
            Download app (.apk)
          </Button>
        ) : buyer !== null ? (
          <Link
            href={withStartText(startHref({ kind: "direct", to: ME, projectId: project.id, about: { kind: "listing" } }, buyer), askForAppText(project.name))}
            data-app-ask
            className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), WIDE, "hover:text-[color:var(--color-button-secondary-text)]")}
          >
            <Icon icon={Message01Icon} size={16} />
            Ask the owner for the app
          </Link>
        ) : (
          <p className="m-0 text-sm leading-sm text-text-secondary">The owner and anyone who holds an NFT of this project can download it.</p>
        )}
      </Wide>
    </RailBlock>
  );
}

/** Beside the page the button fills the rail; once the rail sits under the page it keeps its own width.
 *  Read inside the block, where the rail says whether it is stacked. */
function Wide({ children }: { children: (cls: string) => React.ReactNode }) {
  return <>{children(cn(useRailStacked() ? "self-start" : "w-full", "[@media(pointer:coarse)]:min-h-[var(--touch-min)]"))}</>;
}
