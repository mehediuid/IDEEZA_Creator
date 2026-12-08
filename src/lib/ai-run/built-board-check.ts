// The board's design check, run as soon as a build has drawn it (owner 2026-12-09, "Yes, fix them": "Design rule checks
// have not run" told a finished build it had an issue, five times over, until the maker opened the PCB). The same check
// the PCB tab runs (part-bar.tsx useBoardCheck → design-check.ts designCheckListOf) on the same board: the document the
// build seeds, over the PCB software's own defaults, so opening the PCB later says the same thing (and says nothing new).
// Pure, relative imports only (node:test).

import type { BuildJob, BuildProduct } from "../create/history";
import { seedPlanOf } from "../manual/build-load";
import { designCheckListOf } from "../pcb/design-check";
import type { EqualLengthRule, NetClassRule, PadPairRule, PcbDrcConfig } from "../pcb/drc";
import {
  DEFAULT_DIFF_PAIRS,
  DEFAULT_EQUAL_LENGTH_GROUPS,
  DEFAULT_NET_CLASSES,
  DEFAULT_PAD_PAIRS,
  type CanvasObject,
  type DiffPair,
} from "../pcb/types";

type BoardDoc = {
  objects?: CanvasObject[];
  pcbBoard?: { width: number; height: number };
  pcbDrcConfig?: PcbDrcConfig | null;
  pcbDiffPairs?: DiffPair[];
  pcbNetClasses?: NetClassRule[];
  pcbEqualLength?: EqualLengthRule[];
  pcbPadPairs?: PadPairRule[];
};

/** What the design check finds on the board a build drew for this product and version — the findings' titles, as the
 *  PCB tab reports them — or null when the build drew no board (no PCB yet, or no part on a board). */
export function builtBoardProblems(job: BuildJob, product: BuildProduct, version: number): string[] | null {
  const doc = seedPlanOf(job, product, version).docs.pcb as BoardDoc | undefined;
  if (!doc?.pcbBoard || !doc.objects?.some((o) => o.scope === "pcb")) return null;
  const check = designCheckListOf({
    objects: doc.objects,
    pcbBoard: doc.pcbBoard,
    pcbDrcConfig: doc.pcbDrcConfig,
    pcbDiffPairs: doc.pcbDiffPairs ?? DEFAULT_DIFF_PAIRS,
    pcbNetClasses: doc.pcbNetClasses ?? DEFAULT_NET_CLASSES,
    pcbEqualLength: doc.pcbEqualLength ?? DEFAULT_EQUAL_LENGTH_GROUPS,
    pcbPadPairs: doc.pcbPadPairs ?? DEFAULT_PAD_PAIRS,
  });
  return check.problems.map((r) => r.title);
}
