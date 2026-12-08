// The PCB view's design check as a list (owner 2026-12-08, on the dev team's DRC panel: "this is for the DRC check;
// it's needed"). Every rule the PCB software's own DRC ran on the board — passed, or each thing it found with where it
// is — and a manufacturing check of the board against a standard two-layer fab's minimums (the dev panel's "DFM").
// Pure, so the panel, the facts line under the board and the tests read the same rows.

import type { CanvasObject, DiffPair, ErcIssue } from "./types";
import {
  defaultPcbDrcConfig,
  designCheckOf,
  PX_PER_MM,
  type EqualLengthRule,
  type NetClassRule,
  type PadPairRule,
  type PcbDrcConfig,
} from "./drc";
import { problemWordsOf } from "./part-of";

/** Where the canvas draws the board's top-left corner (pcb-canvas.tsx): a place on the board is its px less this. */
export const BOARD_AT = 60;
const MM_PER_MIL = 0.0254;

/** The minimums a standard two-layer fab builds to (mm): the manufacturing check holds the board to them. */
export const FAB = { drill: 0.3, ring: 0.13, track: 0.127, edge: 0.2 } as const;

export type CheckCategory =
  | "Design rules"
  | "Connections"
  | "Net classes"
  | "Differential pairs"
  | "Length groups"
  | "Pad pairs"
  | "Manufacturing";

export type CheckState = "error" | "warning" | "passed";

export type CheckRow = {
  key: string;
  /** The PCB software's own rule id ("clearance", "disconnect", "physics", "dfm-edge"…). */
  rule: string;
  category: CheckCategory;
  state: CheckState;
  /** A finding in a maker's words, or a passed rule's name. */
  title: string;
  /** A passed rule: what it held the board to. */
  detail?: string;
  /** A finding: what it is about ("Footprint U1", "Net DIN") and where, mm from the board's top-left corner. */
  place?: string;
  at?: { x: number; y: number };
  /** A finding's part, to pick it; a net in pieces, to light it. */
  partId?: string;
  net?: string;
  issue?: ErcIssue;
};

export type BoardCheck = {
  rows: CheckRow[];
  /** What the check counts: its findings less the ones the maker ignored — the design rules' (the DRC), then the
   *  manufacturing check's. */
  design: CheckRow[];
  manufacturing: CheckRow[];
  problems: CheckRow[];
  /** Findings the maker chose to ignore: listed, never counted. */
  ignored: CheckRow[];
  passed: CheckRow[];
  /** How many rules ran on this board. */
  rules: number;
};

type CheckInput = {
  objects: CanvasObject[];
  pcbBoard: { width: number; height: number };
  pcbDrcConfig?: PcbDrcConfig | null;
  pcbDiffPairs: DiffPair[];
  pcbNetClasses: NetClassRule[];
  pcbEqualLength: EqualLengthRule[];
  pcbPadPairs: PadPairRule[];
};

const mm2 = (n: number) => n.toFixed(2);
const issueAt = (i: { x?: number; y?: number }) =>
  i.x != null && i.y != null ? { x: (i.x - BOARD_AT) / PX_PER_MM, y: (i.y - BOARD_AT) / PX_PER_MM } : undefined;

// ── the manufacturing check ───────────────────────────────────────────────────

type LandPad = { n: number; x: number; y: number; w: number; h: number; drill?: number };

/** The board against a standard fab's minimums: holes, the copper ring round each plated hole, track width, and copper
 *  kept inside the board's edge. Findings carry their own words (`title`) and the measured numbers (`detail`). */
export function manufacturingCheckOf(objects: CanvasObject[], board: { width: number; height: number }): ErcIssue[] {
  const out: ErcIssue[] = [];
  const pcb = objects.filter((o) => o.scope === "pcb");
  const edgePx = FAB.edge * PX_PER_MM;
  const inside = (x: number, y: number, r: number) =>
    Math.min(x - BOARD_AT, BOARD_AT + board.width - x, y - BOARD_AT, BOARD_AT + board.height - y) - r;
  for (const o of pcb) {
    if (o.kind === "track") {
      const w = (o.width ?? 10) * MM_PER_MIL;
      if (w < FAB.track - 1e-6) {
        out.push({ severity: "error", rule: "dfm-track", title: `A track is thinner than ${FAB.track} mm`, detail: `${o.net ?? "track"} ${w.toFixed(3)} mm`, x: o.x, y: o.y, ids: [o.id] });
      }
      const r = (w * PX_PER_MM) / 2;
      for (const [x, y] of [[o.x, o.y], [o.endX ?? o.x, o.endY ?? o.y]] as const) {
        if (inside(x, y, r) < edgePx - 1e-6) {
          out.push({ severity: "error", rule: "dfm-edge", title: `A track runs closer than ${FAB.edge} mm to the board's edge`, detail: `${o.net ?? "track"} at ${mm2((x - BOARD_AT) / PX_PER_MM)}, ${mm2((y - BOARD_AT) / PX_PER_MM)} mm`, x, y, ids: [o.id] });
          break;
        }
      }
    } else if (o.kind === "via") {
      const outer = (o.width ?? 24) * MM_PER_MIL;
      const hole = (o.drill ?? 12) * MM_PER_MIL;
      if (hole < FAB.drill - 1e-6) {
        out.push({ severity: "error", rule: "dfm-drill", title: `A via's hole is smaller than ${FAB.drill} mm`, detail: `via hole ${hole.toFixed(3)} mm`, x: o.x, y: o.y, ids: [o.id] });
      }
      if ((outer - hole) / 2 < FAB.ring - 1e-6) {
        out.push({ severity: "error", rule: "dfm-ring", title: `A via's copper ring is under ${FAB.ring} mm`, detail: `ring ${((outer - hole) / 2).toFixed(3)} mm`, x: o.x, y: o.y, ids: [o.id] });
      }
      if (inside(o.x, o.y, (outer * PX_PER_MM) / 2) < edgePx - 1e-6) {
        out.push({ severity: "error", rule: "dfm-edge", title: `A via sits closer than ${FAB.edge} mm to the board's edge`, detail: `via at ${mm2((o.x - BOARD_AT) / PX_PER_MM)}, ${mm2((o.y - BOARD_AT) / PX_PER_MM)} mm`, x: o.x, y: o.y, ids: [o.id] });
      }
    } else {
      const land = (o.props as { land?: { pads?: LandPad[] } } | undefined)?.land;
      for (const p of land?.pads ?? []) {
        if (!p.drill) continue;
        const hole = p.drill / PX_PER_MM;
        const ref = o.text ?? "a part";
        if (hole < FAB.drill - 1e-6) {
          out.push({ severity: "error", rule: "dfm-drill", title: `A hole in ${ref} is smaller than ${FAB.drill} mm`, detail: `${ref} pad ${p.n} hole ${hole.toFixed(3)} mm`, x: o.x, y: o.y, ids: [o.id] });
        }
        const ring = (Math.min(p.w, p.h) - p.drill) / 2 / PX_PER_MM;
        if (ring < FAB.ring - 1e-6) {
          out.push({ severity: "error", rule: "dfm-ring", title: `${ref} pad ${p.n} has under ${FAB.ring} mm of copper round its hole`, detail: `ring ${ring.toFixed(3)} mm`, x: o.x, y: o.y, ids: [o.id] });
        }
      }
    }
  }
  return out;
}

// ── every rule, passed or with what it found ──────────────────────────────────

type Ctx = { cfg: PcbDrcConfig; nets: Set<string>; input: CheckInput };
type RuleDef = {
  key: string;
  rule: string;
  category: CheckCategory;
  title: string;
  detail: (c: Ctx) => string;
  owns: (i: ErcIssue) => boolean;
  /** Shown only where it applies (a length group, a pad pair or a differential pair on this board). */
  when?: (c: Ctx) => boolean;
};

const trackGap = (cfg: PcbDrcConfig) => {
  const v = cfg.clearance[0]?.values[0];
  return typeof v === "number" ? v : 0.152;
};

const RULES: RuleDef[] = [
  { key: "clearance", rule: "clearance", category: "Design rules", title: "Copper clearance", detail: (c) => `Copper on different nets keeps at least ${trackGap(c.cfg)} mm apart.`, owns: (i) => i.rule === "clearance" },
  { key: "track-width", rule: "physics", category: "Design rules", title: "Track width", detail: (c) => `Tracks are ${c.cfg.physics.trackWidthMin}–${c.cfg.physics.trackWidthMax} mm wide.`, owns: (i) => i.rule === "physics" && i.title === "Track width" },
  { key: "via-size", rule: "physics", category: "Design rules", title: "Via size", detail: (c) => `Vias are at least ${c.cfg.physics.viaOuterMin} mm across, with holes at least ${c.cfg.physics.viaInnerMin} mm.`, owns: (i) => i.rule === "physics" && i.title === "Via size" },
  { key: "net-length", rule: "physics", category: "Design rules", title: "Net length", detail: (c) => `Signal nets run at most ${c.cfg.physics.netLengthMax} mm; ground and supply nets may run longer.`, owns: (i) => i.rule === "physics" && i.title === "Net length" },
  { key: "disconnect", rule: "disconnect", category: "Connections", title: "Every net joined", detail: () => "Each net is one joined piece of copper.", owns: (i) => i.rule === "disconnect" },
  { key: "free-copper", rule: "free-copper", category: "Connections", title: "No loose copper", detail: () => "Every piece of copper belongs to a net.", owns: (i) => i.rule === "free-copper" },
  { key: "net-class", rule: "netClass", category: "Net classes", title: "Net classes", detail: () => "Tracks and vias keep their net class's width and via size.", owns: (i) => i.rule === "netClass" },
  {
    key: "diff-pair",
    rule: "diff-pair",
    category: "Differential pairs",
    title: "Differential pairs",
    detail: (c) => `Each pair's two tracks stay within ${c.cfg.diffPairSkewMax} mm of the same length.`,
    owns: (i) => i.rule === "diff-pair",
    when: (c) => c.input.pcbDiffPairs.some((p) => c.nets.has(p.netA) && c.nets.has(p.netB)),
  },
  // A length group or a pad pair counts only where the board has its nets or parts (the editor's sample DDR group and
  // pad pair stay out of a board that has none).
  { key: "equal-length", rule: "equalLength", category: "Length groups", title: "Length groups", detail: () => "Nets in a length group stay within its window.", owns: (i) => i.rule === "equalLength", when: (c) => c.input.pcbEqualLength.some((g) => (g.nets ?? []).some((n) => c.nets.has(n))) },
  {
    key: "pad-pair",
    rule: "padPair",
    category: "Pad pairs",
    title: "Pad pairs",
    detail: () => "Each pad pair keeps its spacing.",
    owns: (i) => i.rule === "padPair",
    when: (c) => {
      const names = new Set(c.input.objects.filter((o) => o.scope === "pcb" && o.text).map((o) => o.text as string));
      return c.input.pcbPadPairs.some((p) => p.pads.split(/[\s,]+|-(?=[A-Za-z])/).some((n) => n && names.has(n.split(":")[0])));
    },
  },
  { key: "dfm-drill", rule: "dfm-drill", category: "Manufacturing", title: "Drill holes", detail: () => `Every hole is at least ${FAB.drill} mm.`, owns: (i) => i.rule === "dfm-drill" },
  { key: "dfm-ring", rule: "dfm-ring", category: "Manufacturing", title: "Copper round each hole", detail: () => `Each plated hole keeps at least ${FAB.ring} mm of copper round it.`, owns: (i) => i.rule === "dfm-ring" },
  { key: "dfm-track", rule: "dfm-track", category: "Manufacturing", title: "Narrowest track", detail: () => `Every track is at least ${FAB.track} mm wide.`, owns: (i) => i.rule === "dfm-track" },
  { key: "dfm-edge", rule: "dfm-edge", category: "Manufacturing", title: "Copper inside the edge", detail: () => `Tracks and vias stay at least ${FAB.edge} mm inside the board's edge.`, owns: (i) => i.rule === "dfm-edge" },
];

/** What a finding is about, in the PCB software's terms: its footprint, its net, or the copper it names. */
function placeOf(issue: ErcIssue, objects: CanvasObject[]): { place: string; partId?: string; net?: string } {
  const part = issue.ids?.map((id) => objects.find((o) => o.id === id)).find((o) => o && o.scope === "pcb" && o.kind !== "track" && o.kind !== "via");
  if (part) return { place: `Footprint ${part.text ?? part.id}`, partId: part.id };
  const d = issue.detail ?? "";
  let m: RegExpMatchArray | null;
  if (issue.rule === "disconnect" && (m = d.match(/^net (.+) has \d+ isolated sections$/))) return { place: `Net ${m[1]}`, net: m[1] };
  if (issue.title === "Net length" && (m = d.match(/^net (\S+) /))) return { place: `Net ${m[1]}`, net: m[1] };
  if (issue.title === "Track width" && (m = d.match(/^(\S+) track /))) return { place: `Track · ${m[1]}` };
  if (issue.rule === "dfm-track" || issue.rule === "dfm-edge") return { place: d.startsWith("via") ? "Via" : `Track · ${d.split(" ")[0]}` };
  if (issue.rule === "dfm-drill" || issue.rule === "dfm-ring") return { place: d.startsWith("via") || d.startsWith("ring") ? "Via" : d.split(" hole")[0] };
  const head = d.split(" — ")[0];
  return { place: head ? head[0].toUpperCase() + head.slice(1) : issue.title };
}

const stateOf = (i: ErcIssue): CheckState => (i.severity === "error" || i.severity === "fatal" ? "error" : "warning");

/** Every rule the check ran on the board: its findings, each where it is; a rule that found nothing, as passed.
 *  Findings first (errors, then warnings), then what passed, in the PCB software's own order. */
export function designCheckListOf(input: CheckInput, ignoredKeys: readonly string[] = []): BoardCheck {
  const cfg = input.pcbDrcConfig ?? defaultPcbDrcConfig();
  const pcb = input.objects.filter((o) => o.scope === "pcb");
  const nets = new Set(pcb.map((o) => o.net).filter((n): n is string => !!n));
  const ctx: Ctx = { cfg, nets, input };
  const issues = [...designCheckOf(input), ...manufacturingCheckOf(input.objects, input.pcbBoard)];
  const findings: CheckRow[] = [];
  const passed: CheckRow[] = [];
  const claimed = new Set<ErcIssue>();
  // A finding's key is what it says and where, so an ignored one stays ignored while the board stays the same; two
  // findings that read the same are told apart by their order.
  const seen = new Map<string, number>();
  const keyOf = (k: string) => {
    const n = seen.get(k) ?? 0;
    seen.set(k, n + 1);
    return n ? `${k}#${n + 1}` : k;
  };
  let rules = 0;
  for (const def of RULES) {
    const mine = issues.filter((i) => def.owns(i));
    mine.forEach((i) => claimed.add(i));
    if (mine.length || !def.when || def.when(ctx)) rules += 1;
    if (!mine.length) {
      if (!def.when || def.when(ctx)) passed.push({ key: def.key, rule: def.rule, category: def.category, state: "passed", title: def.title, detail: def.detail(ctx) });
      continue;
    }
    mine.forEach((i) => {
      const title = def.category === "Manufacturing" ? i.title : problemWordsOf(i);
      const where = placeOf(i, pcb);
      findings.push({ key: keyOf(`${def.key}:${title}:${where.place}`), rule: def.rule, category: def.category, state: stateOf(i), title, ...where, at: issueAt(i), issue: i });
    });
  }
  // A finding no rule above names (a rule the PCB software adds later) still shows, under Design rules.
  issues
    .filter((i) => !claimed.has(i))
    .forEach((i) => {
      const title = problemWordsOf(i);
      const where = placeOf(i, pcb);
      findings.push({ key: keyOf(`${i.rule ?? "drc"}:${title}:${where.place}`), rule: i.rule ?? "drc", category: "Design rules", state: stateOf(i), title, ...where, at: issueAt(i), issue: i });
    });
  findings.sort((a, b) => (a.state === b.state ? 0 : a.state === "error" ? -1 : 1));
  const skip = new Set(ignoredKeys);
  const problems = findings.filter((r) => !skip.has(r.key));
  const ignored = findings.filter((r) => skip.has(r.key));
  return {
    rows: [...problems, ...ignored, ...passed],
    design: problems.filter((r) => r.category !== "Manufacturing"),
    manufacturing: problems.filter((r) => r.category === "Manufacturing"),
    problems,
    ignored,
    passed,
    rules,
  };
}

/** A place on the board in the PCB software's words: "X 48.00, Y 23.70 mm". */
export function placeWordsOf(at: { x: number; y: number }): string {
  return `X ${mm2(at.x)}, Y ${mm2(at.y)} mm`;
}
