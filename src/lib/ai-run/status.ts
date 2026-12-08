// The AI workspace's words and numbers, worked out from the chat, the build
// and the run record — pure, so every surface says the same thing and the
// tests can hold it (owner 2026-12-03, the 26-point list).
//
//   • one status for the whole run, the weakest first (#14):
//     Needs you → Didn't finish → Building → Needs review → Checked
//   • each product's own line while it builds (#8)
//   • the power question IDEEZA AI asks for each electronic product (#6, #7)
//   • what a change redoes, keeps and costs, before it runs (#16)
//   • the issues in plain words: product · place · problem · what to do (#17)
//   • what was spent, piece by piece (#3)

import {
  productsOf,
  statusOf,
  type BuildItem,
  type BuildItemKind,
  type BuildJob,
  type BuildProduct,
  type ChatSession,
} from "@/lib/create/history";
import { checkBuild, type Issue } from "@/lib/create/confidence";
import { BATTERIES, batteryOf, USB_BUDGET_MA } from "@/lib/spec/batteries";
import { pieceCost, type PieceQuality } from "@/lib/create/pieces";
import type { BatteryKey } from "@/lib/spec/types";
import {
  openQuestions,
  type AiRun,
  type PartOption,
  type PickedPartTag,
  type ReplyTo,
  type RunChange,
  type RunQuestion,
  type TabKey,
  type ThinkStep,
} from "./store";
import { boardCheckOf, withBoardCheck } from "./board-check";
import { answersKey, askedOf, liveRoundsOf, pendingOf, roundsOf } from "@/lib/create/questions";

/** The pieces in the header tabs' order (D2: Schematic · PCB · 3D Module · BOM · Firmware), then Assembly, which has no
 *  tab: one order on every list of pieces (owner 2026-12-09, "Yes, fix them": the tabs and the build card listed the
 *  same pieces in two orders on one screen). */
export const PIECE_ORDER: BuildItemKind[] = ["wiring", "pcb", "3d", "parts", "code", "assembly"];

/** One name per piece (#19), the dev flow's names: the same on the tab, the
 *  conversation, Ready to explore and the cost list. */
export const PIECE_NAME: Record<BuildItemKind, string> = {
  // Named as the editors name them (owner 2026-12-06: "Board" → PCB, "3D" → 3D Module).
  // BOM and Firmware as the header's tabs name them (owner 2026-12-09: the same name everywhere).
  "3d": "3D Module",
  pcb: "PCB",
  code: "Firmware",
  wiring: "Schematic",
  assembly: "Assembly",
  parts: "BOM",
};

/** A piece's name inside a sentence: "the schematic", "the PCB", "the 3D Module" (an initialism or a name with a
 *  number keeps its capitals). */
export function pieceInSentence(k: BuildItemKind): string {
  const n = PIECE_NAME[k];
  if (/\d/.test(n)) return n;
  return n === n.toUpperCase() ? n : n.toLowerCase();
}

/** The product's tab row: the dev flow's Model · Schematic · Board · Picture, in its order,
 *  then Code and Parts, which it had no tab for (#19). Always named. */
export const TABS: { key: TabKey; label: string }[] = [
  { key: "3d", label: "3D Module" },
  { key: "wiring", label: "Schematic" },
  { key: "pcb", label: "PCB" },
  { key: "concept", label: "Concept" },
  { key: "code", label: "Code" },
  { key: "parts", label: "Parts" },
];

/** A build's pieces as the header tabs list them (Schematic · PCB · 3D Module · Concept · BOM · Firmware), then Assembly:
 *  the product cards and the conversation's build card list them so (owner 2026-12-09: one order with the tabs; was
 *  the dev flow's Concept · 3D Module · BOM · Schematic · PCB · Firmware · Assembly). */
export const STEP_ORDER: ("concept" | BuildItemKind)[] = ["wiring", "pcb", "3d", "concept", "parts", "code", "assembly"];

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// ---- a product's own line (#8) ----

export type ProductPhase = "reading" | "drawing" | "queued" | "building" | "ready" | "failed" | "concept-failed";

export type ProductLine = {
  phase: ProductPhase;
  /** "Building the Board · 2 of 6 ready" */
  text: string;
  done: number;
  total: number;
  /** 0–100 over the pieces this product is getting. */
  progress: number;
};

/** The pieces this product is really getting (left-out ones aside). */
export function bookedItems(items: BuildItem[]): BuildItem[] {
  return items.filter((i) => i.status !== "skipped");
}

export function productLine(input: {
  concept: "pending" | "ready" | "failed" | "none";
  items: BuildItem[] | null;
  jobQueued?: boolean;
}): ProductLine {
  const { concept, items } = input;
  if (!items) {
    if (concept === "failed") return { phase: "concept-failed", text: "The picture didn't come out", done: 0, total: 0, progress: 0 };
    if (concept === "pending") return { phase: "drawing", text: "Drawing the concept picture", done: 0, total: 0, progress: 0 };
    if (concept === "ready") return { phase: "building", text: "Getting the build ready", done: 0, total: 0, progress: 0 };
    return { phase: "reading", text: "Reading your idea", done: 0, total: 0, progress: 0 };
  }
  const booked = bookedItems(items);
  const total = booked.length;
  const done = booked.filter((i) => i.status === "ready").length;
  const progress = total ? Math.round(booked.reduce((s, i) => s + (i.status === "ready" ? 100 : i.progress), 0) / total) : 0;
  const failed = booked.filter((i) => i.status === "failed");
  if (failed.length) {
    return { phase: "failed", text: `${failed.map((i) => PIECE_NAME[i.kind]).join(", ")} didn't finish`, done, total, progress };
  }
  if (done === total) return { phase: "ready", text: "Ready", done, total, progress: 100 };
  if (input.jobQueued) return { phase: "queued", text: "Waiting for the build before it to finish", done, total, progress };
  // The pieces are built side by side, so no one of them is "the" piece being built (review 2026-12-06).
  return {
    phase: "building",
    text: `Building · ${done} of ${total} pieces ready`,
    done,
    total,
    progress,
  };
}

// ---- the one status (#14) ----

export type HeadlineTone = "needs" | "error" | "busy" | "review" | "ok";
export type Headline = { tone: HeadlineTone; text: string };

export function headlineOf(input: {
  /** The idea is still being read, or the maker is choosing what to draw. */
  stage: "reading" | "choosing" | "drawing" | "building" | "done";
  open: RunQuestion[];
  /** Products whose pieces failed, with what failed. */
  failed: string[];
  /** The line of the product being built, when one product; else a count. */
  building?: string;
  /** A change still drawing its new look (the pieces are redone after it). */
  changing?: string;
  /** Issues still waiting for the maker. */
  issues: number;
  /** Issues the maker went through and kept as they are. */
  reviewed?: number;
}): Headline {
  const { open } = input;
  if (open.length) {
    // Short (owner 2026-12-05): the count, with the tone's mark; the question itself is in the run.
    return { tone: "needs", text: open.length === 1 ? "1 question" : `${open.length} questions` };
  }
  if (input.stage === "choosing") return { tone: "needs", text: "Choose what to draw" };
  if (input.changing) return { tone: "busy", text: input.changing };
  // ONE short status (#14): one product says what didn't finish ("PCB didn't finish",
  // "Lamp: the picture didn't come out"); several say how many — each card and rail line names its own.
  if (input.failed.length === 1) return { tone: "error", text: input.failed[0] };
  if (input.failed.length > 1) return { tone: "error", text: `${input.failed.length} products didn't finish` };
  if (input.stage === "reading") return { tone: "busy", text: "Reading your idea" };
  if (input.stage === "drawing") return { tone: "busy", text: "Drawing the concept" };
  if (input.stage === "building") return { tone: "busy", text: input.building ?? "Building" };
  if (input.issues) return { tone: "review", text: `Ready · ${plural(input.issues, "issue")}` };
  if (input.reviewed) return { tone: "ok", text: `Ready · ${plural(input.reviewed, "issue")} reviewed` };
  // "Checked" only with no issue at all: a check that hasn't run is an issue (open, or reviewed with Got it).
  return { tone: "ok", text: "Ready · Checked" };
}

/** A run's one name (review 2026-12-06: History called the lamp by its idea, the workspace by its product),
 *  the same in its header, the header's run menu and History: the project it was saved to; else its one
 *  product's name; else (several products, or nothing built yet) the idea's title. */
export function runNameOf(f: { chatTitle?: string; job?: BuildJob | null; savedName?: string }): string {
  const many = (f.job?.companions?.length ?? 0) > 0;
  return f.savedName || (f.job && !many ? f.job.title : "") || f.chatTitle || "Untitled idea";
}

/** Saved to a project yet? Only a finished build can be: before that the question doesn't arise. */
export function runUnsaved(job: BuildJob | null): boolean {
  return !!job && statusOf(job) === "ready" && !job.projectId;
}

/** A run's one status where it is listed (History, S1 + #7 #14): the question
 *  first, then how its build stands — or, before the build, how its drawing
 *  stands. Null when there is nothing to say yet. */
export function runStatusOf(run: AiRun | null, job: BuildJob | null, chat?: ChatSession | null): Headline | null {
  const open = openQuestions(run);
  if (open.length) {
    const asked = headlineOf({ stage: "done", open, failed: [], issues: 0 });
    // A built run says its issues beside its question (review 2026-12-06: "1 question" hid them).
    const issues = job && statusOf(job) === "ready" ? issueRows(job, run).filter((i) => i.state === "open").length : 0;
    return issues ? { ...asked, text: `${asked.text} · ${plural(issues, "issue")}` } : asked;
  }
  if (!job) {
    const setup = chat?.turns.find((t) => t.role === "setup");
    // IDEEZA AI's questions before it draws (owner 2026-12-08): the run waits in Draft, nothing charged.
    if (setup?.role === "setup" && setup.status === "asking" && setup.brief && !run?.brief?.startedAt) {
      // In rounds: "Ready to start" once the plan was made for the answers there are now.
      const answers = run?.brief?.answers ?? {};
      const rounds = liveRoundsOf(roundsOf(setup.brief, run?.brief?.rounds), answers);
      if (askedOf(rounds).length > 0)
        return { tone: "needs", text: run?.brief?.planned === answersKey(answers) && !pendingOf(rounds, answers).length ? "Ready to start" : "Waiting for your answers" };
    }
    if (setup?.role === "setup" && setup.status === "asking" && setup.companions.length > 0) {
      return headlineOf({ stage: "choosing", open: [], failed: [], issues: 0 });
    }
    // Each product's latest drawing: one still drawing, or one that didn't come out.
    const latest = new Map<string, string>();
    for (const t of chat?.turns ?? []) if (t.role === "assistant") latest.set(t.companionOf ?? "primary", t.status);
    const states = [...latest.values()];
    if (states.includes("pending")) return { tone: "busy", text: "Drawing the concept" };
    const failed = states.filter((st) => st === "failed").length;
    if (failed) return { tone: "error", text: failed === 1 ? "The picture didn't come out" : `${failed} pictures didn't come out` };
    return null;
  }
  const st = statusOf(job);
  if (st === "failed" || st === "partial") return { tone: "error", text: "Didn't finish" };
  if (st !== "ready") return { tone: "busy", text: "Building" };
  const rows = issueRows(job, run);
  return headlineOf({
    stage: "done",
    open: [],
    failed: [],
    issues: rows.filter((i) => i.state === "open").length,
    reviewed: rows.filter((i) => i.state === "kept").length,
  });
}

// ---- the power question (#6, #7) ----

/** What changing the power redoes: the board and everything wired to it. The
 *  3D model and the code stay as they are. */
export const POWER_REDOES: BuildItemKind[] = ["parts", "pcb", "wiring", "assembly"];
export const POWER_KEEPS: BuildItemKind[] = ["3d", "code"];

export function redoCost(kinds: BuildItemKind[], quality: PieceQuality): number {
  return kinds.reduce((s, k) => s + pieceCost(k, { quality, optimize: false }), 0);
}

export function powerDetail(key: BatteryKey): string {
  const b = batteryOf(key);
  if (key === "none") return `USB cable · up to ${USB_BUDGET_MA} mA`;
  if (key === "adapter") return "Plugs into the wall · 12 V";
  return `${b.volts} V · ${b.mAh.toLocaleString("en-GB")} mAh`;
}

export function powerLabel(key: BatteryKey): string {
  return batteryOf(key).label;
}

/** Up to two other ways to power it that give the current it draws, closest in size first. */
export function powerOptions(current: BatteryKey, drawMa: number, quality: PieceQuality): PartOption[] {
  const cost = redoCost(POWER_REDOES, quality);
  const now = batteryOf(current);
  return BATTERIES.filter((b) => b.key !== current && b.key !== "adapter" && b.maxMa >= drawMa)
    .sort((a, b) => Math.abs(a.mAh - now.mAh) - Math.abs(b.mAh - now.mAh))
    .slice(0, 2)
    .map((b) => ({ id: b.key, name: b.label, detail: powerDetail(b.key), credits: cost }));
}

/** The question for one product, or null for a product with no electronics. */
export function powerQuestion(product: BuildProduct, quality: PieceQuality, now: number): RunQuestion | null {
  const spec = product.spec;
  if (!spec || spec.kind !== "electronic") return null;
  const key = spec.battery;
  const name = product.title || product.name;
  const reason =
    key === "none"
      ? `The parts draw about ${spec.drawMa} mA, which a USB cable gives without a battery.`
      : key === "adapter"
        ? `The parts draw about ${spec.drawMa} mA, more than a small battery gives for long.`
        : `It gives the ${spec.drawMa} mA the parts draw${spec.runtimeH ? `, for about ${Math.round(spec.runtimeH)} h on a charge` : ""}, and it fits inside the case.`;
  return {
    id: `q_power_${product.id}`,
    productId: product.id,
    productName: name,
    topic: "Power",
    text: `Use ${powerLabel(key)} for ${name}?`,
    reason,
    waits: "Ordering the board waits for your answer. Everything else carries on.",
    suggested: { id: key, name: powerLabel(key), detail: powerDetail(key), credits: 0 },
    others: powerOptions(key, spec.drawMa, quality),
    status: "open",
    askedAt: now,
  };
}

// ---- changes from the composer (#16) ----

export type ChangeKind = "power" | "look" | "board" | "code";

const LOOK =
  /\b(colou?r|black|white|red|blue|green|matte|glossy|shape|round|square|slim|thin|thick|bigger|smaller|wider|narrower|taller|shorter|longer|size|height|width|material|wood|metal|plastic|look|style|case|enclosure|shade|cover|lid|body|stand|base|handle|curved?|flat)\b/i;
const POWER = /\b(battery|power|usb|charge|charging|mah|li-?po|18650|runtime)\b/i;
const BOARD = /\b(sensor|button|led|screen|display|board|pcb|chip|port|radio|wi-?fi|bluetooth|ble|speaker|motor|part)\b/i;

/** What a typed change touches, read from its words. */
export function changeKindOf(text: string): ChangeKind {
  if (POWER.test(text)) return "power";
  if (LOOK.test(text)) return "look";
  if (BOARD.test(text)) return "board";
  return "code";
}

export const CHANGE_REDOES: Record<ChangeKind, BuildItemKind[]> = {
  power: POWER_REDOES,
  look: ["3d", "assembly"],
  board: ["parts", "pcb", "wiring", "code", "assembly"],
  code: ["code"],
};

export function keepsOf(redoes: BuildItemKind[], booked: BuildItemKind[]): BuildItemKind[] {
  return PIECE_ORDER.filter((k) => booked.includes(k) && !redoes.includes(k));
}

/** What a change touches when it is about a part picked in the 3D model: the case is its look, the power
 *  parts are its power, anything else is the board's — or the code, when the words are only about behaviour. */
export function changeKindFor(text: string, part?: Pick<PickedPartTag, "system"> | null): ChangeKind {
  const kind = changeKindOf(text);
  if (!part) return kind;
  if (part.system === "enclosure") return "look";
  if (part.system === "power") return "power";
  return kind === "code" ? "code" : "board";
}

const pieceList = (kinds: BuildItemKind[]) => {
  const n = kinds.map((k) => pieceInSentence(k));
  return n.length <= 1 ? n.join("") : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`;
};

const TOUCHES: Record<ChangeKind, string> = {
  look: "The case, and how the board and parts sit in it",
  power: "The battery, the power circuit and everything wired to it",
  board: "The parts on the board and how they're wired",
  code: "The firmware only: no part or board changes",
};

/** How IDEEZA AI works a change out before it says the price (owner 2026-12-06: "it thinks, checks the part
 *  or the 3D model, then tells me what it costs"): read the ask, find the part (or look over the 3D model),
 *  see what it touches, what to redo, the price. Each step with what it found; a few seconds in all. */
export function thinkingOf(f: {
  ask: string;
  productName: string;
  kind: ChangeKind;
  part?: PickedPartTag | null;
  /** How many parts the product's model has, and its size, when there is no picked part. */
  modelParts: number;
  modelSize?: string;
  redoes: BuildItemKind[];
  keeps: BuildItemKind[];
  drawing: boolean;
  credits: number;
  qualityLabel: string;
}): ThinkStep[] {
  const { part } = f;
  const about = part ? `${part.name} (${part.ref}) on ${f.productName}` : f.productName;
  const what = f.kind === "look" ? "its look" : f.kind === "power" ? "its power" : f.kind === "board" ? "its electronics" : "its code";
  const redo = `${f.drawing ? "Draw the new look, then redo" : "Redo"} the ${pieceList(f.redoes) || "nothing"}`;
  return [
    {
      text: "Reading what you asked",
      detail: part?.finding ? `A fix for “${part.name}” on ${f.productName}` : part ? `A change to ${about}` : `A change to ${what} on ${about}`,
      ms: 900,
    },
    part?.finding
      ? { text: `Finding ${part.ref} on the PCB`, detail: part.name, ms: 1400 }
      : part
      ? {
          text: `Finding ${part.name} ${part.from === "schematic" ? "on the schematic" : part.from === "pcb" ? "on the PCB" : "in the 3D model"}`,
          detail: [part.ref, part.size, part.material].filter(Boolean).join(" · "),
          ms: 1400,
        }
      : {
          text: `Looking over the 3D model of ${f.productName}`,
          detail: [`${f.modelParts} ${f.modelParts === 1 ? "part" : "parts"}`, f.modelSize].filter(Boolean).join(" · "),
          ms: 1400,
        },
    {
      text: "Checking what it touches",
      detail: part?.finding ? `${part.ref} and the copper round it` : part && f.kind === "board" ? `${part.name} and the board it sits on` : TOUCHES[f.kind],
      ms: 1300,
    },
    { text: "Working out what to redo", detail: f.keeps.length ? `${redo} · keep the ${pieceList(f.keeps)}` : redo, ms: 1100 },
    {
      text: "Working out the price",
      detail: `${f.credits} ${f.credits === 1 ? "credit" : "credits"} at ${f.qualityLabel} quality`,
      ms: 800,
    },
  ];
}

/** What IDEEZA AI says once it has worked a change out: what it will do, what stays, and that nothing is
 *  charged until the maker says go. */
export function planWordsOf(c: Pick<RunChange, "productName" | "redoes" | "keeps" | "drawing" | "target">): string {
  const part = c.target ? `${c.target.name} (${c.target.ref})` : null;
  const redo = pieceList(c.redoes);
  const first = c.drawing
    ? `I'll draw a new look for ${c.productName}${part ? ` with ${part} changed` : ""}, then redo the ${redo} from it.`
    : `I'll ${part ? `change ${part}` : "make the change"} and redo the ${redo || "pieces it touches"}.`;
  // One piece kept "stays as it is"; several "stay as they are".
  const keep = c.keeps.length ? ` The ${pieceList(c.keeps)} ${c.keeps.length === 1 ? "stays as it is" : "stay as they are"}.` : "";
  return `${first}${keep} Nothing is charged until you say go.`;
}

// ---- issues in plain words (#17) ----

export type IssueRow = {
  /** Stable while the check says the same thing: product · group · text. */
  key: string;
  productId: string;
  productName: string;
  place: string;
  problem: string;
  todo: string;
  /** Kept out of the way: which check said it. */
  technical: string;
  /** The piece whose step noted it (Steps and costs), when it belongs to one. */
  piece?: "pcb" | "assembly";
  /** What IDEEZA AI redoes to fix it (Fix it on the issue card); none for a check that hasn't run. */
  fix?: { summary: string; redoes: BuildItemKind[] };
  /** The check hasn't run yet (the board's design rules run once the PCB opens): the card offers the piece, not a fix. */
  notRun?: boolean;
  /** Open = waits for the maker (it pins above the composer and says "Needs review");
   *  fixing / fixed = a Fix it change is running / done; kept = the maker kept it as it is.
   *  A check that hasn't run yet (the board's design rules run once it is routed) is open too, until Got it:
   *  its product's card and its piece's tab show it (owner 2026-12-06, after it was taken out of the count). */
  state: IssueState;
};

export type IssueState = "open" | "fixing" | "fixed" | "kept";

/** Where an issue stands: a Fix it change for it, else kept by the maker, else open. */
export function issueStateOf(key: string, run: AiRun | null | undefined): IssueState {
  const changes = (run?.changes ?? []).filter((c) => c.issueKey === key && c.status !== "cancelled");
  const last = changes[changes.length - 1];
  if (last) return last.status === "done" ? "fixed" : "fixing";
  return run?.reviewed?.includes(key) ? "kept" : "open";
}

const PLACE: Record<Issue["group"], string> = {
  // Named as its tab (owner 2026-12-09); an answer recorded under "Board" still reads back (issueOfKey keys on the group).
  "design-rule": "PCB",
  assembly: "Assembly",
  compatibility: "Works with your other products",
};

// ---- your answer on the card, as your own message (owner 2026-12-06) ----

/** What an answer to an issue answered: its place and the check's headline (its sentence up to " — "); the product
 *  too with several products, as the card names it. */
export function issueReply(productId: string, productName: string, place: string, problem: string, several: boolean): ReplyTo {
  const head = problem.split(" — ")[0];
  return { kind: "issue", label: `${several ? `${productName} · ` : ""}${place}: ${head}`, productId };
}

/** What an answer to a question answered: its topic and the question. */
export function questionReply(q: RunQuestion, several: boolean): ReplyTo {
  return { kind: "question", label: `${several ? `${q.productName} · ` : ""}${q.topic}: ${q.text}`, productId: q.productId };
}

/** An issue's key read back ("product|group|text"): its product, its place and the check's sentence. Lets an answer
 *  recorded before answers were kept as messages still show what it answered. */
export function issueOfKey(key: string): { productId: string; place: string; problem: string } | null {
  const [productId, group, ...rest] = key.split("|");
  const place = PLACE[group as Issue["group"]];
  if (!productId || !place) return null;
  return { productId, place, problem: rest.join("|") };
}

function todoOf(issue: Issue): string {
  if (issue.notRun && issue.group === "design-rule") return "Open the PCB: the design check runs there on the board.";
  if (issue.notRun) return "Nothing to do now. This check runs later.";
  if (issue.group === "design-rule") return "IDEEZA AI can redo the board to fix it.";
  if (issue.group === "assembly") {
    return /brown out/.test(issue.text)
      ? "IDEEZA AI can change the power to fix it, or you can ask for another change."
      : "IDEEZA AI can redo the 3D model and assembly to fit, or you can ask for another change.";
  }
  return "IDEEZA AI can make the two products match.";
}

/** What Fix it redoes: the power and everything wired to it, the case around the board, or the board. */
function fixOf(issue: Issue): IssueRow["fix"] {
  if (issue.notRun) return undefined;
  if (issue.group === "assembly") {
    return /brown out/.test(issue.text)
      ? { summary: "Fix the power", redoes: POWER_REDOES }
      : { summary: "Make it fit its size", redoes: ["3d", "assembly"] };
  }
  if (issue.group === "compatibility") return { summary: "Make it match your other products", redoes: CHANGE_REDOES.board };
  return { summary: "Fix the board", redoes: CHANGE_REDOES.board };
}

export function issueRows(job: BuildJob | null, run?: AiRun | null): IssueRow[] {
  if (!job) return [];
  const products = productsOf(job);
  const conf = checkBuild(job, products);
  return conf.byProduct.flatMap((p) =>
    withBoardCheck(p.issues, boardCheckOf(run, p.productId)).map((i) => {
      // A "has not run" line keeps the key it was answered under, whatever it now says.
      const said = i.notRun && i.group === "design-rule" ? p.issues.find((x) => x.notRun && x.group === "design-rule")?.text : null;
      const key = `${p.productId}|${i.group}|${said ?? i.text}`;
      const fix = fixOf(i);
      return {
        key,
        productId: p.productId,
        productName: p.productName,
        place: PLACE[i.group],
        problem: i.text,
        todo: todoOf(i),
        technical: `${i.group === "design-rule" ? "Design-rule check" : i.group === "assembly" ? "Assembly check" : "Compatibility check"}${i.notRun ? " · not run yet" : " · ran"}`,
        ...(i.group === "design-rule" ? { piece: "pcb" as const } : i.group === "assembly" ? { piece: "assembly" as const } : null),
        ...(fix ? { fix } : null),
        ...(i.notRun ? { notRun: true } : null),
        state: issueStateOf(key, run),
      };
    }),
  );
}

// ---- money (#1, #3) ----

export type CostLine = { label: string; credits: number; productId?: string; note?: string };

/** Everything this run has cost, line by line, and the total. Status messages
 *  and answering with the suggested part are free, and say so. */
export function costLines(run: AiRun | null, job: BuildJob | null): { lines: CostLine[]; spent: number } {
  const lines: CostLine[] = [];
  if (job) {
    const charged = job.creditsCharged && !job.creditsRefunded;
    for (const p of productsOf(job)) {
      for (const k of PIECE_ORDER) {
        const it = p.items.find((i) => i.kind === k);
        if (!it || it.status === "skipped") continue;
        const credits = pieceCost(k, { quality: it.quality ?? "medium", optimize: it.optimize === true });
        lines.push({
          label: `${p.title || p.name} · ${PIECE_NAME[k]}`,
          credits: charged ? credits : 0,
          productId: p.id,
          note: charged ? undefined : "not taken",
        });
      }
    }
  }
  for (const c of run?.changes ?? []) {
    if (c.status === "running" || c.status === "done")
      lines.push({ label: `Change · ${c.summary}`, credits: c.credits, productId: c.productId });
  }
  return { lines, spent: lines.reduce((s, l) => s + l.credits, 0) };
}

/** A length of time in plain words: "12 min", "5 h", "2 days". */
function spanWords(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return plural(min, "min", "min");
  const h = Math.round(min / 60);
  if (h < 48) return plural(h, "h", "h");
  return plural(Math.round(h / 24), "day");
}

/** How long the first build took (#3): "Built in 38 min". Measured to when every product's first version was
 *  ready, so a later change never stretches it, and it stays said while a change runs (review 2026-12-06). */
export function builtInOf(job: BuildJob | null, run?: AiRun | null): string | null {
  if (!job?.startedAt) return null;
  const firsts = (run?.versions ?? []).filter((v) => v.n === 1).map((v) => v.at);
  const end = firsts.length ? Math.max(...firsts) : job.endedAt;
  if (!end || end < job.startedAt) return null;
  return `Built in ${spanWords(end - job.startedAt)}`;
}

/** How long the run waited for the maker's answers: the longest a question stayed open (#3). Said in Steps
 *  and costs only — in the header it read as blame and kept growing (review 2026-12-06). */
export function waitedOf(run: AiRun | null | undefined, now = Date.now()): string | null {
  const waited = Math.max(0, ...(run?.questions ?? []).map((q) => (q.answeredAt ?? now) - q.askedAt));
  return waited >= 60_000 ? `waited ${spanWords(waited)} for your answer` : null;
}
