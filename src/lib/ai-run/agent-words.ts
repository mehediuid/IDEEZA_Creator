// The AI workspace as the dev team's agent screen (owner 2026-12-06, plan
// XqoVdZmhUGQ1WyYCR3PZRk, every default D1–D12): the conversation is typed,
// not clicked. What the maker types is read here — a go-ahead, a no, an answer
// to the question waiting, a fix or a keep for an issue, "continue" after a
// Stop, "try again" — and anything else is a change to work out and price.
//
// Pure — no imports — so the node:test harness can load it.

/** What a message typed in the composer means, given what is waiting on the maker. */
export type ReplyIntent =
  | { kind: "go" }
  | { kind: "cancel" }
  | { kind: "keepSuggested" }
  | { kind: "pickOther"; id: string }
  | { kind: "fixIssue" }
  | { kind: "keepIssue" }
  | { kind: "resume" }
  | { kind: "retry" }
  | { kind: "change" };

export type ReplyContext = {
  /** A change is priced and waits for the go-ahead (D6). */
  proposed: boolean;
  /** The question waiting on the product in view: its suggested part and the others, by name. */
  question: { suggested: string; options: { id: string; name: string }[] } | null;
  /** The issue waiting on the product in view (the piece tagged in the box first): can Fix it redo something? */
  issue: { fixable: boolean } | null;
  /** The build was stopped (D8). */
  paused: boolean;
  /** A piece or the picture didn't come out. */
  failed: boolean;
};

/** Lower case, punctuation gone, one space: "Do waht you think is best!" → "do waht you think is best". */
export function normWords(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9×.\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const YES =
  /^(y|go|go on|go ahead|yes|yes please|yep|yeah|yup|ok|okay|ok go|sure|do it|do that|start|start it|proceed|confirm|sounds good|please do|lets go|lets do it|agreed)$/;
const BEST =
  /\b(best|recommend(ed|ation)?|suggest(ed|ion)?|you decide|your call|whatever you think|what you think|up to you|fine by me|go with (it|that|yours))\b/;
const NO = /^(n|no|nope|cancel|cancel it|dont|do not|not now|never mind|nevermind|forget it|skip it|no thanks)$/;
const FIX = /^(please )?(fix|fix it|fix that|fix this|fix the issue|fix them|repair it)( please)?$/;
const KEEP =
  /^(keep|keep it|keep it as is|keep it as it is|keep as is|leave it|leave it as is|leave it as it is|got it|ok got it|ignore|ignore it|its fine|it is fine|fine as is|thats fine)$/;
const CONTINUE = /^(continue|resume|carry on|keep going|go on|start again|unpause|continue please|please continue)$/;
const RETRY = /^(try again|retry|again|try it again|redo it|draw it again)$/;

/** The option a message names: its whole name, or its first word when that word is its own (e.g. "18650"). */
function namedOption(words: string, options: { id: string; name: string }[]): string | null {
  for (const o of options) {
    const name = normWords(o.name);
    if (name && words.includes(name)) return o.id;
  }
  for (const o of options) {
    const first = normWords(o.name).split(" ")[0];
    const shared = options.some((x) => x.id !== o.id && normWords(x.name).split(" ")[0] === first);
    if (first && first.length >= 3 && !shared && words.split(" ").includes(first)) return o.id;
  }
  return null;
}

/** Reads a typed message against what waits on the maker: the go-ahead or no for a priced change first, then the
 *  question, then the issue, then a Stop or a failed piece; anything else is a change request. */
export function replyIntentOf(text: string, ctx: ReplyContext): ReplyIntent {
  const w = normWords(text);
  if (!w) return { kind: "change" };
  if (ctx.paused && (CONTINUE.test(w) || (!ctx.proposed && YES.test(w)))) return { kind: "resume" };
  if (ctx.proposed) {
    if (YES.test(w) || BEST.test(w)) return { kind: "go" };
    if (NO.test(w)) return { kind: "cancel" };
  }
  if (ctx.question) {
    const picked = namedOption(w, ctx.question.options);
    if (picked) return { kind: "pickOther", id: picked };
    if (YES.test(w) || BEST.test(w) || KEEP.test(w) || w.includes(normWords(ctx.question.suggested))) return { kind: "keepSuggested" };
  }
  if (ctx.issue) {
    if (FIX.test(w)) return ctx.issue.fixable ? { kind: "fixIssue" } : { kind: "keepIssue" };
    if (KEEP.test(w) || NO.test(w)) return { kind: "keepIssue" };
    if (YES.test(w) && ctx.issue.fixable) return { kind: "fixIssue" };
  }
  if (ctx.failed && RETRY.test(w)) return { kind: "retry" };
  return { kind: "change" };
}

/** A sentence with **bold** words, as the agent's prose marks its key words: the runs, in order. */
export function boldRuns(text: string): { text: string; bold: boolean }[] {
  const out: { text: string; bold: boolean }[] = [];
  text.split("**").forEach((part, i) => {
    if (part) out.push({ text: part, bold: i % 2 === 1 });
  });
  return out;
}

/** A tool call's name for each piece's step, as the dev screen writes them ("route_board(Lamp)"). */
export const STEP_CALL: Record<string, string> = {
  concept: "draw_picture",
  "3d": "start_3d",
  parts: "pick_parts",
  wiring: "draw_schematic",
  pcb: "route_board",
  code: "write_firmware",
  assembly: "fit_assembly",
};

/** A call's arguments cut to fit one line: long text ends in "…". */
export function callArgs(text: string, max = 48): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}
