"use client";

// Ready to explore (the dev flow's right column, s3): one row per piece that is
// ready to look at — See the picture · Turn the 3D model (its version) · Read
// the schematic · Inspect the board (its size and parts) — each opening that
// tab. The names are the tabs' own (#19). In the right rail, or under the
// product without it.

import * as React from "react";
import { ArrowRight01Icon, Image01Icon } from "@hugeicons/core-free-icons";
import { Icon, type IconValue } from "@/components/dashboard/icon";
import { KIND_ICON } from "@/components/create/build-status";
import type { TabKey } from "@/lib/ai-run/store";
import { cn } from "@/lib/utils";
import type { WorkspaceProduct } from "./types";

type Row = { tab: TabKey; icon: IconValue; title: string; line: string };

/** `built`: the product has a first version, so a piece a change is redoing stays listed and says so
 *  (review 2026-12-06: "Turn the 3D model" went missing while a change ran). */
export function rowsToExplore(product: WorkspaceProduct, version: number | undefined, built = false): Row[] {
  const item = (k: "3d" | "wiring" | "pcb") => product.booked?.items.find((i) => i.kind === k && i.status !== "skipped");
  const ready = (k: "3d" | "wiring" | "pcb") => item(k)?.status === "ready";
  const redoing = (k: "3d" | "wiring" | "pcb") => built && !!item(k) && !ready(k) && item(k)?.status !== "failed";
  const shown = (k: "3d" | "wiring" | "pcb") => ready(k) || redoing(k);
  const line = (k: "3d" | "wiring" | "pcb", words: string) => (redoing(k) ? "Being redone…" : words);
  const rows: Row[] = [];
  if (product.imageUrl) rows.push({ tab: "concept", icon: Image01Icon, title: "See the picture", line: "Ready" });
  if (shown("3d")) rows.push({ tab: "3d", icon: KIND_ICON["3d"], title: "Turn the 3D model", line: line("3d", `Version ${version ?? 1}`) });
  if (shown("wiring")) rows.push({ tab: "wiring", icon: KIND_ICON.wiring, title: "Read the schematic", line: line("wiring", "Ready") });
  if (shown("pcb")) {
    const board = product.booked?.spec?.board;
    rows.push({
      tab: "pcb",
      icon: KIND_ICON.pcb,
      title: "Inspect the board",
      line: line("pcb", board ? `${board.w} × ${board.h} mm · ${board.parts} ${board.parts === 1 ? "part" : "parts"}` : "Ready"),
    });
  }
  return rows;
}

export function ReadyToExplore({
  product,
  version,
  built,
  onTab,
  variant,
}: {
  product: WorkspaceProduct;
  version: number | undefined;
  /** It has a first version: pieces a change is redoing stay listed. */
  built?: boolean;
  onTab: (tab: TabKey) => void;
  variant: "rail" | "page";
}) {
  const id = React.useId();
  const rows = rowsToExplore(product, version, built);
  if (rows.length === 0) return null;
  const rail = variant === "rail";
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "flex w-full flex-col",
        rail ? "gap-6 border-b border-solid border-border px-[var(--spacing-9)] py-8" : "items-start gap-10",
      )}
    >
      <h2 id={id} className={cn("font-semibold text-text-primary", rail ? "text-md" : "text-lg")}>
        Ready to explore
      </h2>
      <ul role="list" className={cn("grid w-full gap-4", !rail && "grid-cols-[repeat(auto-fill,minmax(min(240px,100%),1fr))]")}>
        {rows.map((row) => (
          <li key={row.tab}>
            <button
              type="button"
              onClick={() => onTab(row.tab)}
              className="flex w-full items-center gap-5 rounded-xl border border-solid border-border bg-bg-surface px-5 py-5 text-left outline-none transition-colors duration-fast hover:border-border-strong focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              <span
                aria-hidden
                className="inline-flex size-[40px] shrink-0 items-center justify-center rounded-lg bg-bg-brand-subtle text-[var(--color-icon-brand)]"
              >
                <Icon icon={row.icon} size={20} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-md font-semibold text-text-primary">{row.title}</span>
                <span className="truncate text-sm text-text-tertiary">{row.line}</span>
              </span>
              <Icon icon={ArrowRight01Icon} size={16} className="shrink-0 text-[var(--color-icon-secondary)]" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
