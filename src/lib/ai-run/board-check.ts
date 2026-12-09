// The board's own design check in the run (owner 2026-12-08). IDEEZA AI's PCB tab runs the PCB software's DRC on the
// board in view and keeps what it found per product (AiRun.boardChecks); here that result answers the build's "Design
// rule checks have not run" line: passed, the line goes; problems, they are the Board's issue. Kept apart from
// status.ts, with type imports only, so the node tests load it as it is.

import type { Issue } from "../create/confidence";
import type { AiRun, BoardCheck } from "./store";

/** The board's design check that answers for the version on screen, or null when it hasn't run on it. */
export function boardCheckOf(run: AiRun | null | undefined, productId: string): BoardCheck | null {
  const check = run?.boardChecks?.[productId];
  return check && check.v === (run?.current[productId] ?? 1) ? check : null;
}

/** What the "has not run" line says after its headline now that the build draws a routed board. */
export const BOARD_NOT_RUN = " — it runs on the routed board when you open the PCB.";

/** A product's checks with its board's own design check in place of the "has not run" line. Until it runs, the line
 *  says where it runs. */
export function withBoardCheck(issues: Issue[], check: BoardCheck | null): Issue[] {
  return issues.flatMap((i): Issue[] => {
    if (!(i.notRun && i.group === "design-rule")) return [i];
    if (!check) return [{ ...i, text: i.text.split(" — ")[0] + BOARD_NOT_RUN }];
    if (!check.problems.length) return [];
    const n = check.problems.length;
    const more = n > 1 ? `, and ${n - 1} more` : "";
    return [
      {
        group: "design-rule",
        text: `The design check found ${n === 1 ? "a problem" : `${n} problems`} on the board — ${check.problems[0]}${more}.`,
      },
    ];
  });
}
