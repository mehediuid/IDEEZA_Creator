"use client";

// The piece tabs in the header (owner 2026-12-06, the dev team's agent screen; D2): Schematic · PCB · 3D Module ·
// Concept · BOM n · Firmware, each its piece's small icon and its name and, only when there is something to say, its
// state — a spinner while it is made (a stop mark while you stopped it), a warning when its check noted something, an
// error when it didn't finish. No tick on a ready piece (owner 2026-12-08). The icon is back (owner 2026-12-09, after an
// editor's file tabs: "a small icon before each, then a divider, a set distance"): the same icon the piece has in the
// conversation's build card, a hairline between two tabs at a set 4 px each side (kept, unseen, beside the tab in view,
// so nothing moves when another is picked); where the header is too narrow for them, the names go on without icons.
// No pencil on a tab (owner 2026-12-06: a pencil beside the tick misled — "edit what?"): the piece in view carries a
// small Edit manually inside its canvas.
// Drawn as the DS A02 pill tabs (pill-tabs.tsx; owner 2026-12-09: a brand-filled tab beside a brand-filled 3/4 view, Got
// it and Save read as four main buttons; then an underline was "weird"): the tab in view is a round pill on the brand
// tint in brand ink, the others plain words — the brand fill stays the page's one main action, Save / Publish. Each
// name says what it is in a DS Tooltip ("Schematic, PCB are hard to understand").
// A warning is a button of its own: its headline as a DS Tooltip; pressing it brings its explanation into view in
// the conversation and puts the piece's tag in the chat box. Where the names don't fit, the row scrolls sideways.

import * as React from "react";
import { AlertCircleIcon, Image01Icon, StopIcon } from "@hugeicons/core-free-icons";
import { Icon, type IconValue } from "@/components/dashboard/icon";
import { KIND_ICON } from "@/components/create/build-status";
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

/** The dev screen's tabs, in its order (D2), named as the editors name them (owner 2026-12-06: PCB, 3D Module, Concept),
 *  each with what it is in plain words (2026-12-09). */
export const AGENT_TABS: { key: TabKey; label: string; tip: string }[] = [
  { key: "wiring", label: "Schematic", tip: "How the parts connect" },
  { key: "pcb", label: "PCB", tip: "The circuit board the parts sit on" },
  { key: "3d", label: "3D Module", tip: "The product in 3D: its case and the parts inside" },
  { key: "concept", label: "Concept", tip: "The picture of your idea" },
  { key: "parts", label: "BOM", tip: "The parts to buy (bill of materials)" },
  { key: "code", label: "Firmware", tip: "The code that runs on it" },
];

/** Each tab's icon: the piece's own, as in the conversation's build card and the "/" menu; the concept a picture. */
export const tabIconOf = (key: TabKey): IconValue => (key === "concept" || key === "files" ? Image01Icon : KIND_ICON[key]);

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
      className="flex min-w-0 items-center gap-2 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map((t, i) => {
        const on = t.key === shown;
        // The hairline before a tab: always there so the distance never changes, unseen beside the tab in view.
        const line = i > 0 && (
          <span
            aria-hidden
            className={cn(
              "h-[16px] w-[var(--border-width-1)] shrink-0 bg-border",
              (on || tabs[i - 1].key === shown) && "opacity-0",
            )}
          />
        );
        const item = t.key === "concept" ? undefined : itemOf(t.key);
        const issue = issues.find((row) => tabOfIssue(row) === t.key);
        const count = t.key === "parts" ? (product.booked?.parts.length ?? 0) : null;
        const name = count ? `${t.label} ${count}` : t.label;
        return (
          <React.Fragment key={t.key}>
          {line}
          <div
            className={cn(
              "group/tab relative flex shrink-0 items-center rounded-full transition-colors duration-fast",
              // A02's current tab: the brand tint, brand ink. The others plain, the subtle fill on hover.
              on ? "bg-bg-brand-subtle text-text-brand" : "text-text-secondary hover:bg-bg-subtle hover:text-text-primary",
            )}
          >
            <TabButton
              tip={t.tip}
              current={on}
              label={`${name}${stateWords(t.key, product, item, !!issue, paused)}`}
              onClick={() => onTab(t.key)}
            >
              <Icon
                icon={tabIconOf(t.key)}
                size={16}
                className={cn(
                  "shrink-0 [@container(max-width:589px)]:hidden",
                  on ? "text-[var(--color-icon-brand)]" : "text-[var(--color-icon-secondary)]",
                )}
              />
              <span>
                {t.label}
                {count ? <span className={cn("pl-1 text-sm font-medium tabular-nums", on ? "text-text-brand" : "text-text-tertiary")}>{count}</span> : null}
              </span>
              {!issue && <StateMark product={product} tabKey={t.key} item={item} paused={paused} />}
            </TabButton>
            {issue && <IssueMark row={issue} onPress={() => onIssue(issue, t.key)} />}
          </div>
          </React.Fragment>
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

/** Where a tip shows: under the thing it names, on the page itself so the row's sideways scroll never cuts it. A
 *  pointer waits a moment (a tab passed over on the way says nothing); a key shows it at once. */
function useTip(delay: number) {
  const [at, setAt] = React.useState<{ x: number; y: number } | null>(null);
  const timer = React.useRef<number | null>(null);
  const clear = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
  };
  React.useEffect(() => clear, []);
  const place = (el: HTMLElement) => {
    const b = el.getBoundingClientRect();
    setAt({ x: b.left + b.width / 2, y: b.bottom });
  };
  return {
    at,
    bind: {
      onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
        const el = e.currentTarget;
        clear();
        timer.current = window.setTimeout(() => place(el), delay);
      },
      onMouseLeave: () => {
        clear();
        setAt(null);
      },
      onFocus: (e: React.FocusEvent<HTMLElement>) => {
        if (e.currentTarget.matches(":focus-visible")) place(e.currentTarget);
      },
      onBlur: () => {
        clear();
        setAt(null);
      },
      onClick: () => {
        clear();
        setAt(null);
      },
    },
  };
}

function TipBubble({ id, label, at }: { id: string; label: string; at: { x: number; y: number } | null }) {
  return (
    <span
      className={cn("pointer-events-none fixed z-popover mt-2 -translate-x-1/2", at ? "inline-flex" : "hidden")}
      style={at ? { left: at.x, top: at.y } : undefined}
    >
      <Tooltip id={id} wrap label={label} className="flex-col-reverse [&>svg]:rotate-180" />
    </span>
  );
}

/** A tab's name, with what it is as a DS Tooltip under it. */
function TabButton({
  tip,
  current,
  label,
  onClick,
  children,
}: {
  tip: string;
  current: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  const id = React.useId();
  const { at, bind } = useTip(400);
  return (
    <>
      <button
        type="button"
        aria-current={current || undefined}
        aria-label={label}
        aria-describedby={id}
        {...bind}
        onClick={() => {
          bind.onClick();
          onClick();
        }}
        className="inline-flex h-[28px] items-center gap-3 whitespace-nowrap rounded-full px-5 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        {children}
      </button>
      <TipBubble id={id} label={tip} at={at} />
    </>
  );
}

/** The tab's state, only when there is one to say: a spinner while made (the stop mark once stopped), an error when it
 *  didn't finish. Ready says nothing (owner 2026-12-08: no ticks). */
function StateMark({
  product,
  tabKey,
  item,
  paused,
}: {
  product: WorkspaceProduct;
  tabKey: TabKey;
  item?: BuildItem;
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
    return <Icon icon={StopIcon} size={12} className="text-[var(--color-icon-secondary)]" />;
  if (status === "building") return <Spinner size={16} />;
  if (status === "failed") return <Icon icon={AlertCircleIcon} size={12} className="text-[var(--color-icon-error)]" />;
  return null;
}

/** A check's warning on its tab: the headline as a DS Tooltip under it (the header is at the top of the page), placed
 *  on the page itself so the row's sideways scroll never cuts it. */
function IssueMark({ row, onPress }: { row: IssueRow; onPress: () => void }) {
  const head = row.problem.split(" — ")[0];
  const id = React.useId();
  const { at, bind } = useTip(0);
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-label={`${row.place}: ${head}. Show it in the conversation`}
        aria-describedby={id}
        {...bind}
        onClick={() => {
          bind.onClick();
          onPress();
        }}
        className="-ml-3 mr-2 inline-flex size-[20px] items-center justify-center rounded-full text-[var(--color-icon-warning)] outline-none hover:bg-bg-surface focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        <Icon icon={AlertCircleIcon} size={14} />
      </button>
      <TipBubble id={id} label={head} at={at} />
    </span>
  );
}
