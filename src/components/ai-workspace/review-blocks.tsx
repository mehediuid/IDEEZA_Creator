"use client";

// Issues to review (#15, #17) and Versions (#16), the fixes' blocks beside the
// dev flow's Ready to explore and Downloads. With room for three columns they
// sit in the workspace's right rail; otherwise under the product view as cards
// (#26).

import * as React from "react";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button } from "@/components/ideeza";
import { CreditBadge } from "@/components/credits/credit-badge";
import { useMinuteClock } from "@/components/create/build-status";
import { relativeLabel } from "@/components/create/use-clock";
import type { IssueRow, IssueState } from "@/lib/ai-run/status";
import type { RunVersion } from "@/lib/ai-run/store";
import { cn } from "@/lib/utils";

export type BlockVariant = "rail" | "page";

/** A section's frame: a block of the rail between hairlines, or a heading over a card on the page. */
function Block({
  variant,
  title,
  lead,
  children,
}: {
  variant: BlockVariant;
  title: string;
  lead?: React.ReactNode;
  children: React.ReactNode;
}) {
  const id = React.useId();
  const rail = variant === "rail";
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "flex w-full flex-col",
        rail ? "gap-6 border-b border-solid border-border px-[var(--spacing-9)] py-8" : "items-start gap-10",
      )}
    >
      <header className="flex flex-col gap-1">
        <h2 id={id} className={cn("font-semibold text-text-primary", rail ? "text-md" : "text-lg")}>
          {title}
        </h2>
        {lead && <p className="text-sm text-text-tertiary">{lead}</p>}
      </header>
      {children}
    </section>
  );
}

function listClass(variant: BlockVariant): string {
  return variant === "rail"
    ? "flex w-full flex-col divide-y divide-border"
    : "flex w-full flex-col divide-y divide-border rounded-2xl border border-solid border-border bg-bg-surface";
}

function rowClass(variant: BlockVariant): string {
  return variant === "rail" ? "py-5 first:pt-0 last:pb-0" : "px-8 py-6";
}

const ISSUE_STATE: Record<Exclude<IssueState, "open">, { words: string; tone: "brand" | "success" | "neutral" }> = {
  fixing: { words: "Being fixed", tone: "brand" },
  fixed: { words: "Fixed", tone: "success" },
  kept: { words: "Reviewed", tone: "neutral" },
};

/** Issues the checks found, in plain words (#15, #17): where, what, what to do; the check's own note folded.
 *  One still waiting has Review: its card comes up above the composer, where it is fixed or kept. */
export function Issues({
  rows,
  variant,
  state,
  onReview,
}: {
  /** The product in view's issues (owner 2026-12-05: everything inside a product is about it, so no product name). */
  rows: IssueRow[];
  variant: BlockVariant;
  /** With no rows: still checking, or every check passed (the rail always says one). */
  state?: "checking" | "passed";
  onReview?: (key: string) => void;
}) {
  if (!rows.length) {
    if (variant === "page" || !state) return null;
    return (
      <Block variant={variant} title="Issues to review">
        <p className="text-sm text-text-secondary">
          {state === "checking" ? "Each piece is checked as soon as it is ready." : "Every check passed. Nothing to review."}
        </p>
      </Block>
    );
  }
  return (
    <Block variant={variant} title="Issues to review" lead="This is a complete result. Credits aren't returned for issues.">
      <ul role="list" className={listClass(variant)}>
        {rows.map((row, i) => (
          <li key={`${row.key}-${i}`} className={cn("flex flex-col items-start gap-2", rowClass(variant))}>
            <div className="flex w-full items-center gap-4">
              <span className="min-w-0 flex-1 text-sm text-text-tertiary">{row.place}</span>
              {/* An open one is said by its Review and What to do (the list is "Issues to review"); a done one by its tag. */}
              {row.state !== "open" && <Badge tone={ISSUE_STATE[row.state].tone}>{ISSUE_STATE[row.state].words}</Badge>}
            </div>
            <p className="text-md text-text-primary">{row.problem}</p>
            {/* What to do only while it waits; a fixed or kept one says so in its badge. */}
            {row.state === "open" && (
              <p className="text-md text-text-secondary">
                <span className="font-semibold text-text-primary">What to do:</span> {row.todo}
              </p>
            )}
            {row.state === "open" && onReview && (
              <Button size="sm" hierarchy="secondary" className="mt-2" onClick={() => onReview(row.key)}>
                Review
              </Button>
            )}
            <details className="group">
              <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-md text-sm text-text-tertiary outline-none hover:text-text-secondary focus-visible:ring-2 focus-visible:ring-border-focus [&::-webkit-details-marker]:hidden">
                Technical details
                <span
                  aria-hidden
                  className="inline-flex transition-transform duration-normal ease-decelerate group-open:rotate-180 motion-reduce:transition-none"
                >
                  <Icon icon={ArrowDown01Icon} size={14} />
                </span>
              </summary>
              <p className="pt-2 text-sm text-text-tertiary">{row.technical}</p>
            </details>
          </li>
        ))}
      </ul>
    </Block>
  );
}

/** Each change keeps the version before it; going back is free (#16). */
export function Versions({
  versions,
  current,
  many,
  variant,
  onRestore,
}: {
  versions: RunVersion[];
  current?: number;
  many: boolean;
  variant: BlockVariant;
  onRestore: (v: RunVersion) => void;
}) {
  const now = useMinuteClock();
  // The page shows them once there is something to go back to; the rail always lists them.
  if (!versions.length || (variant === "page" && versions.length < 2)) return null;
  const on = current ?? versions[0].n;
  return (
    <Block
      variant={variant}
      title="Versions"
      lead={`Every change keeps the version before it${many ? " of this product" : ""}. Going back to one is free.`}
    >
      <ul role="list" className={listClass(variant)}>
        {versions.map((v) => {
          const isOn = v.n === on;
          return (
            <li key={`${v.productId}-${v.n}`} className={cn("flex items-center gap-6", rowClass(variant))}>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-md font-semibold text-text-primary">
                  Version {v.n} · {v.label}
                </span>
                <span className="text-sm text-text-tertiary">{relativeLabel(v.at, now)}</span>
              </div>
              {isOn ? (
                <Badge tone="neutral">On screen</Badge>
              ) : (
                <Button size="sm" hierarchy="secondary" onClick={() => onRestore(v)}>
                  Restore
                  <CreditBadge credits={0} />
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </Block>
  );
}
