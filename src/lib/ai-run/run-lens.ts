// The engine's real word functions for the run notices and the run pill (notices.ts takes them as a `RunLens`, so its
// node tests can hand in their own: status.ts reads the create store, which the tests can't load).

import { statusOf } from "@/lib/create/history";
import { DRAW_FAIL, DRAW_FAIL_ANY } from "@/components/ai-workspace/drawing-card";
import { issueRows, PIECE_NAME, productLine, runNameOf, runStatusOf } from "./status";
import type { RunLens } from "./notices";

export function runLensWith(savedNameOf?: RunLens["savedNameOf"]): RunLens {
  return {
    statusOf,
    runStatusOf,
    runNameOf,
    issueRows,
    productLine,
    pieceName: PIECE_NAME,
    drawFail: (reason) => (reason ? DRAW_FAIL[reason] : DRAW_FAIL_ANY),
    savedNameOf,
  };
}
