"use client";

// The piece tabs in the header (owner 2026-12-06, the dev team's agent screen; D2): Schematic · PCB · 3D Module ·
// Concept · BOM n · Firmware, each its name and, only when there is something to say, its state — a spinner while it
// is made (a stop mark while you stopped it), a warning when its check noted something, an error when it didn't
// finish. No icon before the name and no tick on a ready piece (owner 2026-12-08: "fele dao" — they said nothing the
// name didn't, and kept the header from one line).
// No pencil on a tab (owner 2026-12-06: a pencil beside the tick misled — "edit what?"): the piece in view carries a
// small Edit manually inside its canvas. The tab in view is filled with the brand colour.
// A warning is a button of its own: its headline as a DS Tooltip; pressing it brings its explanation into view in
// the conversation and puts the piece's tag in the chat box. Where the names don't fit, the row scrolls sideways.

import * as React from "react";
import { AlertCircleIcon, StopIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Spinner, Tooltip } from "@/components/ideeza";
import type { BuildItem } from "@/lib/create/history";
import type { IssueRow } from "@/lib/ai-run/status";
import type { TabKey } from "@/lib/ai-run/store";
import { cn } from "@/lib/utils";
import type { WorkspaceProduct } from "./types";

/** The pieces that open in the editor (Edit manually): Schematic and PCB in the PCB software, the 3D Module, the
 *  Firmware in Code. */
export type EditorKey = "wiring" | "pcb" | "3d" | "code";
export const EDITABLE: readonly TabKey[] = ["wiring", "pcb", "3d", "code"];

/** The dev screen's tabs, in its order (D2), named as the editors name them (owner 2026-12-06: PCB, 3D Module, Concept). */
export const AGENT_TABS: { key: TabKey; label: string }[] = [
  { key: "wiring", label: "Schematic" },
  { key: "pcb", label: "PCB" },
  { key: "3d", label: "3D Module" },
  { key: "concept", label: "Concept" },
  { key: "parts", label: "BOM" },
  { key: "code", label: "Firmware" },
];

/** The tabs a product has now: a piece once it is booked, the picture once it draws. */
export function agentTabsOf(product: WorkspaceProduct | null | undefined): typeof AGENT_TABS {
  if (!product) return [];
  const has = (k: TabKey) =>
    k === "concept"
      ? !!product.imageUrl || product.conceptStatus === "pending" || product.conceptStatus === "failed"
      : !!product.booked?.items.some((i) => i.kind === k && i.status !== "skipped");
  return AGENT_TABS.filter((t) => has(t.key));
}

/** An issue's piece as a tab: an Assembly note is about the 3D model with the board inside. */
const tabOfIssue = (row: IssueRow): TabKey | null => (row.piece === "pcb" ? "pcb" : row.piece === "assembly" ? "3d" : null);

export function PieceTabs({
  product,
  tab,
  onTab,
  issues,
  onIssue,
  paused = false,
}: {
  product: WorkspaceProduct;
  tab: TabKey;
  onTab: (tab: TabKey) => void;
  /** The product's open issues: their tab carries a warning. */
  issues: IssueRow[];
  /** A warning pressed: its explanation in the conversation, its piece's tag in the chat box. */
  onIssue: (row: IssueRow, tab: TabKey) => void;
  /** Stopped from the conversation: a piece being made shows the stop mark, not a spinner. */
  paused?: boolean;
}) {
  const tabs = agentTabsOf(product);
  if (!tabs.length) return null;
  const shown = tabs.some((t) => t.key === tab) ? tab : tabs[0].key;
  const itemOf = (k: TabKey) => product.booked?.items.find((i) => i.kind === k && i.status !== "skipped");
  return (
    <div
      role="group"
      aria-label={`Pieces of ${product.name}`}
      // No scroll bar: a swipe, a trackpad or Shift + wheel moves it. 2 px above and below keep the focus ring whole.
      className="flex min-w-0 items-center gap-1 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map((t) => {
        const on = t.key === shown;
        const item = t.key === "concept" ? undefined : itemOf(t.key);
        const issue = issues.find((row) => tabOfIssue(row) === t.key);
        const count = t.key === "parts" ? (product.booked?.parts.length ?? 0) : null;
        const name = count ? `${t.label} ${count}` : t.label;
        return (
          <div
            key={t.key}
            className={cn(
              "group/tab relative flex shrink-0 items-center rounded-md transition-colors duration-fast",
              on ? "bg-bg-brand text-text-on-brand" : "text-text-secondary hover:bg-bg-subtle hover:text-text-primary",
            )}
          >
            <button
              type="button"
              aria-current={on || undefined}
              aria-label={`${name}${stateWords(t.key, product, item, !!issue, paused)}`}
              onClick={() => onTab(t.key)}
              className="inline-flex h-[28px] items-center gap-2 whitespace-nowrap rounded-md px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              <span>
                {t.label}
                {count ? <span className={cn("pl-1 text-xs font-medium tabular-nums", on ? "text-text-on-brand" : "text-text-tertiary")}>{count}</span> : null}
              </span>
              {!issue && <StateMark product={product} tabKey={t.key} item={item} on={on} paused={paused} />}
            </button>
            {issue && <IssueMark row={issue} on={on} onPress={() => onIssue(issue, t.key)} />}
          </div>
        );
      })}
    </div>
  );
}

function stateWords(key: TabKey, product: WorkspaceProduct, item: BuildItem | undefined, issue: boolean, paused: boolean): string {
  if (issue) return ", 1 issue";
  if (key === "concept") return product.imageUrl ? ", ready" : product.conceptStatus === "failed" ? ", didn't come out" : ", drawing";
  if (!item) return "";
  return item.status === "ready" ? ", ready" : item.status === "failed" ? ", didn't finish" : item.status === "building" ? (paused ? ", stopped" : ", building") : ", waiting";
}

/** The tab's state, only when there is one to say: a spinner while made (the stop mark once stopped), an error when it
 *  didn't finish. Ready says nothing (owner 2026-12-08: no ticks). */
function StateMark({
  product,
  tabKey,
  item,
  on,
  paused,
}: {
  product: WorkspaceProduct;
  tabKey: TabKey;
  item?: BuildItem;
  on: boolean;
  paused: boolean;
}) {
  const status =
    tabKey === "concept"
      ? product.imageUrl
        ? "ready"
        : product.conceptStatus === "failed"
          ? "failed"
          : "building"
      : (item?.status ?? "pending");
  if (status === "building" && paused && tabKey !== "concept")
    return <Icon icon={StopIcon} size={12} className={on ? "text-text-on-brand" : "text-[var(--color-icon-secondary)]"} />;
  if (status === "building") return <Spinner size={16} />;
  if (status === "failed") return <Icon icon={AlertCircleIcon} size={12} className={on ? "text-text-on-brand" : "text-[var(--color-icon-error)]"} />;
  return null;
}

/** A check's warning on its tab: the headline as a DS Tooltip under it (the header is at the top of the page), placed
 *  on the page itself so the row's sideways scroll never cuts it. */
function IssueMark({ row, on, onPress }: { row: IssueRow; on: boolean; onPress: () => void }) {
  const head = row.problem.split(" — ")[0];
  const id = React.useId();
  const [at, setAt] = React.useState<{ x: number; y: number } | null>(null);
  const show = (el: HTMLElement) => {
    const b = el.getBoundingClientRect();
    setAt({ x: b.left + b.width / 2, y: b.bottom });
  };
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-label={`${row.place}: ${head}. Show it in the conversation`}
        aria-describedby={id}
        onMouseEnter={(e) => show(e.currentTarget)}
        onMouseLeave={() => setAt(null)}
        onFocus={(e) => show(e.currentTarget)}
        onBlur={() => setAt(null)}
        onClick={onPress}
        className={cn(
          "-ml-1 mr-1 inline-flex size-[20px] items-center justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-border-focus",
          on ? "text-text-on-brand hover:bg-bg-brand-hover" : "text-[var(--color-icon-warning)] hover:bg-bg-subtle",
        )}
      >
        <Icon icon={AlertCircleIcon} size={14} />
      </button>
      <span
        className={cn("pointer-events-none fixed z-popover mt-2 -translate-x-1/2", at ? "inline-flex" : "hidden")}
        style={at ? { left: at.x, top: at.y } : undefined}
      >
        <Tooltip id={id} wrap label={head} className="flex-col-reverse [&>svg]:rotate-180" />
      </span>
    </span>
  );
}
