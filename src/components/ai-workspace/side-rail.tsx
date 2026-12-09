"use client";

// The workspace's right rail when there is room for three columns (the dev
// flow's third column, s3/s4): Ready to explore and Downloads, as the dev flow
// has them, then Issues to review (#15 #17) and Versions (#16); or, when Steps
// and costs is opened, the steps and their costs in their place (✕ or Esc goes
// back, #21). Drawn as the panel's rails: bg-surface, a hairline to the canvas,
// blocks between hairlines. All products has no right rail (s2).

import * as React from "react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { IconButton } from "@/components/ideeza";
import { versionsOf, type TabKey } from "@/lib/ai-run/store";
import { Issues, Versions } from "./review-blocks";
import { Downloads, fileRowsOf } from "./downloads";
import { ReadyToExplore } from "./explore";
import { StepsBody, stepsSummaryOf } from "./steps-drawer";
import type { Run } from "./use-run";
import type { ReviewAt } from "./types";

export function WorkspaceSide({
  r,
  productId,
  steps,
  onCloseSteps,
  onTab,
  onReview,
}: {
  r: Run;
  /** "all" or a product id. */
  productId: string;
  steps: boolean;
  onCloseSteps: () => void;
  onTab: (tab: TabKey) => void;
  /** An issue's Review: its card above the composer. */
  onReview: (at?: ReviewAt) => void;
}) {
  const closeRef = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (!steps) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseSteps();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [steps, onCloseSteps]);

  if (!r.job) return null;

  if (steps) {
    return (
      <section aria-labelledby="ai-steps-title" className="flex min-h-0 flex-1 flex-col">
        <header className="flex shrink-0 items-start gap-4 border-b border-solid border-border px-[var(--spacing-9)] py-6">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 id="ai-steps-title" className="text-sm font-semibold text-text-primary">
              Steps and costs
            </h2>
            <p className="text-sm text-text-tertiary">{stepsSummaryOf(r)}</p>
          </div>
          <IconButton
            ref={closeRef}
            size="sm"
            aria-label="Close steps and costs"
            icon={<Icon icon={Cancel01Icon} />}
            onClick={onCloseSteps}
          />
        </header>
        <div className="ds-scroll min-h-0 flex-1 overflow-y-auto px-[var(--spacing-9)] py-8 [scrollbar-gutter:stable] [@media(pointer:fine)]:pr-[var(--spacing-5)]">
          <StepsBody r={r} />
        </div>
      </section>
    );
  }

  const many = r.products.length > 1;
  const product = r.products.find((p) => p.id === productId) ?? r.products[0];
  if (!product) return null;
  return (
    // The DS bar in a gutter of its own, as in the conversation; with a mouse or trackpad each block's right inset
    // gives those 8 px back, so its words sit 18 px off both edges.
    <div className="ds-scroll relative min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable] [@media(pointer:fine)]:[&>*]:pr-[var(--spacing-5)]">
      <ProductBlocks r={r} product={product} onTab={onTab} onReview={onReview} variant="rail" many={many} />
    </div>
  );
}

/** The dev flow's Ready to explore and Downloads, then Issues and Versions — in the rail, or under the product. */
export function ProductBlocks({
  r,
  product,
  onTab,
  onReview,
  variant,
  many,
}: {
  r: Run;
  product: Run["products"][number];
  onTab: (tab: TabKey) => void;
  onReview: (at?: ReviewAt) => void;
  variant: "rail" | "page";
  many: boolean;
}) {
  const job = r.job;
  const files = React.useMemo(
    () => (job && product.booked ? fileRowsOf(job, product.booked, product.openQuestions > 0) : []),
    [job, product.booked, product.openQuestions],
  );
  const issues = r.issues.filter((row) => row.productId === product.id);
  // Only issues still waiting mark a file ("1 issue"); fixed or kept ones don't. One entry per open issue.
  const review = issues
    .filter((i) => i.state === "open")
    .map((i) => i.piece)
    .filter((k): k is NonNullable<typeof k> => !!k);
  const versions = versionsOf(r.run, product.id);
  return (
    <>
      <ReadyToExplore
        product={product}
        version={r.run?.current[product.id]}
        built={(r.run?.versions ?? []).some((v) => v.productId === product.id)}
        onTab={onTab}
        variant={variant}
      />
      <Downloads rows={files} review={review} variant={variant} />
      <Issues rows={issues} variant={variant} state={r.stage === "done" ? "passed" : "checking"} onReview={(key) => onReview({ key })} />
      <Versions versions={versions} current={r.run?.current[product.id]} many={many} variant={variant} onRestore={(v) => r.restore(v)} />
    </>
  );
}
