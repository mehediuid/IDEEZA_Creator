"use client";

// The PCB's design check panel (owner 2026-12-08, on the dev team's DRC panel: "this is for the DRC check; it's
// needed"). The facts line under the board opens it at the canvas's right (zoom-frame.tsx `panel`; a drawer on a
// narrow canvas). Everything the dev panel has, in the panel's own parts and a maker's words:
//   - how it went: the design rules (the PCB software's own DRC — "No DRC violations") and the manufacturing check (its
//     "Manufacturing DFM passed."), when it ran, and Run again;
//   - a filter, "All (n)" as the dev chip: All · Problems · Passed;
//   - a card per rule or finding: its mark, its words, its state (Error, Warning, Passed) with its group and the PCB
//     software's rule id; a finding has where it is ("Footprint U1", X/Y in mm from the board's corner) with a button
//     that picks it on the board as a click would (owner 2026-12-08: "it must select it on the canvas"). No Add to chat,
//     no Ignore (owner 2026-12-08: "they aren't needed here").

import * as React from "react";
import { Alert02Icon, ArrowDown01Icon, Refresh01Icon, Tick02Icon, ZoomInAreaIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, IconButton, Menu, buttonVariants, type BadgeTone } from "@/components/ideeza";
import { placeWordsOf, type CheckRow } from "@/lib/pcb/design-check";
import { usePcbActions, usePcbState } from "@/lib/pcb/store";
import { cn } from "@/lib/utils";
import { findingShows, showFinding, useBoardCheck, useBoardCheckLink } from "./part-bar";

type Filter = "all" | "problems" | "passed";

const STATE: Record<CheckRow["state"], { label: string; tone: BadgeTone }> = {
  error: { label: "Error", tone: "error" },
  warning: { label: "Warning", tone: "warning" },
  passed: { label: "Passed", tone: "success" },
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "Checked just now", "Checked 5 min ago", "Checked at 14:05". */
function checkedWordsOf(at: number | undefined, now: number): string {
  if (!at) return "Checked just now";
  const min = Math.floor((now - at) / 60_000);
  if (min < 1) return "Checked just now";
  if (min < 60) return `Checked ${min} min ago`;
  return `Checked at ${new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
}

/** The clock the "Checked …" words read, a tick every half minute while the panel is open. */
function useNow(): number {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  return now;
}

export function DesignCheckPanel({
  productId,
  onShown,
  show,
}: {
  productId: string;
  /** A finding was shown on the board: in a drawer, which covers the board, the drawer closes. */
  onShown?: () => void;
  /** Shows a finding some other way than on the drawing in view (the PCB in 3D goes flat first, then shows it). */
  show?: (row: CheckRow) => void;
}) {
  const state = usePcbState();
  const actions = usePcbActions();
  const link = useBoardCheckLink();
  const [again, setAgain] = React.useState(0);
  const check = useBoardCheck(again);
  const [filter, setFilter] = React.useState<Filter>("all");
  const now = useNow();
  const ran = link?.checkOf(productId)?.at;
  const words = (rows: CheckRow[]) => rows.map((r) => r.title);

  // Run again works the check out anew and gives the run its result; the same result only changes when it ran.
  const runAgain = () => {
    setAgain((n) => n + 1);
    link?.report(productId, words(check.problems), true);
  };
  const rows = filter === "problems" ? check.problems : filter === "passed" ? check.passed : check.rows;
  const filters: { id: Filter; label: string; n: number }[] = [
    { id: "all", label: "All", n: check.rows.length },
    { id: "problems", label: "Problems", n: check.problems.length },
    { id: "passed", label: "Passed", n: check.passed.length },
  ];
  const shown = filters.find((f) => f.id === filter) ?? filters[0];
  const design = check.design.length;
  const making = check.manufacturing.length;
  const designErrors = check.design.some((r) => r.state === "error");

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* How it went: the design rules, the manufacturing check, when it ran. */}
      <section aria-label="How the design check went" className="flex flex-col gap-4">
        <div className="flex items-start gap-4">
          <Icon
            icon={design ? Alert02Icon : Tick02Icon}
            size={20}
            className={cn(
              "mt-px shrink-0",
              !design
                ? "text-[var(--color-icon-success)]"
                : designErrors
                  ? "text-[var(--color-icon-error)]"
                  : "text-[var(--color-icon-warning)]",
            )}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-sm font-semibold leading-sm text-text-primary">
              {design ? `Design rules: ${count(design, "problem", "problems")}` : "Design rules: no problems"}
            </p>
            <p className="text-xs leading-xs text-text-secondary">
              {making ? `Manufacturing check: ${count(making, "problem", "problems")}.` : "Manufacturing check passed."}
            </p>
            <p className="text-xs leading-xs text-text-tertiary">
              {checkedWordsOf(ran, now)} · {count(check.rules, "rule", "rules")}
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          hierarchy="secondary"
          className="self-start"
          iconLeading={<Icon icon={Refresh01Icon} size={16} />}
          onClick={runAgain}
        >
          Run again
        </Button>
      </section>

      {/* The filter, as the dev panel's "All (45)" chip. */}
      <Menu
        label="Show in the design check"
        items={filters.map((f) => ({
          id: f.id,
          label: `${f.label} (${f.n})`,
          selected: f.id === filter,
          onSelect: () => setFilter(f.id),
        }))}
        trigger={(t) => (
          <button type="button" {...t} className={cn(buttonVariants({ hierarchy: "secondary", size: "sm" }), "self-start")}>
            {shown.label} ({shown.n})
            <Icon icon={ArrowDown01Icon} size={14} />
          </button>
        )}
      />

      {rows.length === 0 ? (
        <p className="text-xs leading-xs text-text-tertiary">
          {filter === "problems" ? "Nothing to fix: every rule passed." : "Nothing here."}
        </p>
      ) : (
        <ul aria-label={`${shown.label} in the design check`} className="flex flex-col gap-4">
          {rows.map((row) => {
            const st = STATE[row.state];
            return (
              <li key={row.key} className="flex flex-col gap-4 rounded-lg border border-solid border-border p-6">
                <div className="flex items-start gap-4">
                  <Icon
                    icon={row.state === "passed" ? Tick02Icon : Alert02Icon}
                    size={16}
                    className={cn(
                      "mt-px shrink-0",
                      row.state === "passed"
                        ? "text-[var(--color-icon-success)]"
                        : row.state === "error"
                          ? "text-[var(--color-icon-error)]"
                          : "text-[var(--color-icon-warning)]",
                    )}
                  />
                  <p className="min-w-0 flex-1 text-sm leading-sm text-text-primary">{row.title}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={st.tone}>{st.label}</Badge>
                  <span className="text-xs leading-xs text-text-tertiary">{row.category}</span>
                  <code className="rounded-sm bg-bg-subtle px-2 font-[family-name:var(--font-family-mono)] text-xs leading-xs text-text-secondary">
                    {row.rule}
                  </code>
                </div>
                {row.state === "passed" ? (
                  row.detail && <p className="text-xs leading-xs text-text-secondary">{row.detail}</p>
                ) : (
                  /* Where it is, and a way to pick it there. */
                  <div className="flex items-center gap-4 rounded-md bg-bg-subtle py-2 pl-6 pr-2">
                    <div className="flex min-w-0 flex-1 flex-col">
                      <p className="truncate text-xs leading-xs text-text-primary">{row.place ?? "On the board"}</p>
                      {row.at && (
                        <p className="truncate font-[family-name:var(--font-family-mono)] text-xs leading-xs text-text-tertiary">
                          {placeWordsOf(row.at)}
                        </p>
                      )}
                    </div>
                    {findingShows(row) && (
                      <IconButton
                        size="sm"
                        hierarchy="ghost"
                        aria-label={`Select it on the board: ${row.title}`}
                        icon={<Icon icon={ZoomInAreaIcon} />}
                        onClick={() => {
                          onShown?.();
                          if (show) show(row);
                          else showFinding(row, state.objects, actions);
                        }}
                      />
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
