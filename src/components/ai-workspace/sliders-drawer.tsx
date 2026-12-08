"use client";

// The sliders at the header's end (D1, the dev screen's icon): one DS Drawer with what the agent view keeps out of
// the way — the issues the checks found (Show it brings its explanation into view in the conversation), the
// versions each change kept (Restore · Free), and Steps and costs: each step, how long, what it cost. A dot on the
// sliders while a question or an issue waits.

import * as React from "react";
import { Drawer } from "@/components/ideeza";
import { versionsOf } from "@/lib/ai-run/store";
import { Issues, Versions } from "./review-blocks";
import { StepsBody, stepsSummaryOf } from "./steps-drawer";
import type { Run } from "./use-run";

export function SlidersDrawer({
  r,
  productId,
  open,
  onClose,
  onIssue,
}: {
  r: Run;
  /** "all" or a product id: Issues and Versions are the product in view's. */
  productId: string;
  open: boolean;
  onClose: () => void;
  /** An issue's Review: its explanation in the conversation. */
  onIssue: (key: string) => void;
}) {
  if (!r.job) return null;
  const product = r.products.find((p) => p.id === productId) ?? (r.products.length === 1 ? r.products[0] : null);
  const issues = product ? r.issues.filter((i) => i.productId === product.id) : r.issues;
  const versions = product ? versionsOf(r.run, product.id) : [];
  return (
    <Drawer open={open} onClose={onClose} title="Steps and costs" description={stepsSummaryOf(r)} width={480} bodyClassName="flex flex-col gap-6">
      {/* The rail's own blocks, without their side gutter: the drawer has its own. */}
      <div className="-mx-[var(--spacing-9)] flex flex-col">
        <Issues
          rows={issues}
          variant="rail"
          state={r.stage === "done" ? "passed" : "checking"}
          onReview={(key) => {
            onClose();
            onIssue(key);
          }}
        />
        {product && (
          <Versions
            versions={versions}
            current={r.run?.current[product.id]}
            many={r.products.length > 1}
            variant="rail"
            onRestore={(v) => r.restore(v)}
          />
        )}
      </div>
      <StepsBody r={r} />
    </Drawer>
  );
}

/** The sliders' dot: a question or an issue waits on the maker. */
export function waitsOnYou(r: Run): boolean {
  return r.open.length + r.openIssues.length > 0;
}
