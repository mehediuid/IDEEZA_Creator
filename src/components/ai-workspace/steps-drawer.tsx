"use client";

// Steps and costs (#3, #21): opened from the status line's named link, never
// from an unlabeled icon. Each product's steps in the build log's own rows
// (PipelineRow, its state and what it cost as a credit badge), each change,
// what was free, and the total — in the panel's DS drawer.

import * as React from "react";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Drawer } from "@/components/ideeza";
import { CreditBadge } from "@/components/credits/credit-badge";
import { EntryGlyph } from "@/components/create/chat-rail";
import { PipelineRow } from "@/components/create/build-rail";
import { isLeftOut } from "@/lib/create/pieces";
import { productsOf } from "@/lib/create/history";
import { builtInOf, costLines, PIECE_NAME, PIECE_ORDER, waitedOf } from "@/lib/ai-run/status";
import type { Run } from "./use-run";
import { issuesWords } from "./needs";

const credits = (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "credit" : "credits"}`;

/** The line under the title: how long it took, how long it waited for your answers, the money. */
export function stepsSummaryOf(r: Run): string {
  const { spent } = costLines(r.run, r.job);
  // What this idea has spent in all; your balance is in the account menu (owner 2026-12-05). The wait is said
  // here only (review 2026-12-06: in the header it read as blame and kept growing).
  return [builtInOf(r.job, r.run), waitedOf(r.run), `${credits(spent)} spent`].filter(Boolean).join(" · ");
}

/** Without the right rail: the DS drawer. With it, the rail shows `StepsBody` in its place. */
export function StepsDrawer({ r, open, onClose }: { r: Run; open: boolean; onClose: () => void }) {
  if (!r.job) return null;
  return (
    <Drawer open={open} onClose={onClose} title="Steps and costs" description={stepsSummaryOf(r)} width={480}>
      <StepsBody r={r} />
    </Drawer>
  );
}

/** Under a step: "1 issue · Show it", each note in plain words with its check folded.
 *  Once every note was fixed or kept, the step says "Reviewed". */
function StepNotes({ notes }: { notes: Run["issues"] }) {
  const n = notes.length;
  const open = notes.filter((note) => note.state === "open").length;
  const waiting = open > 0;
  return (
    <li className="px-3 pb-2">
      <details className="group pl-[calc(var(--spacing-7)+var(--spacing-4))]">
        <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-md text-sm outline-none focus-visible:ring-2 focus-visible:ring-border-focus [&::-webkit-details-marker]:hidden">
          <span className={waiting ? "text-text-warning" : "text-text-secondary"}>
            {waiting ? issuesWords(open) : "Reviewed"}
          </span>
          <span className="text-text-tertiary group-hover:text-text-secondary">
            ·{" "}
            <span className="group-open:hidden">
              {waiting ? (n === 1 ? "Show it" : "Show them") : n === 1 ? "Show 1 note" : `Show ${n} notes`}
            </span>
            <span className="hidden group-open:inline">
              {waiting ? (n === 1 ? "Hide it" : "Hide them") : n === 1 ? "Hide the note" : "Hide notes"}
            </span>
          </span>
          <span
            aria-hidden
            className="inline-flex text-text-tertiary transition-transform duration-normal ease-decelerate group-open:rotate-180 motion-reduce:transition-none"
          >
            <Icon icon={ArrowDown01Icon} size={14} />
          </span>
        </summary>
        <ul role="list" className="flex flex-col gap-4 pt-3">
          {notes.map((note, i) => (
            <li key={i} className="flex flex-col gap-1 text-sm">
              <p className="text-text-primary">{note.problem}</p>
              <p className="text-text-secondary">
                <span className="font-semibold text-text-primary">What to do:</span> {note.todo}
              </p>
              <p className="text-text-tertiary">{note.technical}</p>
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

/** Each product's steps with their cost, each change, what is always free, the total. */
export function StepsBody({ r }: { r: Run }) {
  if (!r.job) return null;
  const { lines, spent } = costLines(r.run, r.job);
  const products = productsOf(r.job);
  const changes = (r.run?.changes ?? []).filter((c) => c.status === "running" || c.status === "done");

  return (
    <div className="flex flex-col gap-10">
      {products.map((p) => {
        const name = p.title || p.name;
        const own = changes.filter((c) => c.productId === p.id);
        return (
          <section key={p.id} aria-label={`${name}: steps`} className="flex flex-col gap-3">
            <h3 className="text-md font-semibold text-text-primary">{name}</h3>
            <ul role="list" className="flex flex-col gap-1">
              {/* The picture comes first and is in the build's price (review 2026-12-06: it wasn't listed). */}
              <li className="flex items-center gap-4 rounded-lg px-3 py-2 text-sm text-text-secondary">
                <EntryGlyph tone="done" />
                <span className="min-w-0 flex-1">Picture</span>
                <span className="text-text-tertiary">In the build price</span>
              </li>
              {PIECE_ORDER.map((k) => {
                const item = p.items.find((i) => i.kind === k);
                if (!item || (item.status === "skipped" && !isLeftOut(item))) return null;
                const line = lines.find((l) => l.productId === p.id && l.label === `${name} · ${PIECE_NAME[k]}`);
                // What this step's check noted, folded as the dev flow's "Show n notes" (#17: plain words first).
                const notes = r.issues.filter((i) => i.productId === p.id && i.piece === k);
                return (
                  <React.Fragment key={k}>
                    <PipelineRow
                      item={item}
                      label={PIECE_NAME[k]}
                      cost={isLeftOut(item) ? undefined : <CreditBadge credits={line?.credits ?? 0} />}
                    />
                    {notes.length > 0 && <StepNotes notes={notes} />}
                  </React.Fragment>
                );
              })}
              {own.map((c) => (
                <li key={c.id} className="flex items-center gap-4 rounded-lg px-3 py-2 text-sm text-text-secondary">
                  <EntryGlyph tone={c.status === "running" ? "working" : "done"} />
                  <span className="min-w-0 flex-1">Change · {c.summary}</span>
                  <CreditBadge credits={c.credits} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <p className="border-t border-solid border-border pt-6 text-md font-semibold text-text-primary">
        Spent on this idea: {credits(spent)} · {r.balance.toLocaleString("en-GB")} left
      </p>
    </div>
  );
}
