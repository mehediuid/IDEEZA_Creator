// IDEEZA AI asks before it draws (owner 2026-12-08, plan AyZJkdXpwW6DLcyHfkrg8s, "sob recommended"):
// "make an RC car" leaves how it is driven, its size, how it is charged and what else is on it to
// IDEEZA AI. Those change the product a lot, so they are asked before anything is drawn or charged —
// the way CLIs and AI chats ask: one question at a time, its recommendation first and already picked
// (Enter takes it), "Something else…" for your own words, Esc for "my picks for the rest". What the
// idea already says is never asked. A prompt that says enough asks nothing and starts as before (D4).
//
// Agentic, in rounds (owner 2026-12-08: "ask exactly what is needed — 2, 4 or 5; four at a time, then think
// with the answers and ask what is still needed; then show the plan"): the reading names everything it
// needs; four are asked; once they are answered IDEEZA AI thinks about them and asks the next round (what an
// answer opened, what there was no room for), or makes the plan. Nothing it would decide itself is listed.
//
// The questions come from the app's text model (/api/concept/questions); this catalog is the answer
// when the model can't be reached or replies with something unusable, matched on the idea's kind.
// Everything here is pure: the route, the workspace and the tests share it.

import { companionId, type Companion } from "./companions";

/** How a product is powered, when an option (or the idea) says it. */
export type BriefPower = "usb" | "battery" | "aa" | "wall";

export type BriefOption = {
  id: string;
  /** What the option is, short: "Handheld remote · 2.4 GHz". */
  label: string;
  /** One line on what choosing it changes in the product (size, run time, parts). */
  detail: string;
  /** How it reads in the product's description, which the picture and the parts are made from:
   *  "driven from a 2.4 GHz handheld remote". */
  brief: string;
  /** A separate product this choice brings with it: a handheld remote, a charger for spare packs. */
  adds?: { name: string; why: string };
  /** How the product is powered, for an option about power. */
  power?: BriefPower;
  /** A question this choice opens (a camera → where its picture is seen): asked after the first round. */
  then?: BriefQuestion;
  /** More words a typed answer may use for it ("big" for Large). */
  words?: string[];
};

export type BriefQuestion = {
  id: string;
  /** The tab's name, 12 characters at most: "Control". */
  header: string;
  /** The question, one short sentence: "How will you drive it?". */
  text: string;
  /** Several can be picked (extras); otherwise one. */
  multi?: boolean;
  /** 2–4 options. The first is IDEEZA AI's pick (Recommended); for `multi`, `recommended` names its picks. */
  options: BriefOption[];
  recommended?: string[];
};

/** What the idea already says: never asked, listed as "your idea". */
export type BriefFact = { header: string; value: string; adds?: BriefOption["adds"]; power?: BriefPower };

export type IdeaBrief = {
  /** What the product is, in a few words: "RC car". */
  product: string;
  known: BriefFact[];
  /** Everything IDEEZA AI needs to ask, the most important first: four are asked at a time (a round). */
  asks: BriefQuestion[];
  /** Older records only: things IDEEZA AI once chose itself and listed as "my pick". Never shown or used now (owner
   *  2026-12-08: "it asks me nothing, listing it only confuses"). */
  picks?: BriefQuestion[];
  /** Who wrote it: the app's text model, or this catalog. */
  by: "model" | "rule";
};

export type BriefAnswer = {
  /** The options picked, by id (none for "Something else…" alone, or nothing picked of several). */
  picked: string[];
  /** Your own words, from "Something else…" or the chat box when no option fits. */
  other?: string;
  /** Picked on the card, typed in the chat box, or left to IDEEZA AI (Esc, "you choose"). */
  by: "you" | "typed" | "mine";
};
export type BriefAnswers = Record<string, BriefAnswer>;

/** The questions asked so far, a round at a time: the first four from the reading, then what each thinking found
 *  still open (owner 2026-12-08: "ask four, think with the answers, ask what is still needed, then the plan"). */
export type BriefRounds = BriefQuestion[][];

/** One step of IDEEZA AI thinking about your answers, shown as it works (the change cards' own steps). */
export type BriefThink = { text: string; detail: string; ms: number };

/** Questions a round, in all, and rounds; how many a reading may name (the rest wait for the next round). */
export const MAX_PER_ROUND = 4;
export const MAX_ASKS = 12;
export const MAX_ROUNDS = 3;
export const MAX_READ = 8;
export const HEADER_MAX = 12;

// ───────────────────────────── the rounds ─────────────────────────────

/** IDEEZA AI's own pick(s) for a question. */
export function recommendedOf(q: BriefQuestion): string[] {
  if (!q.options.length) return [];
  if (!q.multi) return [q.options[0].id];
  const ids = (q.recommended ?? [q.options[0].id]).filter((id) => q.options.some((o) => o.id === id));
  return ids.length ? ids : [q.options[0].id];
}

/** The rounds asked: what the run saved, else the reading's first four. A saved value of another shape (a record from
 *  an older version, or edited by hand) is not trusted: the reading's first round is asked again. */
export function roundsOf(brief: IdeaBrief, saved?: BriefRounds | null): BriefRounds {
  const ok =
    Array.isArray(saved) &&
    saved.length > 0 &&
    saved.every((round) => Array.isArray(round) && round.every((q) => !!q && typeof q.id === "string" && Array.isArray(q.options)));
  return ok ? saved : [brief.asks.slice(0, MAX_PER_ROUND)];
}

/** The rounds without a question an answer no longer opens (the camera's live view, once the camera is off). */
export function liveRoundsOf(rounds: BriefRounds, answers: BriefAnswers): BriefRounds {
  const all = askedOf(rounds);
  const parent = new Map<string, { q: BriefQuestion; o: BriefOption }>();
  for (const q of all) for (const o of q.options) if (o.then) parent.set(o.then.id, { q, o });
  const keep = (q: BriefQuestion, depth = 0): boolean => {
    const p = parent.get(q.id);
    if (!p || depth > 4) return true;
    return !!answers[p.q.id]?.picked.includes(p.o.id) && keep(p.q, depth + 1);
  };
  return rounds.map((r) => r.filter((q) => keep(q))).filter((r, i) => i === 0 || r.length > 0);
}

/** Every question asked, round after round. */
export function askedOf(rounds: BriefRounds): BriefQuestion[] {
  return rounds.flat();
}

/** The asked questions still waiting for an answer. */
export function pendingOf(rounds: BriefRounds, answers: BriefAnswers): BriefQuestion[] {
  return askedOf(rounds).filter((q) => !answers[q.id]);
}

/** How many more IDEEZA AI may ask in a next round: four, while rounds and the whole budget allow. */
export function roomOf(rounds: BriefRounds): number {
  if (rounds.length >= MAX_ROUNDS) return 0;
  return Math.max(0, Math.min(MAX_PER_ROUND, MAX_ASKS - askedOf(rounds).length));
}

/** The answers as one key: a plan is made for one set of answers, and made again when one changes. */
export function answersKey(answers: BriefAnswers): string {
  return JSON.stringify(
    Object.keys(answers)
      .sort()
      .map((id) => [id, [...answers[id].picked].sort(), answers[id].other?.trim() ?? ""]),
  );
}

/** Every question left in the rounds takes IDEEZA AI's pick (Esc, "you choose"). */
export function withMyPicks(rounds: BriefRounds, answers: BriefAnswers): BriefAnswers {
  let next = { ...answers };
  for (const q of pendingOf(rounds, answers)) next = { ...next, [q.id]: { picked: recommendedOf(q), by: "mine" } };
  return next;
}

/** What the catalog (or a model that can't be reached) asks next: a question an answer opened (a camera → where its
 *  picture is seen), then what the reading named but there was no room for; none once rounds or the budget run out. */
export function moreByRule(brief: IdeaBrief, rounds: BriefRounds, answers: BriefAnswers): BriefQuestion[] {
  const room = roomOf(rounds);
  if (!room) return [];
  const asked = askedOf(rounds);
  const seen = new Set(asked.map((q) => q.id));
  const out: BriefQuestion[] = [];
  const add = (q: BriefQuestion) => {
    if (seen.has(q.id) || out.length >= room) return;
    seen.add(q.id);
    out.push(q);
  };
  for (const q of asked) {
    const a = answers[q.id];
    if (a) for (const o of q.options) if (a.picked.includes(o.id) && o.then) add(o.then);
  }
  for (const q of brief.asks) add(q);
  return out;
}

/** An answer in words: the options' labels, your own words, or "Nothing else" for none of several. */
export function answerWords(q: BriefQuestion, a: BriefAnswer): string {
  const labels = q.options.filter((o) => a.picked.includes(o.id)).map((o) => o.label);
  const own = a.other?.trim();
  const all = own ? [...labels, own] : labels;
  return all.length ? all.join(", ") : "Nothing else";
}

export type BriefRow = {
  key: string;
  header: string;
  value: string;
  /** Said in your idea, or your answer (Change opens it again). */
  source: "idea" | "you" | "waiting";
  /** The question it answers: Change opens it again. */
  questionId?: string;
};

/** The product's lines in the plan: what the idea says, then each answer. Nothing IDEEZA AI didn't ask. */
export function briefRowsOf(brief: IdeaBrief, rounds: BriefRounds, answers: BriefAnswers): BriefRow[] {
  const rows: BriefRow[] = brief.known.map((f, i) => ({ key: `known-${i}`, header: f.header, value: f.value, source: "idea" }));
  for (const q of askedOf(rounds)) {
    const a = answers[q.id];
    rows.push({ key: q.id, header: q.header, value: a ? answerWords(q, a) : "Waiting for your answer", source: a ? "you" : "waiting", questionId: q.id });
  }
  return rows;
}

/** Every answered option, in the order asked. */
function chosenOptions(rounds: BriefRounds, answers: BriefAnswers): BriefOption[] {
  const out: BriefOption[] = [];
  for (const q of askedOf(rounds)) {
    const a = answers[q.id];
    if (a) out.push(...q.options.filter((o) => a.picked.includes(o.id)));
  }
  return out;
}

/** The idea with the answers in it: what the picture, the parts and the code are made from. */
export function briefPromptOf(prompt: string, rounds: BriefRounds, answers: BriefAnswers): string {
  const bits: string[] = [];
  for (const q of askedOf(rounds)) {
    const a = answers[q.id];
    if (!a) continue;
    bits.push(...q.options.filter((o) => a.picked.includes(o.id)).map((o) => o.brief));
    if (a.other?.trim()) bits.push(`${q.header.toLowerCase()}: ${a.other.trim()}`);
  }
  const idea = prompt.trim().replace(/[\s.!]+$/, "");
  const said = bits.map((b) => b.trim()).filter(Boolean);
  if (!said.length) return prompt.trim();
  const words = said.join("; ");
  return `${idea}. ${words.charAt(0).toUpperCase()}${words.slice(1)}.`;
}

/** How the product is powered: your answer, else what the idea says; null when neither says. */
export function briefPowerOf(brief: IdeaBrief, rounds: BriefRounds, answers: BriefAnswers): BriefPower | null {
  // An answer to a question about power says it, whether or not the option carries its kind: the model's questions
  // often don't, and "Wall outlet" chosen before Start was asked again once built (audit H3, owner "fix both").
  for (const q of askedOf(rounds)) {
    const a = answers[q.id];
    if (!a) continue;
    for (const o of q.options) {
      if (!a.picked.includes(o.id)) continue;
      const p = o.power ?? (aboutPower(q) ? powerOfWords(`${o.label} ${o.brief}`) : null);
      if (p) return p;
    }
    if (aboutPower(q) && a.other?.trim()) {
      const p = powerOfWords(a.other);
      if (p) return p;
    }
  }
  for (const f of brief.known) {
    const p = f.power ?? (/power/i.test(f.header) ? powerOfWords(f.value) : null);
    if (p) return p;
  }
  return null;
}

/** A question about how the product gets its power. */
export function aboutPower(q: Pick<BriefQuestion, "header" | "text">): boolean {
  // Not a question about charging: "USB-C" there says how a battery charges, not that it has none.
  return /\b(power(ed)?|batter(y|ies)|energy)\b/i.test(`${q.header} ${q.text}`) && !/\bcharg/i.test(`${q.header} ${q.text}`);
}

/** How words say a product is powered: "Wall outlet" → wall, "AA batteries" → aa, "Built-in battery · USB-C" → battery,
 *  "USB-C cable" → usb; null when they don't say. */
export function powerOfWords(text: string): BriefPower | null {
  if (/\b(aaa?|alkaline)\b/i.test(text)) return "aa";
  if (/\b(wall|outlet|mains|adapter|socket|ac power)\b/i.test(text)) return "wall";
  if (/\b(batter(y|ies)|rechargeable|li-?po|lithium|cordless|portable)\b/i.test(text)) return "battery";
  if (/\busb(-?c)?\b/i.test(text)) return "usb";
  return null;
}

/** The spec's battery for an answer about power: a USB product has none, a wall one its adapter, AA cells four of
 *  them; a rechargeable battery is left to the parts, which size the pack to what they draw. */
export function batteryOfPower(power: BriefPower | null): "none" | "adapter" | "aa-4" | undefined {
  return power === "usb" ? "none" : power === "wall" ? "adapter" : power === "aa" ? "aa-4" : undefined;
}

// ───────────────────────────── thinking about the answers ─────────────────────────────

const listOf = (names: string[]) =>
  names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/** What IDEEZA AI goes through once a round is answered, step by step: your answers, what they change, and what is
 *  still open (its finding is written once it is known: `thoughtSteps`). */
export function thinkStepsOf(rounds: BriefRounds, answers: BriefAnswers): BriefThink[] {
  const last = rounds[rounds.length - 1] ?? [];
  const said = last
    .filter((q) => answers[q.id])
    .map((q) => `${q.header}: ${answerWords(q, answers[q.id])}`);
  const chosen = chosenOptions(rounds, answers);
  const adds = [...new Set(chosen.map((o) => o.adds?.name).filter((n): n is string => !!n))];
  const changes = adds.length
    ? `${listOf(adds)} ${adds.length === 1 ? "is a product" : "are products"} of ${adds.length === 1 ? "its" : "their"} own to make.`
    : (chosen.find((o) => o.detail)?.detail ?? "They fit together.");
  return [
    { text: "Reading your answers", detail: said.slice(0, 3).join(" · ") + (said.length > 3 ? ` · ${said.length - 3} more` : ""), ms: 1100 },
    { text: "Checking what they change", detail: changes, ms: 1300 },
    { text: "Working out what's still open", detail: "", ms: 1200 },
  ];
}

/** The steps with the finding of the last one: the next questions, or none. */
export function thoughtSteps(steps: BriefThink[], next: BriefQuestion[]): BriefThink[] {
  const found = next.length ? `${next.length} more to ask: ${listOf(next.map((q) => q.header))}` : "Nothing more to ask";
  return steps.map((s, i) => (i === steps.length - 1 ? { ...s, detail: found } : s));
}

/** What IDEEZA AI says when its thinking opens more questions; the count in bold. */
export function moreWords(next: BriefQuestion[]): string {
  const n = next.length === 1 ? "1 more question" : `${next.length} more questions`;
  return `Your answers leave ${next.length === 1 ? "one thing" : "a few things"} open, so I have **${n}**. Then I'll make the plan.`;
}

/** "a" or "an" before a product's name, by its first sound's letter. */
const aOf = (name: string) => `${/^[aeiou]/i.test(name.replace(/^\W+/, "")) ? "an" : "a"} ${name}`;

/** The other products of a plan after the main one: "with a Remote Controller and a Ground Station" ("" for none). */
export function withWords(names: string[], bold = false): string {
  return names.length ? `with ${listOf(names.map((n) => aOf(bold ? `**${n}**` : n)))}` : "";
}

/** What IDEEZA AI says once nothing is left to ask: the products it will make, each in bold. The plan is picked from in
 *  the card above the chat box (owner 2026-12-08): every product ticked, the main one always. */
/** The plan's ask of the maker, said while Start waits. */
const PLAN_NEXT = { several: "Untick what you don't need, then press Start.", one: "Press Start when you're ready." } as const;

export function planWords(names: string[], again: boolean): string {
  const [main, ...rest] = names;
  const what = rest.length ? `**${main}**, ${withWords(rest, true)}` : `**${main}**`;
  const next = rest.length ? PLAN_NEXT.several : PLAN_NEXT.one;
  return `${again ? "I've made the plan again with your change" : "I have everything I need"}. The plan: ${what}. ${next}`;
}

/** The plan's words once Start was pressed: its ask is done, so it isn't read as still waiting (owner 2026-12-09, "Yes,
 *  fix them": "Press Start when you're ready." stayed in the conversation long after the build). Older words too. */
export function planWordsStarted(text: string): string {
  return text.replace(` ${PLAN_NEXT.several}`, "").replace(` ${PLAN_NEXT.one}`, "");
}

// ───────────────────────── the products it makes (D5) ─────────────────────────

const GENERIC = new Set(["with", "your", "that", "this", "small", "handheld", "wireless", "separate", "product", "device", "unit"]);
/** Words that name the same kind of product: a remote is also a transmitter, a controller, a handset. */
const FAMILY: Record<string, string> = { trans: "remot", contr: "remot", joyst: "remot", hands: "remot", cradl: "charg", dock: "charg" };
const stems = (name: string) =>
  name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !GENERIC.has(w))
    .map((w) => w.slice(0, 5))
    .map((s) => FAMILY[s] ?? s);

/** Two names for the same product ("Remote controller", "Handheld remote"; "Battery charger", "Charging dock"). */
export function sameProduct(a: string, b: string): boolean {
  if (companionId(a) === companionId(b)) return true;
  const x = new Set(stems(a));
  return stems(b).some((s) => x.has(s));
}

export type AlsoMakes = Companion & { from: "answer" | "idea"; because?: string };

/** What else it makes beside the product (D5): what your answers bring (a remote for a handheld remote, a charger
 *  for swappable packs), and what the reading found the idea needs — except a product tied to an answer you didn't
 *  give (a remote, once you chose the phone app). `because` names the answer that brought it. */
export function alsoMakesOf(brief: IdeaBrief, rounds: BriefRounds, answers: BriefAnswers, offered: Companion[]): AlsoMakes[] {
  const everyAdd = [...brief.asks, ...askedOf(rounds)]
    .flatMap((q) => q.options.flatMap((o) => [o, ...(o.then ? o.then.options : [])]))
    .map((o) => o.adds?.name)
    .filter((n): n is string => !!n);
  const chosen: { adds: NonNullable<BriefOption["adds"]>; because: string }[] = [
    ...brief.known.flatMap((f) => (f.adds ? [{ adds: f.adds, because: `Your idea: ${f.value.split(" · ")[0]}` }] : [])),
  ];
  for (const q of askedOf(rounds)) {
    const a = answers[q.id];
    if (!a) continue;
    for (const o of q.options) if (a.picked.includes(o.id) && o.adds) chosen.push({ adds: o.adds, because: `You chose ${o.label.split(" · ")[0]}` });
  }
  const out: AlsoMakes[] = [];
  const add = (c: AlsoMakes) => {
    if (out.some((x) => x.id === c.id || sameProduct(x.name, c.name))) return;
    out.push(c);
  };
  for (const { adds: c, because } of chosen) {
    // The reading's own name for the same product is kept: the products' network names it so.
    const same = offered.find((o) => sameProduct(o.name, c.name));
    add(same ? { ...same, from: "answer", because } : { id: companionId(c.name), name: c.name, why: c.why, from: "answer", because });
  }
  for (const o of offered) {
    if (everyAdd.some((n) => sameProduct(n, o.name))) continue;
    add({ ...o, from: "idea" });
  }
  return out;
}

// ───────────────────────── typed answers in the chat box ─────────────────────────

const YES = /^(ok(ay)?|yes|yep|yeah|sure|fine|go|next|sounds good|recommended|that one|your pick|use (it|that|this))[.!]*$/i;
const ALL_MINE = /\b(you (choose|pick|decide)|your picks|use (your|my) picks|skip( them| all| the rest)?|whatever|(i )?don'?t (care|mind)|up to you|surprise me)\b/i;
const STOP = new Set([
  "the", "and", "with", "one", "for", "its", "about", "make", "want", "like", "please", "use", "just", "should",
  "would", "could", "can", "will", "have", "has", "need", "needs", "that", "this", "then", "also", "some", "more",
  "less", "very", "really", "into", "onto", "from", "but", "yes", "okay", "sure", "it's", "i'd", "let", "lets",
]);

const tokensOf = (text: string) =>
  text
    .toLowerCase()
    .split(/[^a-z0-9:.-]+/)
    .map((t) => t.replace(/^[.-]+|[.-]+$/g, ""))
    .filter((t) => t.length >= 2 && !STOP.has(t));

/** Everyday words for what a model's options name otherwise ("a big one" picks "Large, about 60 cm"). */
const ALSO_SAID: Record<string, string[]> = {
  large: ["big", "bigger", "huge"],
  small: ["tiny", "little", "mini", "smaller"],
  medium: ["mid", "middle"],
  rechargeable: ["recharge", "recharging"],
  outdoors: ["outside", "outdoor"],
  indoors: ["inside", "indoor"],
};

/** How well some typed words name an option: its label, how it reads, its own words. */
function hits(words: string[], o: BriefOption): number {
  const base = [...tokensOf(o.label), ...tokensOf(o.brief), ...(o.words ?? []).map((w) => w.toLowerCase())];
  const own = [...base, ...base.flatMap((x) => ALSO_SAID[x] ?? [])];
  let n = 0;
  for (const w of words) {
    const s = w.length > 3 ? w.replace(/s$/, "") : w;
    if (own.some((x) => x === w || x === s || (s.length >= 3 && (x.startsWith(s) || (s.length >= 4 && x.includes(s)))))) n += 1;
  }
  return n;
}

export type TypedResult = {
  answers: BriefAnswers;
  /** The questions the words answered, in the card's order. */
  answered: string[];
  /** "Use my picks" in words. */
  mine?: boolean;
};

/** Words typed in the chat box while questions wait (ChatGPT's way of answering): each question they name gets that
 *  answer ("big one with lights" → Size Large, Extras Headlights); "ok" takes the question in view's pick; words that
 *  name nothing become that question's "Something else". */
export function typedAnswersOf(rounds: BriefRounds, answers: BriefAnswers, text: string, currentId?: string): TypedResult {
  const words = text.trim();
  if (!words) return { answers, answered: [] };
  if (ALL_MINE.test(words)) {
    const next = withMyPicks(rounds, answers);
    return { answers: next, answered: pendingOf(rounds, answers).map((q) => q.id), mine: true };
  }
  const asked = askedOf(rounds);
  const current = asked.find((q) => q.id === currentId) ?? pendingOf(rounds, answers)[0];
  if (YES.test(words) && current) {
    return { answers: { ...answers, [current.id]: { picked: recommendedOf(current), by: "typed" } }, answered: [current.id] };
  }
  const toks = tokensOf(words);
  let next = { ...answers };
  const answered: string[] = [];
  // Waiting questions first, then the one in view; an answered question changes only when the words name it clearly.
  for (const q of asked) {
    const scored = q.options.map((o) => ({ o, n: hits(toks, o) })).filter((x) => x.n > 0);
    if (!scored.length) continue;
    let picked: string[];
    if (q.multi) picked = scored.map((x) => x.o.id);
    else {
      const best = Math.max(...scored.map((x) => x.n));
      const top = scored.filter((x) => x.n === best);
      if (top.length !== 1) continue;
      picked = [top[0].o.id];
    }
    if (!next[q.id] || next[q.id].by !== "you" || q.id === current?.id) {
      next = { ...next, [q.id]: { picked, by: "typed" } };
      answered.push(q.id);
    }
  }
  if (!answered.length && current) {
    next = { ...next, [current.id]: { picked: [], other: words, by: "typed" } };
    answered.push(current.id);
  }
  return { answers: next, answered };
}

// ───────────────────────────── the model's answer ─────────────────────────────

const POWERS: BriefPower[] = ["usb", "battery", "aa", "wall"];

const str = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const s = v.replace(/\s+/g, " ").trim();
  return s ? (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s) : null;
};

export const slugOf = (text: string, fallback: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24) || fallback;

function parseOption(raw: unknown, i: number): BriefOption | null {
  if (typeof raw !== "object" || raw === null) return null;
  const o = raw as Record<string, unknown>;
  const label = str(o.label, 40);
  // The card has its own "Something else…": a model's "Other" says the same thing twice.
  if (!label || /^(other|others|something else|anything else|not sure)\b/i.test(label)) return null;
  const detail = str(o.detail, 90) ?? "";
  const brief = str(o.brief, 90) ?? label.toLowerCase();
  const out: BriefOption = { id: slugOf(label, `o${i}`), label, detail, brief };
  const adds = o.adds as Record<string, unknown> | undefined;
  const addName = adds && typeof adds === "object" ? str(adds.name, 40) : null;
  if (addName) out.adds = { name: addName, why: str(adds!.why, 120) ?? `Goes with it: ${addName.toLowerCase()}.` };
  if (typeof o.power === "string" && (POWERS as string[]).includes(o.power)) out.power = o.power as BriefPower;
  return out;
}

function parseQuestion(raw: unknown, i: number): BriefQuestion | null {
  if (typeof raw !== "object" || raw === null) return null;
  const q = raw as Record<string, unknown>;
  const header = str(q.header, HEADER_MAX + 1)?.replace(/…$/, "").slice(0, HEADER_MAX).trim();
  const text = str(q.text, 80);
  if (!header || !text || !Array.isArray(q.options)) return null;
  const options: BriefOption[] = [];
  for (const [n, o] of q.options.entries()) {
    const opt = parseOption(o, n);
    if (!opt || options.some((x) => x.label === opt.label)) continue;
    // Two labels can make one id once cut short: the later gets its place in the list.
    options.push(options.some((x) => x.id === opt.id) ? { ...opt, id: `${opt.id}_${n}` } : opt);
    if (options.length === 4) break;
  }
  if (options.length < 2) return null;
  // A question about power: each answer carries its kind, so the build never asks it again.
  const powered = aboutPower({ header, text })
    ? options.map((o) => (o.power ? o : { ...o, ...(powerOfWords(`${o.label} ${o.brief}`) ? { power: powerOfWords(`${o.label} ${o.brief}`)! } : null) }))
    : options;
  return { id: slugOf(header, `q${i}`), header, text, ...(q.multi === true ? { multi: true } : null), options: powered };
}

/** A model's list of questions held to the rules, `max` at most. */
function questionsOf(v: unknown, max: number, taken: BriefQuestion[] = []): BriefQuestion[] {
  const out: BriefQuestion[] = [];
  if (!Array.isArray(v) || max <= 0) return out;
  const same = (a: BriefQuestion, b: BriefQuestion) => a.header.toLowerCase() === b.header.toLowerCase() || a.text === b.text;
  for (const [i, q] of v.entries()) {
    const p = parseQuestion(q, i);
    // Never the same question twice, nor one asked in an earlier round.
    if (!p || [...taken, ...out].some((x) => same(x, p))) continue;
    out.push([...taken, ...out].some((x) => x.id === p.id) ? { ...p, id: `${p.id}_${taken.length + i}` } : p);
    if (out.length === max) break;
  }
  return out;
}

/** The model's next round, after thinking about the answers: what it still needs, held to the room left. */
export function parseMore(raw: unknown, rounds: BriefRounds, prompt?: string): BriefQuestion[] | null {
  if (typeof raw !== "object" || raw === null || !Array.isArray((raw as { asks?: unknown }).asks)) return null;
  const asks = questionsOf((raw as { asks: unknown }).asks, roomOf(rounds), askedOf(rounds));
  return prompt ? holdToIdea({ product: "", known: [], asks, by: "model" }, prompt).asks : asks;
}

/** The model's brief, held to the rules (2–4 options, ≤ 8 questions, short words); null when unusable. Anything it
 *  would decide itself is not listed (owner 2026-12-08). */
export function parseBrief(raw: unknown, prompt?: string): IdeaBrief | null {
  if (typeof raw !== "object" || raw === null) return null;
  const b = raw as Record<string, unknown>;
  const product = str(b.product, 40);
  if (!product) return null;
  const asks = questionsOf(b.asks, MAX_READ);
  const known: BriefFact[] = [];
  if (Array.isArray(b.known)) {
    for (const k of b.known) {
      if (typeof k !== "object" || k === null) continue;
      const header = str((k as Record<string, unknown>).header, HEADER_MAX + 1)?.replace(/…$/, "").slice(0, HEADER_MAX).trim();
      const value = str((k as Record<string, unknown>).value, 60);
      if (header && value) known.push({ header, value });
      if (known.length === 5) break;
    }
  }
  const power = typeof b.power === "string" && (POWERS as string[]).includes(b.power) ? (b.power as BriefPower) : null;
  if (power && known.length) known[0] = { ...known[0], power };
  else if (power) known.push({ header: "Power", value: POWER_WORDS[power], power });
  const brief: IdeaBrief = { product, known, asks, by: "model" };
  return prompt ? holdToIdea(brief, prompt) : brief;
}

// ───────────────────────────── never against the idea ─────────────────────────────

/** "watering" → "water": a word's stem, to match "waters" with "watering". */
const stemOf = (w: string) => w.toLowerCase().replace(/(ing|ed|es|s)$/, "");
const QUIET = new Set(["with", "just", "only", "that", "this", "your", "from", "into", "about", "more", "less", "none", "each", "both", "have", "will", "yes", "own", "it's", "them", "than"]);
const wordsOf = (s: string) =>
  [...new Set((s.toLowerCase().match(/[a-z][a-z0-9-]{2,}/g) ?? []).flatMap((w) => w.split("-")).filter((w) => w.length >= 4 && !QUIET.has(w)).map(stemOf))];

/** The idea's words, without those it says no to ("without a pump", "no screen"). */
function ideaWordsOf(idea: string): Set<string> {
  const plain = idea.toLowerCase().replace(/\b(no|not|without|never|don't|doesn't)\s+(\w+\s+){0,2}\w+/g, " ");
  return new Set(wordsOf(plain));
}

/** One option the idea itself names leads, so it is the one "Choose the rest for me" takes: a model can put "No" first
 *  for a pot that "waters itself" (audit H4). An option is named when a word of its own (one no other option has) is in
 *  the idea. A "no" option never leads this way. */
export function ideaFirst(q: BriefQuestion, idea: string): BriefQuestion {
  if (q.multi || q.options.length < 2) return q;
  const said = ideaWordsOf(idea);
  const own = q.options.map((o) => wordsOf(`${o.label} ${o.brief}`));
  const named = q.options
    .map((o, i) => ({ o, i, hit: own[i].some((w) => said.has(w) && !own.some((x, j) => j !== i && x.includes(w))) }))
    .filter((x) => x.hit && !/^no\b/i.test(x.o.label));
  if (named.length !== 1 || named[0].i === 0) return q;
  const first = named[0].o;
  return { ...q, options: [first, ...q.options.filter((o) => o !== first)] };
}

/** A model's questions held to the idea: one the idea already answers (by the catalog's own words for it) is not asked
 *  but known, with the idea's answer; in the rest, an option the idea names leads. */
export function holdToIdea(brief: IdeaBrief, prompt: string): IdeaBrief {
  const text = prompt.trim();
  const rule = RULES.find((r) => r.kind.test(text));
  const ruleAsks = [...(rule?.asks ?? []), ...ANY.asks.filter((q) => !rule?.asks.some((x) => x.id === q.id))];
  const known = [...brief.known];
  const settled: { q: RuleQuestion; o: RuleOption }[] = [];
  for (const q of ruleAsks) {
    const said = q.options.filter((o) => o.said?.test(text));
    if (said.length === 1) settled.push({ q, o: said[0] });
  }
  // The same topic by its name: "Watering", "Auto-watering"; "Power", "Power source".
  const sameTopic = (m: BriefQuestion, s: { q: RuleQuestion; o: RuleOption }) => {
    const a = stemOf(m.header.replace(/[^a-z]/gi, ""));
    const b = stemOf(s.q.header.replace(/[^a-z]/gi, ""));
    return a.length >= 3 && b.length >= 3 && (a.includes(b) || b.includes(a));
  };
  const asks: BriefQuestion[] = [];
  for (const m of brief.asks) {
    const s = settled.find((x) => sameTopic(m, x));
    if (!s) {
      asks.push(ideaFirst(m, text));
      continue;
    }
    if (!known.some((f) => f.header.toLowerCase() === s.q.header.toLowerCase()))
      known.push({ header: s.q.header, value: s.o.label, ...(s.o.adds ? { adds: s.o.adds } : null), ...(s.o.power ? { power: s.o.power } : null) });
  }
  return { ...brief, known, asks };
}

const POWER_WORDS: Record<BriefPower, string> = {
  usb: "USB power",
  battery: "A rechargeable battery",
  aa: "AA cells",
  wall: "A wall adapter",
};

// ───────────────────────────── the catalog ─────────────────────────────

type RuleOption = BriefOption & { said?: RegExp };
type RuleQuestion = Omit<BriefQuestion, "options"> & { options: RuleOption[]; said?: RegExp };
type Rule = { kind: RegExp; product: string; asks: RuleQuestion[] };

const REMOTE = { name: "Remote controller", why: "Drives it: sticks, a trigger and a 2.4 GHz radio." };

const RULES: Rule[] = [
  {
    kind: /\b(rc|r\/c|remote[- ]control(led)?)\s*(car|truck|buggy|crawler|racer)\b|\b(toy car|robot car|rover|racing car)\b/i,
    product: "RC car",
    asks: [
      {
        id: "control",
        header: "Control",
        text: "How will you drive it?",
        options: [
          {
            id: "remote",
            label: "Handheld remote · 2.4 GHz",
            detail: "Sticks and a trigger, about 100 m of range. Comes as its own product.",
            brief: "driven from a 2.4 GHz handheld remote",
            adds: REMOTE,
            words: ["remote", "controller", "transmitter", "sticks", "handheld"],
            said: /\b(handheld|2\.4\s?ghz|transmitter|remote controller|joystick)\b/i,
          },
          {
            id: "app",
            label: "Phone app · Bluetooth",
            detail: "Drive it from your phone. No second product to make.",
            brief: "driven from a phone app over Bluetooth",
            words: ["phone", "app", "bluetooth", "mobile"],
            said: /\b(phone|app|bluetooth|ble|wi-?fi)\b/i,
          },
          {
            id: "self",
            label: "Drives itself",
            detail: "Sensors steer it round things. No remote at all.",
            brief: "drives itself, steering round obstacles with sensors",
            words: ["itself", "autonomous", "self-driving", "auto"],
            said: /\b(autonomous|self[- ]driving|drives itself|line[- ]follow\w*|obstacle[- ]avoid\w*)\b/i,
          },
        ],
      },
      {
        id: "size",
        header: "Size",
        text: "How big should it be?",
        said: /\b\d+(\.\d+)?\s?(cm|mm|inch(es)?)\b|\b1\s?:\s?\d+\b/i,
        options: [
          {
            id: "medium",
            label: "Medium · about 25 cm (1:16)",
            detail: "Fast on a floor or a garden path. Fits common motors and a small Li-Po.",
            brief: "about 25 cm long (1:16 scale)",
            words: ["medium", "mid", "normal", "regular"],
          },
          {
            id: "small",
            label: "Small · about 15 cm (1:24)",
            detail: "A desk racer. Shorter run time, cheaper parts.",
            brief: "about 15 cm long (1:24 scale)",
            words: ["small", "mini", "tiny", "desk", "little"],
            said: /\b(mini|tiny|micro|desk)\b/i,
          },
          {
            id: "large",
            label: "Large · about 45 cm (1:10)",
            detail: "Grass and bumps. Bigger motors, a bigger battery.",
            brief: "about 45 cm long (1:10 scale), for grass and bumps",
            words: ["big", "large", "huge", "off-road", "offroad"],
            said: /\b(large|big|monster)\b/i,
          },
        ],
      },
      {
        id: "power",
        header: "Power",
        text: "How is it charged?",
        options: [
          {
            id: "builtin",
            label: "Built-in battery · USB-C",
            detail: "Charge it like a phone. About 30 minutes of driving.",
            brief: "a built-in rechargeable battery charged over USB-C",
            power: "battery",
            words: ["usb", "usb-c", "rechargeable", "built-in", "lipo", "li-po", "charge"],
            said: /\b(li-?po|lithium|rechargeable|usb-?c)\b/i,
          },
          {
            id: "pack",
            label: "Swappable pack",
            detail: "Swap in a charged pack and keep driving. Needs a charger.",
            brief: "a swappable battery pack",
            power: "battery",
            adds: { name: "Battery charger", why: "Charges the swappable packs while the car drives." },
            words: ["swap", "swappable", "spare", "removable"],
            said: /\b(swappable|spare packs?|removable battery)\b/i,
          },
          {
            id: "aa",
            label: "AA cells",
            detail: "Sold everywhere. Heavier, and shorter runs.",
            brief: "powered by AA cells",
            power: "aa",
            words: ["aa", "alkaline", "cells"],
            said: /\baaa?\b/i,
          },
        ],
      },
      {
        id: "extras",
        header: "Extras",
        text: "Anything else on it?",
        multi: true,
        recommended: ["lights"],
        options: [
          {
            id: "lights",
            label: "Headlights",
            detail: "LED lights at the front.",
            brief: "LED headlights",
            words: ["light", "lights", "led", "leds", "headlight"],
            said: /\b(head)?lights?\b|\bleds?\b/i,
          },
          {
            id: "distance",
            label: "Distance sensor",
            detail: "Stops before it hits a wall.",
            brief: "a front distance sensor that stops it before a wall",
            words: ["sensor", "distance", "ultrasonic", "bumper"],
            said: /\b(ultrasonic|distance sensor|lidar)\b/i,
          },
          {
            id: "camera",
            label: "Live camera",
            detail: "See where it goes. Adds a camera module.",
            brief: "a camera at the front",
            words: ["camera", "video", "fpv"],
            said: /\b(camera|fpv)\b/i,
            then: {
              id: "camera_view",
              header: "Camera",
              text: "Watch it live, or record to a card?",
              options: [
                {
                  id: "live",
                  label: "Live on your phone · Wi-Fi",
                  detail: "See the road as it drives, about 50 m away.",
                  brief: "the camera streams live to a phone over Wi-Fi",
                  words: ["live", "stream", "phone", "wifi"],
                },
                {
                  id: "record",
                  label: "Record to a microSD card",
                  detail: "Watch it afterwards. Simpler, longer range.",
                  brief: "the camera records to a microSD card",
                  words: ["record", "card", "sd", "microsd"],
                },
              ],
            },
          },
        ],
      },
    ],
  },
  {
    kind: /\b(drone|quad-?copter|quad-?rotor|uav|multi-?rotor)\b/i,
    product: "Drone",
    asks: [
      {
        id: "size",
        header: "Size",
        text: "How big should it be?",
        said: /\b\d+(\.\d+)?\s?(cm|mm|inch(es)?)\b/i,
        options: [
          {
            id: "palm",
            label: "Palm-sized · indoors",
            detail: "Safe round people and rooms. About 8 minutes of flight.",
            brief: "palm-sized, made to fly indoors",
            words: ["palm", "small", "mini", "tiny", "indoor", "indoors"],
            said: /\b(mini|tiny|palm|indoors?)\b/i,
          },
          {
            id: "outdoor",
            label: "About 25 cm · outdoors",
            detail: "Holds steady in wind. Bigger motors and battery.",
            brief: "about 25 cm across, made to fly outdoors",
            words: ["big", "large", "outdoor", "outdoors", "outside"],
            said: /\b(outdoors?|large|big)\b/i,
          },
        ],
      },
      {
        id: "camera",
        header: "Camera",
        text: "Should it carry a camera?",
        options: [
          { id: "none", label: "No camera", detail: "Lighter, longer flights.", brief: "no camera", words: ["no", "none", "without"] },
          {
            id: "live",
            label: "Live view",
            detail: "See what it sees on your phone while it flies.",
            brief: "a camera that streams live to a phone",
            words: ["live", "fpv", "stream", "view"],
            said: /\b(fpv|live view)\b/i,
            then: {
              id: "view_on",
              header: "Live view",
              text: "Where do you watch it?",
              options: [
                {
                  id: "phone",
                  label: "On your phone · Wi-Fi",
                  detail: "No extra kit. About 50 m of range.",
                  brief: "the live view streams to a phone over Wi-Fi",
                  words: ["phone", "wifi", "app"],
                },
                {
                  id: "goggles",
                  label: "FPV goggles · 5.8 GHz",
                  detail: "Feels like flying it. Longer range, a video radio on board.",
                  brief: "the live view goes to FPV goggles over a 5.8 GHz video radio",
                  words: ["goggles", "fpv", "headset"],
                },
              ],
            },
          },
          {
            id: "record",
            label: "Record to a card",
            detail: "Films onto a microSD card to watch later.",
            brief: "a camera that records to a microSD card",
            words: ["record", "film", "card"],
            said: /\b(record|film)\w*\b/i,
          },
        ],
      },
      {
        id: "control",
        header: "Control",
        text: "How will you fly it?",
        options: [
          {
            id: "remote",
            label: "Handheld remote · 2.4 GHz",
            detail: "Two sticks, quick and precise. Comes as its own product.",
            brief: "flown from a 2.4 GHz handheld remote",
            adds: REMOTE,
            words: ["remote", "controller", "transmitter", "sticks"],
            said: /\b(handheld|2\.4\s?ghz|transmitter|remote controller|joystick)\b/i,
          },
          {
            id: "app",
            label: "Phone app",
            detail: "Fly it from your phone. No second product to make.",
            brief: "flown from a phone app over Wi-Fi",
            words: ["phone", "app", "mobile"],
            said: /\b(phone|app)\b/i,
          },
        ],
      },
      {
        id: "power",
        header: "Power",
        text: "How should it be powered?",
        options: [
          {
            id: "pack",
            label: "Rechargeable pack · USB-C",
            detail: "Charges inside the drone. Simplest to use.",
            brief: "a rechargeable battery pack charged over USB-C",
            power: "battery",
            words: ["battery", "rechargeable", "usb", "usb-c", "charge"],
            said: /\b(rechargeable|usb-?c)\b/i,
          },
          {
            id: "swap",
            label: "Swappable packs + charger",
            detail: "Swap a full pack in and keep flying. The charger is its own product.",
            brief: "swappable battery packs with a separate charger",
            power: "battery",
            adds: { name: "Battery charger", why: "Charges two spare packs while you fly." },
            words: ["swap", "swappable", "spare", "packs", "charger"],
            said: /\b(swappable|spare (packs|batteries))\b/i,
          },
        ],
      },
    ],
  },
  {
    kind: /\b(plant|soil|garden|watering|flower ?pot|planter)\b/i,
    product: "Plant monitor",
    asks: [
      {
        id: "measure",
        header: "Measures",
        text: "What should it measure?",
        multi: true,
        recommended: ["moisture"],
        options: [
          { id: "moisture", label: "Soil moisture", detail: "Knows when the soil gets dry.", brief: "a soil moisture sensor", words: ["moisture", "soil", "dry", "wet"], said: /\b(moisture|soil (sensor|wetness))\b/i },
          { id: "light", label: "Light", detail: "Whether it gets enough sun.", brief: "a light sensor", words: ["light", "sun", "sunlight"], said: /\b(light sensor|sunlight)\b/i },
          { id: "temp", label: "Temperature", detail: "Too hot or too cold for the plant.", brief: "a temperature sensor", words: ["temperature", "temp", "heat", "cold"], said: /\b(temperature|thermo\w*)\b/i },
        ],
      },
      {
        id: "readings",
        header: "Readings",
        text: "Where do you see the readings?",
        options: [
          { id: "app", label: "Phone app", detail: "A notice on your phone when it needs water.", brief: "readings in a phone app over Wi-Fi", words: ["phone", "app", "notification", "wifi"], said: /\b(app|phone|wi-?fi)\b/i },
          { id: "screen", label: "Small screen", detail: "Readings on the pot itself, no phone needed.", brief: "a small screen on the device", words: ["screen", "display", "oled"], said: /\b(screen|display|oled|lcd)\b/i },
          { id: "both", label: "Both", detail: "A screen on it and notices on your phone.", brief: "a small screen and readings in a phone app", words: ["both"] },
        ],
      },
      {
        id: "water",
        header: "Watering",
        text: "Should it water the plant?",
        options: [
          { id: "no", label: "No, just tell me", detail: "Simpler and cheaper.", brief: "it only tells you; it doesn't water", words: ["no", "tell", "only"] },
          {
            id: "pump",
            label: "Yes, with a pump",
            detail: "A small pump and a water tank. Bigger, and it needs USB power.",
            brief: "a small pump that waters the plant from a tank",
            words: ["pump", "water", "watering", "automatic"],
            said: /\b(pump|self[- ]?watering|auto(matic(ally)?)?[- ]?water(ing|s)?|waters? (it|itself|the plants?|them)|water(s|ing)? (by )?itself)\b/i,
          },
        ],
      },
      {
        id: "power",
        header: "Power",
        text: "How is it powered?",
        options: [
          { id: "battery", label: "Battery · months", detail: "Sleeps between readings: months on a charge.", brief: "a rechargeable battery that lasts months", power: "battery", words: ["battery", "months", "wireless", "cordless"], said: /\b(battery|rechargeable|cordless)\b/i },
          { id: "usb", label: "USB", detail: "Plugged in, never runs out.", brief: "powered over USB", power: "usb", words: ["usb", "plug", "plugged", "cable"], said: /\b(usb|plug(ged)?)\b/i },
        ],
      },
    ],
  },
  {
    kind: /\b(fitness|smart ?watch|wristband|wrist band|activity tracker|step counter|heart[- ]rate (band|monitor)|wearable)\b/i,
    product: "Fitness band",
    asks: [
      {
        id: "track",
        header: "Tracks",
        text: "What should it track?",
        multi: true,
        recommended: ["heart", "steps"],
        options: [
          { id: "heart", label: "Heart rate", detail: "An optical sensor under the band.", brief: "a heart rate sensor", words: ["heart", "pulse", "bpm"], said: /\b(heart[- ]rate|pulse)\b/i },
          { id: "steps", label: "Steps", detail: "A motion sensor counts them.", brief: "step counting", words: ["steps", "step", "walking", "motion"], said: /\bsteps?\b/i },
          { id: "sleep", label: "Sleep", detail: "How long and how well you sleep.", brief: "sleep tracking", words: ["sleep"], said: /\bsleep\b/i },
          { id: "spo2", label: "Blood oxygen", detail: "SpO2 readings, a slightly bigger sensor.", brief: "blood oxygen (SpO2) readings", words: ["oxygen", "spo2"], said: /\b(spo2|oxygen)\b/i },
        ],
      },
      {
        id: "screen",
        header: "Screen",
        text: "A screen on the band?",
        options: [
          { id: "small", label: "Small screen", detail: "Time and readings on your wrist.", brief: "a small OLED screen", words: ["screen", "display", "oled"], said: /\b(screen|display|oled)\b/i },
          { id: "none", label: "No screen · phone only", detail: "Slimmer, longer battery life.", brief: "no screen; readings on the phone only", words: ["no", "none", "phone", "slim"], said: /\bno screen\b/i },
        ],
      },
      {
        id: "battery",
        header: "Battery",
        text: "How long between charges?",
        options: [
          { id: "five", label: "About 5 days", detail: "A slightly thicker band.", brief: "a battery for about 5 days between charges", power: "battery", words: ["5", "five", "longer", "week"] },
          { id: "two", label: "About 2 days · slimmer", detail: "A smaller battery, a thinner band.", brief: "a small battery for about 2 days, so the band stays slim", power: "battery", words: ["2", "two", "slim", "thin", "slimmer"] },
        ],
      },
    ],
  },
  {
    kind: /\b(lamp|light|bulb|lantern|night ?light|led strip)\b/i,
    product: "Smart lamp",
    asks: [
      {
        id: "power",
        header: "Power",
        text: "How is it powered?",
        options: [
          { id: "usb", label: "USB-C plug", detail: "Stays on the desk. Never needs charging.", brief: "powered from a USB-C cable", power: "usb", words: ["usb", "usb-c", "plug", "cable", "desk"], said: /\b(usb|plug(ged)?|mains|wall)\b/i },
          { id: "battery", label: "Battery · carry it around", detail: "Charges over USB-C, about 8 hours of light.", brief: "a built-in rechargeable battery, so it can be carried", power: "battery", words: ["battery", "portable", "carry", "cordless", "rechargeable"], said: /\b(battery|rechargeable|portable|cordless)\b/i },
        ],
      },
      {
        id: "control",
        header: "Control",
        text: "How do you control it?",
        options: [
          { id: "touch", label: "Touch on the lamp", detail: "Tap to turn on, hold to dim.", brief: "touch to turn on, hold to dim", words: ["touch", "tap"], said: /\btouch\b/i },
          { id: "app", label: "Phone app", detail: "Colours and timers from your phone.", brief: "controlled from a phone app over Bluetooth", words: ["phone", "app", "bluetooth"], said: /\b(app|phone|bluetooth|wi-?fi)\b/i },
          { id: "voice", label: "Voice", detail: "Works with a smart speaker over Wi-Fi.", brief: "voice control through a smart speaker over Wi-Fi", words: ["voice", "alexa", "google", "speaker"], said: /\b(voice|alexa|google home|assistant)\b/i },
        ],
      },
      {
        id: "light",
        header: "Light",
        text: "What light should it give?",
        options: [
          { id: "warm", label: "Warm white · dimmable", detail: "Soft for reading and evenings.", brief: "warm white, dimmable light", words: ["warm", "white", "dim", "dimmable", "reading"], said: /\b(warm|white|dimm\w*)\b/i },
          { id: "rgb", label: "Any colour", detail: "Full-colour LEDs, any shade.", brief: "full-colour RGB light", words: ["colour", "color", "rgb", "colours", "colors"], said: /\b(rgb|colou?rs?|colou?r[- ]changing)\b/i },
        ],
      },
    ],
  },
];

/** Anything the catalog doesn't know: how it is powered and where it is used change any product. */
const ANY: Omit<Rule, "kind"> = {
  product: "",
  asks: [
    {
      id: "power",
      header: "Power",
      text: "How is it powered?",
      options: [
        { id: "battery", label: "Built-in battery · USB-C", detail: "Goes anywhere; charge it like a phone.", brief: "a built-in rechargeable battery charged over USB-C", power: "battery", words: ["battery", "rechargeable", "portable", "cordless"], said: /\b(battery|rechargeable|li-?po|lithium|portable|cordless)\b/i },
        { id: "usb", label: "USB-C plug", detail: "Stays plugged in. Never needs charging.", brief: "powered from a USB-C cable", power: "usb", words: ["usb", "plug", "plugged", "cable"], said: /\b(usb|plug(ged)?)\b/i },
        { id: "aa", label: "AA cells", detail: "Sold everywhere; swap them when they run out.", brief: "powered by AA cells", power: "aa", words: ["aa", "alkaline"], said: /\baaa?\b/i },
      ],
    },
    {
      id: "place",
      header: "Where",
      text: "Where will it be used?",
      options: [
        { id: "indoors", label: "Indoors", detail: "A plain case, the simplest build.", brief: "made for indoor use", words: ["indoor", "indoors", "inside", "home", "desk", "room"], said: /\b(indoors?|desk|room|home|kitchen|bedroom|office|bedside)\b/i },
        { id: "outdoors", label: "Outdoors · weatherproof", detail: "A sealed case against rain and dust.", brief: "made for outdoors, in a weatherproof sealed case", words: ["outdoor", "outdoors", "outside", "garden", "rain", "waterproof"], said: /\b(outdoors?|outside|garden|weather\w*|waterproof)\b/i },
        { id: "worn", label: "Worn on the body", detail: "Small and light, with a strap or clip.", brief: "small and light, worn on the body", words: ["worn", "wear", "wearable", "body", "wrist", "clip"], said: /\b(wear\w*|wrist|clip-?on)\b/i },
      ],
    },
  ],
};

function strip(q: RuleQuestion): BriefQuestion {
  return {
    id: q.id,
    header: q.header,
    text: q.text,
    ...(q.multi ? { multi: true } : null),
    ...(q.recommended ? { recommended: q.recommended } : null),
    // The catalog's own matching words stay here; a brief carries the option alone.
    options: q.options.map((o) => {
      const out: BriefOption = { ...o };
      delete (out as RuleOption).said;
      return out;
    }),
  };
}

/** The catalog's brief for an idea: what the idea already says becomes "your idea", the rest is asked. */
export function briefByRule(prompt: string, product?: string): IdeaBrief {
  const text = prompt.trim();
  const rule = RULES.find((r) => r.kind.test(text)) ?? null;
  const base = rule ?? { ...ANY, kind: /./ };
  const known: BriefFact[] = [];
  const asks: BriefQuestion[] = [];
  for (const q of base.asks) {
    const said = q.options.filter((o) => o.said?.test(text));
    if (said.length && (q.multi || said.length === 1)) {
      for (const o of q.multi ? said : said.slice(0, 1))
        known.push({ header: q.header, value: o.label, ...(o.adds ? { adds: o.adds } : null), ...(o.power ? { power: o.power } : null) });
      continue;
    }
    const free = q.said ? text.match(q.said) : null;
    if (free) {
      known.push({ header: q.header, value: free[0] });
      continue;
    }
    asks.push(strip(q));
  }
  return {
    product: rule?.product || product?.trim() || titleOf(text),
    known,
    asks: asks.slice(0, MAX_READ),
    by: "rule",
  };
}

function titleOf(prompt: string): string {
  const first = prompt.split(/[.,\n]/)[0].replace(/^(please\s+)?(make|build|create|design|i want|i need)\s+(me\s+)?(an?|the)?\s*/i, "").trim();
  const short = first.length > 30 ? `${first.slice(0, 30).trimEnd()}…` : first;
  return short ? short.charAt(0).toUpperCase() + short.slice(1) : "Your product";
}

/** "An RC car can be made many ways" — the sentence before the questions, in IDEEZA AI's words. */
/** "an RC car", "a smart lamp": the product inside a sentence. */
function aProduct(brief: IdeaBrief): string {
  const what = brief.product.trim() || "product";
  // "Smart lamp" reads "a smart lamp"; "RC car" keeps its capitals.
  const name = /^[A-Z][a-z]/.test(what) ? what.charAt(0).toLowerCase() + what.slice(1) : what;
  const article = /^[aeiou]/i.test(name) || /^[FHLMNRSX][A-Z]/.test(name) ? "an" : "a";
  return `${article} ${name}`;
}

/** What IDEEZA AI did before it asks, as the quiet line under its name (owner 2026-12-08, the plan's picture). */
export function readWords(brief: IdeaBrief): string {
  return `✓ Read your idea · ✓ Checked what ${aProduct(brief)} needs`;
}

/** What IDEEZA AI says before its questions; the count in bold (`**…**`, drawn by the conversation). */
export function askWords(brief: IdeaBrief, count: number): string {
  const n = count === 1 ? "1 quick question" : `${count} quick questions`;
  const a = aProduct(brief);
  const each = count === 1 ? "It has my pick" : "Each has my pick";
  return `${a.charAt(0).toUpperCase()}${a.slice(1)} can be built many ways. Before I draw it, I have **${n}**. ${each}, so you can just press Enter. Nothing is charged until you press Start.`;
}
