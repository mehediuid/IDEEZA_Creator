"use client";

// The run screen's sheets (phone AI flow, Screens 6, 7): the Decision sheet that walks everything waiting, one item a
// view, product by product (D15); Versions with Restore; Steps and costs. Every popup is the kit's M09 sheet or M12
// menu. The conversation (and a change's price) is on the run screen itself (conversation.tsx; round 3, P10).

import * as React from "react";
import { AlertCircleIcon, ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Radio } from "@/components/ideeza";
import type { Need } from "@/components/ai-workspace/needs";
import type { Run } from "@/components/ai-workspace/use-run";
import { PIECE_NAME, builtInOf, costLines, waitedOf } from "@/lib/ai-run/status";
import type { BuildItemKind } from "@/lib/create/history";
import { versionsOf, type TabKey } from "@/lib/ai-run/store";
import { cn } from "@/lib/utils";
import { T } from "../../type";
import { Sheet } from "../../kit/sheet";
import { Chevron } from "../../kit/list";
import { useToast } from "../../kit/toast";
import { creditsWords, listWords, splitProblem, waitingOf } from "./words";

const CARD = "flex w-full items-start gap-6 rounded-xl border-[length:var(--border-width-1)] border-solid px-8 py-7 text-left outline-none focus-visible:ring-2 focus-visible:ring-border-focus min-h-[48px]";
const ROW = "flex min-h-[48px] w-full items-center gap-6 py-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-border-focus";

const clock = (at: number) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** A question asked about the one product there is: its name is already the run's, so "Use Wall adapter (12 V · 2 A)
 *  for Voice-Controlled Desk Lamp?" reads "Use Wall adapter (12 V · 2 A)?" (audit M5). */
export function askOf(text: string, productName: string): string {
  const tail = ` for ${productName}?`;
  return productName && text.endsWith(tail) ? `${text.slice(0, -tail.length)}?` : text;
}

/** What Fix it redoes and keeps, as the tabs name the pieces. Assembly is a step, not a piece, so it is never named
 *  (audit M14). */
function fixWords(redoes: readonly BuildItemKind[], keeps: readonly BuildItemKind[]): string {
  const names = (ks: readonly BuildItemKind[]) => ks.filter((k) => k !== "assembly").map((k) => PIECE_NAME[k]);
  const redo = names(redoes);
  const keep = names(keeps);
  if (!redo.length) return "";
  return ` Fix it redoes the ${listWords(redo)}${keep.length ? ` and keeps the ${listWords(keep)}` : ""}.`;
}

// ─────────────────────────── the Decision sheet (Screen 6) ───────────────────────────

export function DecisionSheet({
  r,
  open,
  start,
  onClose,
  onFocus,
  onOpenPiece,
  onBuy,
}: {
  r: Run;
  open: boolean;
  /** The item to open on (from a row, a notice, the bottom bar); else the first. */
  start: string | null;
  onClose: () => void;
  onFocus: (productId: string) => void;
  onOpenPiece: (productId: string, piece: TabKey) => void;
  /** A priced answer the credits can't cover: Buy credits for that much in all (nothing ran, the item still waits). */
  onBuy: (need: number) => void;
}) {
  const toast = useToast();
  const { needs } = waitingOf(r);
  const [at, setAt] = React.useState<string | null>(start);
  const [view, setView] = React.useState<"main" | "why" | "others" | "more">("main");
  const [other, setOther] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- each opening starts on the item it was opened for
    setAt(start);
    setView("main");
  }, [open, start]);
  const i = Math.max(0, needs.findIndex((n) => n.key === at));
  const need: Need | undefined = needs[i];
  const productId = need?.productId;
  React.useEffect(() => {
    if (open && productId) onFocus(productId);
  }, [open, productId, onFocus]);

  // After an answer: the next item (the one after this, else the first left); none left closes. The conversation says
  // what was answered, once (audit H2: no toast saying it again).
  const next = () => {
    const left = needs.filter((n) => n.key !== need?.key);
    setView("main");
    setOther(null);
    if (!left.length) {
      onClose();
      return;
    }
    setAt((left[i] ?? left[0]).key);
  };
  /** A priced answer: runs and moves on, or, short of credits, offers Buy credits and stays where it is. */
  const paid = (credits: number, go: () => boolean) => {
    if ((r.creditsReady && r.balance < credits) || !go()) {
      onBuy(credits);
      return;
    }
    next();
  };

  if (!need) return <Sheet open={open && false} onClose={onClose} title="Needs you" />;
  // The title names what waits ("Power"); "1 of n" only with more than one waiting, the product only with several
  // products (audit M5: never "1 of 1 · Power · Voice-Controlled Desk Lamp" on two lines).
  const many = r.products.length > 1;
  const head = [
    needs.length > 1 ? `${i + 1} of ${needs.length}` : null,
    need.kind === "question" ? need.q.topic : need.row.place,
    many ? (need.kind === "question" ? need.q.productName : need.row.productName) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  if (need.kind === "question") {
    const q = need.q;
    const chosen = q.others.find((o) => o.id === other) ?? null;
    const actions =
      view === "others" ? (
        <>
          <Button size="lg" disabled={!chosen} onClick={() => chosen && paid(chosen.credits, () => r.pickOther(q.id, chosen.id))}>
            Use this part{chosen ? ` · ${creditsWords(chosen.credits)}` : ""}
          </Button>
          <Button hierarchy="secondary" size="lg" onClick={() => setView("main")}>
            Back
          </Button>
        </>
      ) : (
        <>
          <Button size="lg" onClick={() => (r.keepSuggested(q.id), next())}>
            Use this part
          </Button>
          {q.others.length > 0 && (
            <Button hierarchy="secondary" size="lg" onClick={() => setView("others")}>
              Pick another part
            </Button>
          )}
        </>
      );
    return (
      <Sheet open={open} onClose={onClose} title={head} actions={actions}>
        <p className={cn(T.body, "text-text-primary")}>{many ? q.text : askOf(q.text, q.productName)}</p>
        {view !== "others" ? (
          <>
            {/* The recommended part as a plain row (audit M5): the setup's word "Recommended", its price only when
                it costs more. */}
            <div className={cn(CARD, "border-border bg-bg-surface")}>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className={cn(T.body, "text-text-primary")}>{q.suggested.name}</span>
                  <span className={cn(T.meta, "text-text-brand")}>Recommended</span>
                </span>
                <span className={T.meta}>{q.suggested.detail}</span>
              </span>
              {q.suggested.credits > 0 && <span className={cn(T.meta, "shrink-0 text-text-primary")}>+{creditsWords(q.suggested.credits)}</span>}
            </div>
            <button type="button" aria-expanded={view === "why"} onClick={() => setView((v) => (v === "why" ? "main" : "why"))} className={ROW}>
              <span className={cn(T.body, "flex-1 text-text-brand")}>Why this one?</span>
              <Icon icon={ArrowDown01Icon} size={18} className={cn("text-[color:var(--color-icon-default)] transition-transform duration-fast", view === "why" && "rotate-180")} />
            </button>
            {view === "why" && <p className={T.body}>{q.reason}</p>}
          </>
        ) : (
          <div role="radiogroup" aria-label="Another part" className="flex flex-col gap-4">
            {q.others.map((o) => (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={other === o.id}
                onClick={() => setOther(o.id)}
                className={cn(CARD, other === o.id ? "border-border-brand bg-bg-brand-subtle" : "border-border bg-bg-surface")}
              >
                <Radio checked={other === o.id} decorative className="mt-1 shrink-0" />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className={cn(T.body, "text-text-primary")}>{o.name}</span>
                  <span className={T.meta}>{o.detail}</span>
                </span>
                {o.credits > 0 && <span className={cn(T.meta, "shrink-0 text-text-primary")}>+{creditsWords(o.credits)}</span>}
              </button>
            ))}
          </div>
        )}
      </Sheet>
    );
  }

  const row = need.row;
  const plan = r.issueFix(row);
  const { head: headline, rest } = splitProblem(row.problem);
  const keep = () => {
    r.keepIssue(row.key);
    toast({ title: row.notRun ? "Noted." : "Kept as it is.", lead: "success" });
    next();
  };
  const actions = plan ? (
    <>
      <Button size="lg" onClick={() => paid(plan.credits, () => r.fixIssue(row.key))}>
        Fix it · {creditsWords(plan.credits)}
      </Button>
      <Button hierarchy="secondary" size="lg" onClick={keep}>
        Keep it as is
      </Button>
    </>
  ) : row.notRun && row.piece === "pcb" ? (
    <>
      <Button size="lg" onClick={keep}>
        Got it
      </Button>
      <Button hierarchy="secondary" size="lg" onClick={() => onOpenPiece(row.productId, "pcb")}>
        Open the PCB
      </Button>
    </>
  ) : (
    <Button size="lg" onClick={keep}>
      Got it
    </Button>
  );
  return (
    <Sheet open={open} onClose={onClose} title={head} actions={actions}>
      {row.piece && (
        <button type="button" onClick={() => onOpenPiece(row.productId, row.piece as TabKey)} className={ROW}>
          <Icon icon={AlertCircleIcon} size={20} className="shrink-0 text-[color:var(--color-icon-warning)]" />
          <span className={cn(T.body, "flex-1 text-text-primary")}>{row.place}</span>
          <Chevron />
        </button>
      )}
      <p className={cn(T.body, "text-text-primary")}>{headline}</p>
      {rest && (
        <p className={T.body}>
          <span className={cn(view !== "more" && "line-clamp-2")}>{rest}</span>{" "}
          <button type="button" aria-expanded={view === "more"} onClick={() => setView((v) => (v === "more" ? "main" : "more"))} className="font-medium text-text-brand underline outline-none focus-visible:ring-2 focus-visible:ring-border-focus">
            {view === "more" ? "Less" : "More"}
          </button>
        </p>
      )}
      <p className={T.body}>
        {row.todo}
        {plan && fixWords(plan.redoes, plan.keeps)}
      </p>
    </Sheet>
  );
}

// ─────────────────────────── Versions ───────────────────────────

export function VersionsSheet({ r, open, productId, onClose }: { r: Run; open: boolean; productId: string; onClose: () => void }) {
  const toast = useToast();
  const vs = [...versionsOf(r.run, productId)].sort((a, b) => b.n - a.n);
  const current = r.run?.current[productId] ?? 1;
  return (
    <Sheet open={open} onClose={onClose} title="Versions" description="Restoring uses no credits.">
      <ul className="flex flex-col divide-y divide-border-subtle">
        {vs.map((v) => (
          <li key={v.n} className="flex min-h-[64px] items-center gap-6 py-4">
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex items-center gap-3">
                <span className={cn(T.body, "text-text-primary")}>Version {v.n}</span>
                {v.n === current && <span className={cn(T.meta, "text-text-brand")}>Current</span>}
              </span>
              <span className={cn(T.meta, "truncate")}>
                {v.label} · {clock(v.at)}
              </span>
            </span>
            {v.n !== current && (
              <Button
                hierarchy="secondary"
                size="lg"
                onClick={() => {
                  r.restore(v);
                  toast({ title: `Back on Version ${v.n}`, lead: "success" });
                }}
              >
                Restore
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

// ─────────────────────────── Steps and costs ───────────────────────────

export function StepsSheet({ r, open, onClose }: { r: Run; open: boolean; onClose: () => void }) {
  const { lines, spent } = costLines(r.run, r.job);
  const built = builtInOf(r.job, r.run);
  const waited = waitedOf(r.run);
  // One product: its name is the run's, so a row says only the step ("PCB", not "Voice-Controlled Desk Lamp · PCB");
  // several keep it (audit M15).
  const many = r.products.length > 1;
  const labelOf = (label: string) => {
    if (many || label.startsWith("Change · ")) return label;
    const at = label.lastIndexOf(" · ");
    return at >= 0 ? label.slice(at + 3) : label;
  };
  return (
    <Sheet open={open} onClose={onClose} title="Steps and costs" description={[`${creditsWords(spent)} spent`, built, waited].filter(Boolean).join(" · ")}>
      <ul className="flex flex-col divide-y divide-border-subtle">
        {lines.map((l, n) => (
          <li key={n} className="flex min-h-[48px] items-center gap-6 py-4">
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className={cn(T.body, "text-text-primary")}>{labelOf(l.label)}</span>
              {l.note && <span className={T.meta}>{l.note}</span>}
            </span>
            <span className={cn(T.body, "shrink-0 tabular-nums text-text-primary")}>{l.credits ? creditsWords(l.credits) : "No credits"}</span>
          </li>
        ))}
      </ul>
      {r.issues.length > 0 && (
        <p className={T.meta}>
          {r.issues.length} {r.issues.length === 1 ? "note" : "notes"} from the checks · {r.openIssues.length} waiting
        </p>
      )}
    </Sheet>
  );
}
