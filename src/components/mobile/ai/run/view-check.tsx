"use client";

// What a piece's facts line opens in the full-screen viewer (Screen 8): its check, as a plain list in a sheet.
//   · PCB — the design check the PCB tab runs (design-check.ts designCheckListOf), on the board the build drew for this
//     version (the same document built-board-check.ts reads), findings in a maker's words and what passed; the PCB
//     software's rule ids last, small, for whoever wants them. A board edited by hand on the web is checked on the web:
//     here it lists what that check reported (the run keeps it).
//   · Schematic — the electrical check's notes on the sheet.
//   · 3D Module and Assembly — the run's assembly check (fit and power), each problem with what to do and a way to it.

import * as React from "react";
import { Alert02Icon, ArrowRight01Icon, Clock01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import type { BuildJob, BuildProduct } from "@/lib/create/history";
import { seedPlanOf } from "@/lib/manual/build-load";
import { designCheckListOf, placeWordsOf, type BoardCheck, type CheckRow } from "@/lib/pcb/design-check";
import type { EqualLengthRule, NetClassRule, PadPairRule, PcbDrcConfig } from "@/lib/pcb/drc";
import {
  DEFAULT_DIFF_PAIRS,
  DEFAULT_EQUAL_LENGTH_GROUPS,
  DEFAULT_NET_CLASSES,
  DEFAULT_PAD_PAIRS,
  type CanvasObject,
  type DiffPair,
} from "@/lib/pcb/types";
import type { IssueRow } from "@/lib/ai-run/status";
import { cn } from "@/lib/utils";
import { LIST_CARD, LIST_DIVIDERS } from "../../kit/list";
import { PRESSED, PRESSED_DIM } from "../../kit/press";
import { Sheet } from "../../kit/sheet";
import { T } from "../../type";

type BoardDoc = {
  objects?: CanvasObject[];
  pcbBoard?: { width: number; height: number };
  pcbDrcConfig?: PcbDrcConfig | null;
  pcbDiffPairs?: DiffPair[];
  pcbNetClasses?: NetClassRule[];
  pcbEqualLength?: EqualLengthRule[];
  pcbPadPairs?: PadPairRule[];
};

/** The design check of the board the build drew for this product and version; null with no board drawn. */
export function boardCheckListOf(job: BuildJob, product: BuildProduct, version: number): BoardCheck | null {
  try {
    const doc = seedPlanOf(job, product, version).docs.pcb as BoardDoc | undefined;
    if (!doc?.pcbBoard || !doc.objects?.some((o) => o.scope === "pcb")) return null;
    return designCheckListOf({
      objects: doc.objects,
      pcbBoard: doc.pcbBoard,
      pcbDrcConfig: doc.pcbDrcConfig,
      pcbDiffPairs: doc.pcbDiffPairs ?? DEFAULT_DIFF_PAIRS,
      pcbNetClasses: doc.pcbNetClasses ?? DEFAULT_NET_CLASSES,
      pcbEqualLength: doc.pcbEqualLength ?? DEFAULT_EQUAL_LENGTH_GROUPS,
      pcbPadPairs: doc.pcbPadPairs ?? DEFAULT_PAD_PAIRS,
    });
  } catch {
    return null;
  }
}

/** A check's headline: its sentence up to " — " (the web's cards say it so). */
export const headOf = (row: IssueRow) => row.problem.split(" — ")[0];

const problemsWords = (n: number) => (n === 1 ? "1 problem" : `${n} problems`);

/** A mark that always has its word beside it: a tick for what passed, the warning mark for a problem, a quiet clock for
 *  a check that hasn't run (that isn't a problem). */
function Mark({ ok, notRun }: { ok: boolean; notRun?: boolean }) {
  const tone = notRun ? "text-[color:var(--color-icon-secondary)]" : ok ? "text-[color:var(--color-icon-success)]" : "text-[color:var(--color-icon-warning)]";
  return (
    <span className={cn("inline-flex shrink-0", tone)}>
      <Icon icon={notRun ? Clock01Icon : ok ? Tick02Icon : Alert02Icon} size={16} />
    </span>
  );
}

/** A check's verdict on a row of its own at the top of the viewer's foot (owner 2026-12-09: the check was glued to the
 *  numbers in one cut-off line): its mark, "Design check" and what it found, and a chevron to the full list. A plain
 *  48-pt list row with no fill (round 3 audit M6: a filled card made "no problems" the loudest thing in the foot); the
 *  warning tone only when it found something. */
export function VerdictRow({ name, problems, onOpen }: { name: string; problems: number | "not-run"; onOpen: () => void }) {
  const ok = problems === 0;
  const notRun = problems === "not-run";
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "flex min-h-[48px] w-full items-center gap-4 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-border-focus",
        PRESSED_DIM,
      )}
    >
      <Mark ok={ok} notRun={notRun} />
      <span className={cn(T.meta, "min-w-0 flex-1 truncate", ok || notRun ? "text-text-primary" : "text-text-warning")}>
        {name}: {notRun ? "not run yet" : ok ? "no problems" : problemsWords(problems)}
      </span>
      <span className="inline-flex shrink-0 text-[color:var(--color-icon-secondary)]">
        <Icon icon={ArrowRight01Icon} size={16} />
      </span>
    </button>
  );
}

function FindingRow({ row }: { row: CheckRow }) {
  return (
    <li className="flex items-start gap-4 px-6 py-5">
      <span className="pt-1">
        <Mark ok={false} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={cn(T.body, "text-text-primary")}>{row.title}</span>
        {(row.place || row.at) && <span className={T.meta}>{[row.place, row.at ? placeWordsOf(row.at) : null].filter(Boolean).join(" · ")}</span>}
        <span className={cn(T.meta, "text-text-tertiary")}>{row.state === "error" ? "Error" : "Warning"} · {row.category}</span>
      </span>
    </li>
  );
}

/** The PCB's design check. `check`: the full list; `reported`: only what the web's check said (a board edited by hand). */
export function DesignCheckSheet({
  open,
  onClose,
  check,
  reported,
}: {
  open: boolean;
  onClose: () => void;
  check: BoardCheck | null;
  reported: string[] | null;
}) {
  const problems = check ? check.problems.length : (reported?.length ?? 0);
  const rules = check ? [...new Set(check.rows.map((r) => r.rule))] : [];
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Design check"
      description={
        check
          ? `${problems === 0 ? "No problems found." : `Found ${problemsWords(problems)}.`} Checked ${check.rules} ${check.rules === 1 ? "rule" : "rules"} on the board, and its manufacturing against a standard fab.`
          : reported
            ? problems === 0
              ? "No problems found on the board as you edited it."
              : `Found ${problemsWords(problems)} on the board as you edited it.`
            : "The design check runs once the board is drawn."
      }
    >
      {check && check.problems.length > 0 && (
        <ul className={cn(LIST_CARD, LIST_DIVIDERS)}>
          {check.problems.map((r) => (
            <FindingRow key={r.key} row={r} />
          ))}
        </ul>
      )}
      {!check && reported && reported.length > 0 && (
        <ul className={cn(LIST_CARD, LIST_DIVIDERS)}>
          {reported.map((p, i) => (
            <li key={`${p}-${i}`} className="flex items-start gap-4 px-6 py-5">
              <span className="pt-1">
                <Mark ok={false} />
              </span>
              <span className={cn(T.body, "min-w-0 flex-1 text-text-primary")}>{p}</span>
            </li>
          ))}
        </ul>
      )}
      {check && check.passed.length > 0 && (
        <div className="flex flex-col gap-3">
          <h3 className={cn(T.meta, "text-text-tertiary")}>Passed · {check.passed.length}</h3>
          <ul className={cn(LIST_CARD, LIST_DIVIDERS)}>
            {check.passed.map((r) => (
              <li key={r.key} className="flex items-start gap-4 px-6 py-5">
                <span className="pt-1">
                  <Mark ok />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className={cn(T.body, "text-text-primary")}>{r.title}</span>
                  {r.detail && <span className={T.meta}>{r.detail}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {rules.length > 0 && <p className={cn(T.meta, "font-mono text-text-tertiary")}>Rules: {rules.join(" · ")}</p>}
    </Sheet>
  );
}

/** The schematic's electrical check: its notes, or none. */
export function ElectricalCheckSheet({ open, onClose, notes }: { open: boolean; onClose: () => void; notes: string[] }) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Electrical check"
      description={notes.length === 0 ? "No problems found on the schematic." : `${notes.length === 1 ? "1 note" : `${notes.length} notes`} on the schematic.`}
    >
      {notes.length > 0 && (
        <ul className={cn(LIST_CARD, LIST_DIVIDERS)}>
          {notes.map((n, i) => (
            <li key={`${n}-${i}`} className="flex items-start gap-4 px-6 py-5">
              <span className="pt-1">
                <Mark ok={false} />
              </span>
              <span className={cn(T.body, "min-w-0 flex-1 text-text-primary")}>{n}</span>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

/** The run's assembly check for this product: each open problem with what to do; a row opens it (the Decision sheet). */
export function AssemblyCheckSheet({
  open,
  onClose,
  rows,
  onIssue,
}: {
  open: boolean;
  onClose: () => void;
  rows: IssueRow[];
  onIssue: (key: string) => void;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Assembly check"
      description={
        rows.length === 0
          ? "No problems found: the parts fit the size set and the power covers what it draws."
          : `Found ${problemsWords(rows.length)}. Tap one to answer it.`
      }
    >
      {rows.length > 0 && (
        <ul className={cn(LIST_CARD, LIST_DIVIDERS)}>
          {rows.map((r) => (
            <li key={r.key}>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onIssue(r.key);
                }}
                className={cn(
                  "flex w-full items-start gap-4 px-6 py-5 text-left outline-none transition-colors duration-fast hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus",
                  PRESSED,
                )}
              >
                <span className="pt-1">
                  <Mark ok={false} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className={cn(T.body, "text-text-primary")}>{headOf(r)}</span>
                  <span className={T.meta}>{r.todo}</span>
                </span>
                <span className="inline-flex shrink-0 pt-1 text-[color:var(--color-icon-secondary)]">
                  <Icon icon={ArrowRight01Icon} size={16} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
