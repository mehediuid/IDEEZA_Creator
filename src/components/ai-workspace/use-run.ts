"use client";

// The AI workspace's engine (owner 2026-12-03). The idea is read, drawn and
// built by the same flow the phone app runs (useConceptFlow), with two web
// switches: no plan check at the build (the project counts at Publish), and a
// product's first drawing inside its build price (one price per product, shown
// before anything moves). On top of that flow this hook:
//   • answers the products question by itself for one product, and waits for
//     Start when the idea has several (the only stop before the run);
//   • books the build as soon as every chosen picture is ready — no Build step;
//   • keeps the conversation: each milestone said once, in plain words, free;
//   • asks the power question when a product's parts are ready, and carries on
//     with the suggested part (#7);
//   • prices and runs changes, and keeps a version of each product after each.

import * as React from "react";
import { useConceptFlow, type SetupTurn, type AssistantTurn } from "@/components/mobile/ai/use-concept-flow";
import { isWorkingBuild, productsOf, useCreateHistory, type BuildItemKind, type BuildJob } from "@/lib/create/history";
import { useCredits, CONCEPT_COST } from "@/lib/create/credits";
import { wholeProductCost, type PieceQuality } from "@/lib/create/pieces";
import { summaryFromParts } from "@/lib/create/concept";
import { deriveSpec, partsForBuild } from "@/lib/spec/derive";
import { asConceptSummary } from "@/lib/spec/hints";
import type { BatteryKey } from "@/lib/spec/types";
import {
  newId,
  openQuestions,
  say,
  useAiRun,
  type AiRun,
  type PickedPartTag,
  type ReplyTo,
  type RunChange,
  type RunMessage,
  type RunQuestion,
  type RunVersion,
  type TabKey,
} from "@/lib/ai-run/store";
import { QUALITY_INFO } from "@/lib/create/quality";
import {
  CHANGE_REDOES,
  PIECE_NAME,
  PIECE_ORDER,
  POWER_REDOES,
  bookedItems,
  changeKindFor,
  headlineOf,
  issueReply,
  issueRows,
  pieceInSentence,
  keepsOf,
  thinkingOf,
  type IssueRow,
  powerLabel,
  powerQuestion,
  productLine,
  questionReply,
  redoCost,
} from "@/lib/ai-run/status";
import { replyIntentOf } from "@/lib/ai-run/agent-words";
import {
  alsoMakesOf,
  answerWords,
  answersKey,
  askWords,
  readWords,
  askedOf,
  batteryOfPower,
  briefPowerOf,
  briefPromptOf,
  briefRowsOf,
  liveRoundsOf,
  moreByRule,
  moreWords,
  parseMore,
  pendingOf,
  planWords,
  roomOf,
  roundsOf,
  thinkStepsOf,
  thoughtSteps,
  typedAnswersOf,
  withMyPicks,
  type AlsoMakes,
  type BriefAnswer,
  type BriefAnswers,
  type BriefQuestion,
  type BriefRounds,
  type IdeaBrief,
} from "@/lib/create/questions";
import type { WorkspaceProduct } from "./types";
import { postJson } from "@/lib/create/post-json";

const listNames = (names: string[]) =>
  names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/** The latest drawing of a product ("primary" or a companion id). */
function latestTurn(turns: AssistantTurn[], productId: string): AssistantTurn | null {
  const want = productId === "primary" ? undefined : productId;
  for (let i = turns.length - 1; i >= 0; i -= 1) if ((turns[i].companionOf ?? undefined) === want) return turns[i];
  return null;
}

const FLOW_OPTIONS = { planGate: false, firstDrawingIncluded: true, changesAfterBuild: true, askFirst: true } as const;

const EMPTY_ANSWERS: BriefAnswers = {};

/** The next round after a round is answered (owner 2026-12-08): the app's text model thinks about the answers when it
 *  wrote the questions; else, or when it can't be reached, the catalog's rule (what an answer opened, what there was no
 *  room for). Empty: nothing more to ask, the plan comes. */
async function nextRoundOf(prompt: string, brief: IdeaBrief, rounds: BriefRounds, answers: BriefAnswers): Promise<BriefQuestion[]> {
  const room = roomOf(rounds);
  if (!room) return [];
  const rule = moreByRule(brief, rounds, answers);
  if (brief.by !== "model") return rule;
  const asked = askedOf(rounds);
  // A dropped connection is tried again first (post-json.ts); no answer at all, the catalog's rule.
  const reply = await postJson("/api/concept/questions", {
    prompt,
    more: {
      product: brief.product,
      answered: asked.filter((q) => answers[q.id]).map((q) => ({ header: q.header, text: q.text, answer: answerWords(q, answers[q.id]) })),
      open: brief.asks.filter((q) => !asked.some((x) => x.id === q.id)).map((q) => q.text),
      room,
    },
  });
  return (reply && parseMore(reply, rounds, prompt)) ?? rule;
}

// ── your answer on the card above the composer, said as your own message ──────────
// Owner 2026-12-06: "Fix it starts the work, but nothing shows the answer I gave — it should show like writing in the
// chat". Each choice on the card goes into the conversation as your message, with what it answered, before IDEEZA
// AI's reply (the change it runs, or what it noted). With several products the product is named, as on the card.

function youAnswered(text: string, reply: ReplyTo, at = Date.now(), quality?: PieceQuality): RunMessage {
  return { id: newId("m"), kind: "user", at, text, reply, ...(quality ? { quality } : null) };
}

/** A piece picked with "/" (D5) aims the change at it: the picture or the 3D model is a new look, the firmware is
 *  code, the rest is the board's — unless the words are about power. */
function kindForPiece(piece: TabKey, words: ReturnType<typeof changeKindFor>): ReturnType<typeof changeKindFor> {
  if (words === "power") return "power";
  if (piece === "code") return "code";
  if (piece === "concept" || piece === "3d") return "look";
  return "board";
}

const replyToIssue = (row: IssueRow, several: boolean): ReplyTo =>
  issueReply(row.productId, row.productName, row.place, row.problem, several);
const replyToQuestion = (q: RunQuestion, several: boolean): ReplyTo => questionReply(q, several);

/** How a surface runs the engine. The phone always shows the plan with its price before anything is drawn (D5): an
 *  idea that needs no question waits on the plan for Start instead of starting by itself. */
export type RunOptions = { autoStart?: boolean };

export function useRun(chatId: string, opts?: RunOptions) {
  const autoStart = opts?.autoStart !== false;
  const flow = useConceptFlow(chatId, FLOW_OPTIONS);
  const { run, update, hydrated: runHydrated } = useAiRun(chatId);
  const history = useCreateHistory();
  const { balance, canAfford, charge, refund, hydrated: creditsHydrated } = useCredits();
  const chat = flow.chat;
  const job: BuildJob | null = flow.activeBuild;
  const quality: PieceQuality = (chat?.quality ?? "medium") as PieceQuality;
  const perProduct = wholeProductCost(quality);
  /** The composer's quality: what the next change is drawn and priced at. */
  const changeQuality: PieceQuality = (run?.changeQuality ?? quality) as PieceQuality;
  const setChangeQuality = React.useCallback(
    (q: PieceQuality) => update((r) => ({ ...r, changeQuality: q as AiRun["changeQuality"] })),
    [update],
  );

  const setup = React.useMemo(() => chat?.turns.find((t): t is SetupTurn => t.role === "setup") ?? null, [chat]);
  const drawings = React.useMemo(() => chat?.turns.filter((t): t is AssistantTurn => t.role === "assistant") ?? [], [chat]);
  const idea = React.useMemo(() => {
    const u = chat?.turns.find((t) => t.role === "user");
    return u && u.role === "user" ? u : null;
  }, [chat]);

  // The products this run draws: the main one, and the extra ones ticked at Start.
  const chosenIds = React.useMemo(() => {
    if (!setup || setup.status !== "answered" || !setup.answer) return [] as string[];
    return ["primary", ...setup.answer.picked.filter((id) => !(setup.answer!.leftOut ?? []).includes(id))];
  }, [setup]);

  // ── IDEEZA AI's questions before it draws (owner 2026-12-08) ──────
  // The questions ride the setup turn (`brief`); the answers, and the question in view, the run's record. Until Start
  // nothing is drawn or charged.
  const brief: IdeaBrief | null = setup?.brief ?? null;
  const briefRec = run?.brief;
  const answers = briefRec?.answers ?? EMPTY_ANSWERS;
  // In rounds (owner 2026-12-08): four asked at a time; once a round is answered IDEEZA AI thinks about the answers
  // and asks what is still open, or makes the plan — which is ready while the answers are the ones it was made for.
  const ask = React.useMemo(() => {
    if (!brief || !setup || setup.status !== "asking" || briefRec?.startedAt) return null;
    const rounds = liveRoundsOf(roundsOf(brief, briefRec?.rounds), answers);
    const asked = askedOf(rounds);
    const pending = pendingOf(rounds, answers);
    const key = answersKey(answers);
    const thinking = !pending.length && briefRec?.thinking?.key === key ? briefRec.thinking : null;
    const also = alsoMakesOf(brief, rounds, answers, setup.companions);
    // A chat from a project's Add a product makes that one product: the others start off (as its setup card did).
    const off = briefRec?.off ?? (setup.addTo ? also.map((c) => c.id) : []);
    const making = also.filter((c) => !off.includes(c.id));
    const at = briefRec?.at && asked.some((q) => q.id === briefRec.at) ? briefRec.at : (pending[0]?.id ?? "plan");
    return {
      brief,
      answers,
      rounds,
      /** The round in view: the last one asked. */
      round: rounds[rounds.length - 1] ?? [],
      asked,
      pending,
      rows: briefRowsOf(brief, rounds, answers),
      also,
      off,
      making,
      at,
      key,
      thinking,
      done: pending.length === 0 && !thinking && briefRec?.planned === key,
      cost: perProduct * (1 + making.length),
    };
  }, [brief, setup, briefRec, answers, perProduct]);

  const stage: "reading" | "choosing" | "drawing" | "building" | "done" =
    !setup || setup.status === "loading"
      ? "reading"
      : setup.status === "asking"
        ? "choosing"
        : !job
          ? "drawing"
          : job.status === "ready" || job.status === "partial" || job.status === "failed"
            ? "done"
            : "building";

  // ── one product answers itself ──────────────────────────────────
  const answered = React.useRef(false);
  const [short, setShort] = React.useState(false);
  /** What the products card's ticked products cost to start, so the credit notice over the chat box
   *  warns before Start (owner 2026-12-08: the warning never came for several products). */
  const [startCost, setStartCost] = React.useState<number | null>(null);
  /** Start with the answers: the picture, the parts and the code are made from the idea with them in it, the products
   *  they bring are drawn beside it, a power answer sets the battery. */
  const beginWith = React.useCallback(
    (b: IdeaBrief, rounds: BriefRounds, a: BriefAnswers, making: AlsoMakes[], asked: boolean) => {
      if (!setup || setup.status !== "asking") return false;
      const cost = perProduct * (1 + making.length);
      if (!canAfford(cost)) {
        setShort(true);
        return false;
      }
      const battery = batteryOfPower(briefPowerOf(b, rounds, a));
      const sent = flow.answerSetup(
        {
          projectId: setup.addTo ?? "",
          projectName: "",
          picked: making.map((c) => c.id),
          ...(battery ? { specs: { primary: { battery } } } : null),
        },
        { prompt: briefPromptOf(setup.prompt, rounds, a), companions: making.map(({ id, name, why }) => ({ id, name, why })) },
      );
      // Not sent (offline): nothing is marked started, Start stays.
      if (sent === false) return false;
      answered.current = true;
      update((r) => {
        const at = Date.now();
        const next: AiRun = {
          ...r,
          chosen: ["primary", ...making.map((c) => c.id)],
          startedAt: at,
          brief: { ...(r.brief ?? { answers: a }), answers: a, thinking: undefined, startedAt: at },
        };
        return asked ? say(next, { id: newId("m"), kind: "status", at, text: "Starting with what you chose." }, "brief-start") : next;
      });
      return true;
    },
    [setup, perProduct, canAfford, flow, update],
  );

  React.useEffect(() => {
    if (!chat || !setup || setup.status !== "asking" || answered.current || !creditsHydrated) return;
    // Questions wait for Start. An idea that says enough asks nothing and starts by itself, as before (D4), with
    // whatever its words bring (a remote it names).
    if (setup.brief) {
      const rounds = roundsOf(setup.brief, null);
      // A plan already shown and waiting for Start (the phone's way, D5) is never started by opening the run elsewhere:
      // the person may have unticked products there.
      if (!runHydrated || run?.brief?.startedAt || run?.brief?.planned || askedOf(rounds).length > 0) return;
      if (!autoStart) {
        // Nothing to ask: the plan is ready at once and waits for Start (D5).
        const key = answersKey(EMPTY_ANSWERS);
        if (run?.brief?.planned !== key) update((r) => ({ ...r, brief: { ...(r.brief ?? { answers: EMPTY_ANSWERS }), planned: key, at: "plan" } }));
        return;
      }
      const also = alsoMakesOf(setup.brief, rounds, EMPTY_ANSWERS, setup.companions);
      const making = setup.addTo ? [] : also;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- starts at once when the idea asks nothing (D4)
      beginWith(setup.brief, rounds, EMPTY_ANSWERS, making, false);
      return;
    }
    if (setup.companions.length > 0 || !autoStart) return;
    if (!canAfford(perProduct)) {
      setShort(true);
      return;
    }
    if (flow.answerSetup({ projectId: setup.addTo ?? "", projectName: "", picked: [] }) === false) return;
    answered.current = true;
    update((r) => ({ ...r, chosen: ["primary"], startedAt: Date.now() }));
  }, [chat, setup, creditsHydrated, canAfford, perProduct, flow, update, runHydrated, run?.brief?.startedAt, run?.brief?.planned, beginWith, autoStart]);

  /** Start, from the products card: the extra products ticked. */
  const start = React.useCallback(
    (picked: string[]) => {
      if (!setup || setup.status !== "asking") return false;
      const cost = perProduct * (1 + picked.length);
      if (!canAfford(cost)) {
        setShort(true);
        return false;
      }
      if (flow.answerSetup({ projectId: setup.addTo ?? "", projectName: "", picked }) === false) return false;
      answered.current = true;
      update((r) => ({ ...r, chosen: ["primary", ...picked], startedAt: Date.now() }));
      return true;
    },
    [setup, perProduct, canAfford, flow, update],
  );
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- credits bought in the Buy credits dialog clear the note
    if (short && (ask ? canAfford(ask.cost) : canAfford(perProduct) && setup?.companions.length === 0)) setShort(false);
  }, [short, canAfford, perProduct, setup, ask]);

  // ── answering IDEEZA AI's questions ──────────────────────────────
  /** Writes answers, says them as your message ("Size" over it, as the card's answers are said), and moves the card to
   *  the next question waiting (or Review). */
  const putAnswers = React.useCallback(
    (next: BriefAnswers, said: string, label: string, opts?: { at?: string }) => {
      if (!brief || !ask) return;
      update((r) => {
        const now = Date.now();
        const left = pendingOf(liveRoundsOf(ask.rounds, next), next);
        const rec = { ...(r.brief ?? { answers: {} }), answers: next, at: opts?.at ?? left[0]?.id ?? "plan" };
        return say({ ...r, brief: rec }, {
          id: newId("m"),
          kind: "user",
          at: now,
          text: said,
          reply: { kind: "question", label, productId: "primary" },
        });
      });
    },
    [brief, ask, update],
  );
  /** An answer from the card: the options picked, and your own words for "Something else…". */
  const answerAsk = React.useCallback(
    (questionId: string, picked: string[], other?: string) => {
      if (!ask) return;
      const q = ask.asked.find((x) => x.id === questionId);
      if (!q) return;
      const a: BriefAnswer = { picked, ...(other?.trim() ? { other: other.trim() } : null), by: "you" };
      putAnswers({ ...ask.answers, [q.id]: a }, answerWords(q, a), q.header);
    },
    [ask, putAnswers],
  );
  /** "Use my picks" (Esc): every question left takes IDEEZA AI's pick. `words` are what the maker pressed (the phone's
   *  "Choose the rest for me"), said as their message. */
  const myPicks = React.useCallback(
    (words?: string) => {
      if (!ask || !ask.pending.length) return;
      const next = withMyPicks(ask.rounds, ask.answers);
      putAnswers(next, words ?? "Use your picks", ask.pending.map((q) => q.header).join(", "), { at: "plan" });
    },
    [ask, putAnswers],
  );
  /** Words typed in the chat box while questions wait: each question they name is answered (ChatGPT's way). */
  const answerTyped = React.useCallback(
    (text: string): boolean => {
      if (!ask) return false;
      const res = typedAnswersOf(ask.rounds, ask.answers, text, ask.at === "plan" ? undefined : ask.at);
      if (!res.answered.length) return false;
      const label = res.answered.map((id) => ask.asked.find((q) => q.id === id)?.header ?? id).join(", ");
      putAnswers(res.answers, text.trim(), label);
      return true;
    },
    [ask, putAnswers],
  );
  /** Brings a question onto the card again (a Change, a tab). */
  const openAsk = React.useCallback(
    (id: string) => update((r) => ({ ...r, brief: { ...(r.brief ?? { answers: {} }), at: id } })),
    [update],
  );
  /** A product of "Also makes" in or out. */
  const toggleAlso = React.useCallback(
    (id: string) => {
      if (!ask) return;
      const off = ask.off.includes(id) ? ask.off.filter((x) => x !== id) : [...ask.off, id];
      update((r) => ({ ...r, brief: { ...(r.brief ?? { answers: {} }), off } }));
    },
    [ask, update],
  );
  /** Start, from What I'll make, once every question has its answer. */
  const startAsk = React.useCallback(() => {
    if (!ask || !ask.done) return false;
    return beginWith(ask.brief, ask.rounds, ask.answers, ask.making, ask.asked.length > 0);
  }, [ask, beginWith]);

  // ── thinking about the answers, once a round is in (owner 2026-12-08) ──
  // Its steps show as it works (your answers, what they change, what is still open); then it asks the next round, or
  // says the plan. An answer changed later (a Change on the plan) is thought about again the same way.
  const thinkingFor = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!ask || !setup || ask.pending.length || ask.done || !ask.asked.length) return;
    if (thinkingFor.current === ask.key) return;
    thinkingFor.current = ask.key;
    const { key, rounds, answers: given } = ask;
    const steps = thinkStepsOf(rounds, given);
    const started = Date.now();
    const again = !!run?.brief?.planned;
    const names = [setup.productName?.trim() || ask.brief.product, ...ask.making.map((c) => c.name)];
    update((r) => ({ ...r, brief: { ...(r.brief ?? { answers: given }), thinking: { at: started, key, steps } } }));
    void (async () => {
      const next = await nextRoundOf(setup.prompt, ask.brief, rounds, given);
      const wait = started + steps.reduce((t, x) => t + x.ms, 0) - Date.now();
      if (wait > 0) await new Promise((done) => window.setTimeout(done, wait));
      update((r) => {
        const rec = r.brief;
        if (!rec || rec.startedAt || rec.thinking?.key !== key) return r;
        if (answersKey(rec.answers) !== key) return { ...r, brief: { ...rec, thinking: undefined } };
        const n = (rec.thoughts ?? 0) + 1;
        const text = next.length ? moreWords(next) : planWords(names, again);
        const brief2 = next.length
          ? { ...rec, thinking: undefined, thoughts: n, rounds: [...rounds, next], at: next[0].id }
          : { ...rec, thinking: undefined, thoughts: n, planned: key, at: "plan" };
        return say({ ...r, brief: brief2 }, { id: newId("m"), kind: "status", at: Date.now(), text, thinking: thoughtSteps(steps, next) }, `think:${n}`);
      });
    })();
  }, [ask, setup, run?.brief?.planned, update]);

  // ── the build starts by itself once every chosen picture is ready ──
  const booking = React.useRef(false);
  const [blockedProduct, setBlockedProduct] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!chat || job || booking.current || stage !== "drawing" || !chosenIds.length) return;
    const all = chosenIds.map((id) => latestTurn(drawings, id));
    if (all.some((t) => !t || t.status !== "ready")) return;
    booking.current = true;
    void (async () => {
      const g = await flow.prepareBuild();
      if (g && "gate" in g) {
        const res = await flow.confirmBuild(g.gate);
        if (!res.booked) {
          booking.current = false;
          if (res.blocked) setBlockedProduct(res.blocked);
        }
      } else {
        booking.current = false;
        if (g && "blocked" in g) setBlockedProduct(g.blocked);
      }
    })();
  }, [chat, job, stage, chosenIds, drawings, flow]);

  // ── the products, as every part of the page shows them ──────────
  // Every issue the checks found, with where it stands; only the open ones wait for the maker.
  const issues = React.useMemo(() => (job && stage === "done" ? issueRows(job, run) : []), [job, stage, run]);
  const openIssues = React.useMemo(() => issues.filter((i) => i.state === "open"), [issues]);
  const products: WorkspaceProduct[] = React.useMemo(() => {
    const ids = job ? productsOf(job).map((p) => p.id) : chosenIds.length ? chosenIds : ["primary"];
    return ids.map((id) => {
      const booked = job ? productsOf(job).find((p) => p.id === id) : undefined;
      const t = latestTurn(drawings, id);
      const concept: WorkspaceProduct["conceptStatus"] = t ? t.status : "none";
      const name =
        booked?.title ||
        (id === "primary" ? setup?.productName : setup?.companions.find((c) => c.id === id)?.name) ||
        chat?.title ||
        "Your product";
      return {
        id,
        name,
        description: booked?.description || (id === "primary" ? undefined : setup?.companions.find((c) => c.id === id)?.why) || undefined,
        imageUrl: booked?.conceptImageUrl || t?.imageUrl,
        conceptStatus: concept,
        line: productLine({ concept, items: booked ? booked.items : null, jobQueued: job?.status === "queued" }),
        openQuestions: openQuestions(run, id).length,
        issues: openIssues.filter((r) => r.productId === id).length,
        booked,
      };
    });
  }, [job, chosenIds, drawings, setup, chat, run, openIssues]);

  const open = openQuestions(run);
  const headline = ask
    ? { tone: "needs" as const, text: ask.done ? "Ready to start" : ask.thinking ? "Thinking about your answers" : "Waiting for your answers" }
    : headlineOf({
    stage,
    open,
    failed: products
      .filter((p) => p.line.phase === "failed" || p.line.phase === "concept-failed")
      .map((p) => (products.length > 1 ? `${p.name}: ${p.line.text.charAt(0).toLowerCase()}${p.line.text.slice(1)}` : p.line.text)),
    building:
      products.length === 1
        ? products[0].line.text
        : `Building ${products.length} products · ${products.reduce((s, p) => s + p.line.done, 0)} of ${products.reduce((s, p) => s + p.line.total, 0)} pieces ready`,
    changing: (() => {
      const c = run?.changes.find((x) => x.status === "running" && x.phase === "drawing");
      return c ? `Drawing the new look of ${c.productName}` : undefined;
    })(),
    issues: openIssues.length,
    reviewed: issues.filter((i) => i.state === "kept").length,
  });

  // ── the conversation: each milestone said once ──────────────────
  React.useEffect(() => {
    if (!runHydrated || !chat) return;
    update((r0) => {
      let r = r0;
      const now = Date.now();
      const status = (key: string, text: string, productId?: string, tone?: "error") => {
        r = say(r, { id: newId("m"), kind: "status", at: now, text, productId, ...(tone ? { tone } : null) }, key);
      };
      const result = (key: string, text: string, productId: string, tab: TabKey) => {
        r = say(r, { id: newId("m"), kind: "result", at: now, text, productId, tab }, key);
      };
      if (setup && setup.status !== "loading" && setup.brief) {
        // The questions before the drawing: what IDEEZA AI read, then what it asks (or that it needs nothing).
        // The rounds after it are said by its thinking (`think:n`), each once.
        const b = setup.brief;
        status("read", readWords(b));
        const first = roundsOf(b, null)[0];
        if (first.length) status("asks", askWords(b, first.length));
        else {
          const also = setup.addTo ? [] : alsoMakesOf(b, [first], EMPTY_ANSWERS, setup.companions);
          status("asks", `Your idea says what I need. I'll make ${listNames([b.product, ...also.map((c) => c.name)])}.`);
        }
      } else if (setup && setup.status !== "loading") {
        const main = setup.productName || chat.title;
        if (setup.companions.length && setup.status === "asking") {
          status(
            "read",
            `I read your idea: ${main}, with ${setup.companions.length === 1 ? "one more product" : `${setup.companions.length} more products`} that work with it. Choose what to draw.`,
          );
        } else if (setup.status === "answered" || !setup.companions.length) {
          status("read", `I read your idea: ${main}.`);
        }
      }
      for (const id of chosenIds) {
        const t = latestTurn(drawings, id);
        const name = products.find((p) => p.id === id)?.name ?? "your product";
        // A new look's drawing is a change's: its card and its own result line say it.
        if (!t || t.kind === "refine") continue;
        if (t.status === "pending") status(`draw:${t.id}`, `Drawing the concept picture of ${name}.`, id);
        if (t.status === "ready") result(`drawn:${t.id}`, `${name}: the concept picture is ready.`, id, "concept");
        if (t.status === "failed")
          status(`drawfail:${t.id}`, `${name}: the picture didn't come out. No credits were used. Press Try again on its card.`, id, "error");
      }
      if (job) {
        const names = productsOf(job).map((p) => p.title || p.name);
        status(`book:${job.id}`, `Building ${listNames(names)}: the 3D Module, schematic, PCB, BOM, firmware and assembly.`);
        for (const p of productsOf(job)) {
          const name = p.title || p.name;
          for (const it of bookedItems(p.items)) {
            const at = it.endedAt ?? 0;
            if (it.status === "ready")
              result(
                `ready:${p.id}:${it.kind}:${at}`,
                `${name}: the ${pieceInSentence(it.kind)} is ready.`,
                p.id,
                it.kind as TabKey,
              );
            if (it.status === "failed")
              status(
                `fail:${p.id}:${it.kind}:${it.startedAt ?? 0}`,
                `${name}: the ${pieceInSentence(it.kind)} didn't finish. Trying it again on its tab uses no more credits.`,
                p.id,
                "error",
              );
          }
          // The power question, once its parts are ready. The run carries on.
          const parts = p.items.find((i) => i.kind === "parts");
          // Asked before the drawing (or said in the idea): never asked twice (D7).
          const powerSaid =
            p.id === "primary" &&
            !!setup?.brief &&
            briefPowerOf(setup.brief, roundsOf(setup.brief, r.brief?.rounds), r.brief?.answers ?? EMPTY_ANSWERS) !== null;
          if (parts?.status === "ready" && !powerSaid && !r.questions.some((q) => q.productId === p.id)) {
            const q = powerQuestion(p, quality, now);
            if (q) {
              r = { ...r, questions: [...r.questions, q] };
              r = say(r, { id: newId("m"), kind: "question", at: now, questionId: q.id }, `q:${q.id}`);
            }
          }
          // A first version of each product once it is built.
          const allReady = bookedItems(p.items).every((i) => i.status === "ready");
          if (allReady && !r.versions.some((v) => v.productId === p.id)) {
            const v: RunVersion = {
              n: 1,
              productId: p.id,
              label: "First build",
              at: now,
              parts: p.parts,
              spec: p.spec,
              summary: p.summary,
              conceptImageUrl: p.conceptImageUrl,
            };
            r = { ...r, versions: [...r.versions, v], current: { ...r.current, [p.id]: 1 } };
          }
        }
        // Changes that finished: every piece they redid is ready again.
        for (const c of r.changes) {
          if (c.status !== "running") continue;
          const p = productsOf(job).find((x) => x.id === c.productId);
          if (!p) continue;
          const redone = p.items.filter((i) => c.redoes.includes(i.kind) && i.status !== "skipped");
          if (!redone.every((i) => i.status === "ready" && (i.endedAt ?? 0) > c.at)) continue;
          const n = Math.max(0, ...r.versions.filter((v) => v.productId === p.id).map((v) => v.n)) + 1;
          const v: RunVersion = {
            n,
            productId: p.id,
            label: c.summary,
            at: now,
            parts: p.parts,
            spec: p.spec,
            summary: p.summary,
            conceptImageUrl: p.conceptImageUrl,
          };
          r = {
            ...r,
            changes: r.changes.map((x) => (x.id === c.id ? { ...x, status: "done" as const } : x)),
            versions: [...r.versions, v],
            current: { ...r.current, [p.id]: n },
          };
          r = say(
            r,
            {
              id: newId("m"),
              kind: "result",
              at: now,
              text: `${c.productName}: ${c.summary.charAt(0).toLowerCase()}${c.summary.slice(1)} — done. This is version ${n}.`,
              productId: p.id,
              tab: (c.redoes[0] ?? "3d") as TabKey,
            },
            `chgdone:${c.id}`,
          );
        }
        // Said once; what still waits is added to it live where it is shown (turns.tsx), so it never goes stale
        // after an answer or a review (review 2026-12-06).
        if (stage === "done") status(`done:${job.id}`, "Everything is built.");
      }
      return r;
    });
    // `update` writes only when something new was said: say() returns the same record otherwise.
  }, [runHydrated, chat, setup, chosenIds, drawings, products, job, stage, quality, update]);

  // ── answering a question ─────────────────────────────────────────
  const several = products.length > 1;
  const keepSuggested = React.useCallback(
    (questionId: string, words?: string) => {
      update((r) => {
        const q = r.questions.find((x) => x.id === questionId);
        if (!q || q.status !== "open") return r;
        const at = Date.now();
        // Your answer first, as your own message (typed: your own words); IDEEZA AI's line after it is its reply.
        const withYou = say(r, youAnswered(words ?? `Use ${q.suggested.name}`, replyToQuestion(q, several), at));
        const next = {
          ...withYou,
          questions: withYou.questions.map((x) => (x.id === questionId ? { ...x, status: "kept" as const, answeredAt: at } : x)),
        };
        return say(next, {
          id: newId("m"),
          kind: "status",
          at,
          text: `Kept ${q.suggested.name} for ${q.productName}. Ordering the board can go ahead.`,
          productId: q.productId,
        });
      });
    },
    [update, several],
  );

  /** Changes a product's power: the spec and parts as they will be, the pieces made from them redone. */
  const applyPower = React.useCallback(
    (
      productId: string,
      key: BatteryKey,
    ): { parts: ReturnType<typeof partsForBuild>; spec: ReturnType<typeof deriveSpec>; summary: string } | null => {
      if (!job) return null;
      const p = productsOf(job).find((x) => x.id === productId);
      if (!p) return null;
      const edits = { ...flow.editsFor(productId), battery: key };
      flow.editSpec(productId, edits);
      const t = latestTurn(
        drawings.filter((d) => d.status === "ready"),
        productId,
      );
      const concept = asConceptSummary(t?.concept);
      const base = concept?.parts ?? p.parts;
      const spec = deriveSpec(base, concept?.hints ?? {}, edits);
      const parts = partsForBuild(base, spec.battery, edits);
      return { parts, spec, summary: summaryFromParts(parts) };
    },
    [job, flow, drawings],
  );

  const [shortBy, setShortBy] = React.useState<number | null>(null);

  const runChange = React.useCallback(
    (change: RunChange, power?: BatteryKey, you?: RunMessage) => {
      if (!job) return false;
      if (!canAfford(change.credits)) {
        setShortBy(change.credits);
        return false;
      }
      if (change.credits > 0 && !charge(`${job.id}:change:${change.id}`, change.credits, "build")) {
        setShortBy(change.credits);
        return false;
      }
      setShortBy(null);
      if (power) {
        const next = applyPower(change.productId, power);
        if (next) history.setBuildProduct(job.id, change.productId, next);
      }
      const p = productsOf(job).find((x) => x.id === change.productId);
      const booked = p ? bookedItems(p.items).map((i) => i.kind) : [];
      for (const k of change.redoes) if (booked.includes(k)) history.retryBuildItem(job.id, k, change.productId);
      const at = Date.now();
      update((r) => {
        const exists = r.changes.some((c) => c.id === change.id);
        const changes = exists
          ? r.changes.map((c) => (c.id === change.id ? { ...c, status: "running" as const, at } : c))
          : [...r.changes, { ...change, status: "running" as const, at }];
        // The change card itself says it is running; no second line for it. A part picked on a
        // question card had no card yet: it gets one here, so the run shows it working — after your answer
        // (`you`), said as your own message, only once the change really starts (not when credits fall short).
        if (exists) return { ...r, changes };
        const said = you ? say({ ...r, changes }, { ...you, at }) : { ...r, changes };
        return say(said, { id: newId("m"), kind: "change", at, changeId: change.id });
      });
      return true;
    },
    [job, canAfford, charge, applyPower, history, update],
  );

  /** "Pick another part": the price was on the option's button, so pressing it is the go-ahead. */
  const pickOther = React.useCallback(
    (questionId: string, optionId: string, words?: string) => {
      const q = run?.questions.find((x) => x.id === questionId);
      const opt = q?.others.find((o) => o.id === optionId);
      if (!q || !opt || !job) return false;
      const p = productsOf(job).find((x) => x.id === q.productId);
      const booked = p ? bookedItems(p.items).map((i) => i.kind) : [];
      const change: RunChange = {
        id: newId("chg"),
        productId: q.productId,
        productName: q.productName,
        ask: `Use ${opt.name}`,
        summary: `Power changed to ${opt.name}`,
        redoes: POWER_REDOES.filter((k) => booked.includes(k)),
        keeps: keepsOf(POWER_REDOES, booked),
        credits: opt.credits,
        status: "proposed",
        at: Date.now(),
        part: { name: opt.name, replaces: q.suggested.name },
      };
      if (!runChange(change, optionId as BatteryKey, youAnswered(words ?? `Use ${opt.name}`, replyToQuestion(q, several), Date.now(), changeQuality)))
        return false;
      update((r) => ({
        ...r,
        questions: r.questions.map((x) =>
          x.id === questionId ? { ...x, status: "picked" as const, pickedId: optionId, answeredAt: Date.now() } : x,
        ),
      }));
      return true;
    },
    [run, job, runChange, update, several, changeQuality],
  );

  // ── an issue (#15 #17): fix it, or keep it as it is ──────────────
  /** What Fix it would redo on this issue's product, and its price at the composer's quality. */
  const issueFix = React.useCallback(
    (row: IssueRow): { redoes: BuildItemKind[]; keeps: BuildItemKind[]; credits: number } | null => {
      if (!row.fix || !job) return null;
      const p = productsOf(job).find((x) => x.id === row.productId);
      const booked = p ? bookedItems(p.items).map((i) => i.kind) : [];
      const redoes = row.fix.redoes.filter((k) => booked.includes(k));
      if (!redoes.length) return null;
      return { redoes, keeps: keepsOf(redoes, booked), credits: redoCost(redoes, changeQuality) };
    },
    [job, changeQuality],
  );

  /** Fix it: the price was on the button, so pressing it is the go-ahead (as Pick another part). */
  const fixIssue = React.useCallback(
    (key: string, words?: string) => {
      const row = issues.find((i) => i.key === key);
      const plan = row ? issueFix(row) : null;
      if (!row?.fix || !plan) return false;
      const change: RunChange = {
        id: newId("chg"),
        productId: row.productId,
        productName: row.productName,
        ask: row.problem,
        summary: row.fix.summary,
        redoes: plan.redoes,
        keeps: plan.keeps,
        credits: plan.credits,
        status: "proposed",
        at: Date.now(),
        issueKey: key,
      };
      return runChange(change, undefined, youAnswered(words ?? "Fix it", replyToIssue(row, several), Date.now(), changeQuality));
    },
    [issues, issueFix, runChange, several, changeQuality],
  );

  /** Keep it as is (or Got it, for a check that hasn't run): it stops waiting, the conversation says so. */
  const keepIssue = React.useCallback(
    (key: string, words?: string) => {
      const row = issues.find((i) => i.key === key);
      if (!row) return;
      update((r) => {
        if (r.reviewed?.includes(key)) return r;
        const at = Date.now();
        // Your answer (the button's own words), then IDEEZA AI's reply.
        const withYou = say(r, youAnswered(words ?? (row.fix ? "Keep it as is" : "Got it"), replyToIssue(row, several), at));
        return say(
          { ...withYou, reviewed: [...(withYou.reviewed ?? []), key] },
          {
            id: newId("m"),
            kind: "status",
            at,
            text: row.fix
              ? `${row.productName} · ${row.place}: kept as it is.`
              : `${row.productName} · ${row.place}: noted. This check runs later.`,
            productId: row.productId,
          },
        );
      });
    },
    [issues, update, several],
  );

  // ── the composer: a change, worked out, then priced before it runs (#16) ─────────
  // Owner 2026-12-06: "it should feel real" — IDEEZA AI first thinks it through in the open (reads the ask,
  // finds the picked part or looks over the 3D model, sees what it touches, what to redo, the price), then
  // says what it will do and what it costs. A part picked in the 3D model rides with the message as a tag.
  const propose = React.useCallback(
    (text: string, productId: string, part?: PickedPartTag | null, piece?: TabKey | null) => {
      if (!job) return;
      const p = productsOf(job).find((x) => x.id === productId) ?? productsOf(job)[0];
      const kind = piece && !part ? kindForPiece(piece, changeKindFor(text)) : changeKindFor(text, part);
      const booked = bookedItems(p.items).map((i) => i.kind);
      const redoes = CHANGE_REDOES[kind].filter((k) => booked.includes(k));
      const credits = redoCost(redoes, changeQuality) + (kind === "look" ? CONCEPT_COST : 0);
      const name = p.title || p.name;
      const summary = part
        ? `${part.name}: ${text.trim()}`
        : piece
          ? `${piece === "concept" ? "Concept" : PIECE_NAME[piece as BuildItemKind]}: ${text.trim()}`
          : kind === "look"
          ? `New look: ${text.trim()}`
          : kind === "power"
            ? `Power: ${text.trim()}`
            : kind === "board"
              ? `PCB: ${text.trim()}`
              : `Code: ${text.trim()}`;
      const keeps = keepsOf(redoes, booked);
      const size = p.spec?.size;
      const thinking = thinkingOf({
        ask: text.trim(),
        productName: name,
        kind,
        part,
        modelParts: p.parts?.length ?? 0,
        modelSize: size ? `${size.l} × ${size.w} × ${size.h} mm` : undefined,
        redoes,
        keeps,
        drawing: kind === "look",
        credits,
        qualityLabel: QUALITY_INFO[changeQuality].label,
      });
      const at = Date.now();
      const change: RunChange = {
        id: newId("chg"),
        productId: p.id,
        productName: name,
        ask: text.trim(),
        summary,
        redoes,
        keeps,
        credits,
        status: "thinking",
        at,
        quality: changeQuality,
        thinking,
        thoughtAt: at + thinking.reduce((s, x) => s + x.ms, 0),
        ...(part
          ? {
              target: {
                id: part.id,
                name: part.name,
                ref: part.ref,
                system: part.system,
                ...(part.size ? { size: part.size } : null),
                ...(part.material ? { material: part.material } : null),
                ...(part.from ? { from: part.from } : null),
              },
            }
          : null),
        ...(kind === "look" ? { drawing: true } : null),
      };
      update((r) => {
        const withUser = say(r, {
          id: newId("m"),
          kind: "user",
          at,
          text: text.trim(),
          quality: changeQuality,
          ...(change.target ? { part: change.target } : null),
          ...(piece && !part ? { piece } : null),
        });
        return say(
          { ...withUser, changes: [...withUser.changes, change] },
          { id: newId("m"), kind: "change", at: Date.now(), changeId: change.id },
        );
      });
    },
    [job, changeQuality, update],
  );

  /** Your go-ahead as your own message (typed "go", or Go · n credits pressed), before the change starts. Only a
   *  message that asks for paid work carries the quality under it (D11): a go, a no or a continue costs nothing. */
  const sayYou = React.useCallback(
    (words: string) => update((r) => say(r, { id: newId("m"), kind: "user", at: Date.now(), text: words })),
    [update],
  );

  /** Edit manually saved (owner 2026-12-06): the conversation keeps that the piece was changed by hand, once. */
  const handEdited = React.useCallback(
    (text: string, productId: string, key: string) =>
      update((r) => say(r, { id: newId("m"), kind: "status", at: Date.now(), text, productId }, key)),
    [update],
  );

  /** The board's design check ran on the PCB shown (owner 2026-12-08). Kept once per version and result; the
   *  conversation says how it went, so the Board's issue going away (or a new one coming) is never a surprise. */
  const boardChecked = React.useCallback(
    (productId: string, problems: string[], again = false) =>
      update((r) => {
        const v = r.current[productId] ?? 1;
        const was = r.boardChecks?.[productId];
        const same = !!was && was.v === v && was.problems.join("\n") === problems.join("\n");
        // Run again with the same result: only when it ran changes; nothing new to say.
        if (same && again) return { ...r, boardChecks: { ...r.boardChecks, [productId]: { ...was, at: Date.now() } } };
        if (same) return r;
        const at = Date.now();
        const name = products.find((p) => p.id === productId)?.name;
        const who = name ? `${name} · ` : "";
        const n = problems.length;
        const text = n
          ? `${who}PCB: the design check found ${n === 1 ? "a problem" : `${n} problems`}. They are under Issues to review.`
          : `${who}PCB: the design check passed, no problems.`;
        return {
          ...say(r, { id: newId("m"), kind: "result", at, text, productId, tab: "pcb" }),
          boardChecks: { ...r.boardChecks, [productId]: { v, at, problems } },
        };
      }),
    [update, products],
  );

  const confirmChange = React.useCallback(
    (changeId: string, words?: string) => {
      const c = run?.changes.find((x) => x.id === changeId);
      if (!c || c.status !== "proposed" || !job) return;
      if (words) sayYou(words);
      // A new look is drawn first (its own credit, taken by the drawing); the 3D model and assembly
      // are redone from the new picture once it lands (the effect below), never from the old one.
      if (c.drawing || c.summary.startsWith("New look")) {
        const t = latestTurn(
          drawings.filter((d) => d.status === "ready"),
          c.productId,
        );
        if (t) {
          if (!canAfford(c.credits)) {
            setShortBy(c.credits);
            return;
          }
          const redo = c.credits - CONCEPT_COST;
          if (redo > 0 && !charge(`${job.id}:change:${c.id}`, redo, "build")) {
            setShortBy(c.credits);
            return;
          }
          setShortBy(null);
          if (!flow.refine(t.id, c.ask)) {
            // The drawing couldn't start (offline, or the balance moved): nothing is redone.
            if (redo > 0) refund(`${job.id}:change:${c.id}`);
            setShortBy(c.credits);
            return;
          }
          const at = Date.now();
          update((r) => ({
            ...r,
            changes: r.changes.map((x) => (x.id === c.id ? { ...x, status: "running" as const, phase: "drawing" as const, at } : x)),
          }));
          return;
        }
      }
      runChange(c);
    },
    [run, job, drawings, flow, runChange, canAfford, charge, refund, update, sayYou],
  );

  const cancelChange = React.useCallback(
    (changeId: string, words?: string) => {
      if (words) sayYou(words);
      update((r) => ({
        ...r,
        // After the maker's own words, so "Cancelled" answers them.
        changes: r.changes.map((c) =>
          c.id === changeId && c.status === "proposed" ? { ...c, status: "cancelled" as const, cancelledAt: Date.now() + 1 } : c,
        ),
      }));
    },
    [update, sayYou],
  );

  /** Stop: a change still being worked out ends there; nothing was charged. */
  const stopChange = React.useCallback(
    (changeId: string) => {
      update((r) => ({
        ...r,
        changes: r.changes.map((c) =>
          c.id === changeId && c.status === "thinking" ? { ...c, status: "cancelled" as const, stopped: true, stoppedAt: Date.now() } : c,
        ),
      }));
    },
    [update],
  );

  // A change being worked out is priced once its steps are through (also after a reload part way).
  const thinkingIds = (run?.changes ?? [])
    .filter((c) => c.status === "thinking")
    .map((c) => `${c.id}@${c.thoughtAt ?? c.at}`)
    .join(",");
  React.useEffect(() => {
    if (!thinkingIds) return;
    const due = thinkingIds.split(",").map((s) => {
      const [id, at] = s.split("@");
      return { id, at: Number(at) };
    });
    const timers = due.map(({ id, at }) =>
      window.setTimeout(
        () =>
          update((r) => ({
            ...r,
            changes: r.changes.map((c) => (c.id === id && c.status === "thinking" ? { ...c, status: "proposed" as const } : c)),
          })),
        Math.max(0, at - Date.now()),
      ),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [thinkingIds, update]);

  // A new look lands: the product takes the new picture, then its pieces are redone from it.
  // A drawing that didn't come out redoes nothing and gives the pieces' credits back.
  const landed = React.useRef(new Set<string>());
  React.useEffect(() => {
    if (!job || !run) return;
    for (const c of run.changes) {
      if (c.status !== "running" || c.phase !== "drawing" || landed.current.has(c.id)) continue;
      const t = latestTurn(drawings, c.productId);
      // No new drawing a while after the change started (the page closed before it began): it
      // never started, so it ends like one that didn't come out.
      const never = (!t || t.ts < c.at - 1000) && Date.now() - c.at > 10_000;
      if (!never && (!t || t.ts < c.at - 1000 || t.status === "pending")) continue;
      landed.current.add(c.id);
      const p = productsOf(job).find((x) => x.id === c.productId);
      const booked = p ? bookedItems(p.items).map((i) => i.kind) : [];
      const at = Date.now();
      if (!never && t && t.status === "ready" && t.imageUrl) {
        history.setBuildProduct(job.id, c.productId, { conceptImageUrl: t.imageUrl });
        for (const k of c.redoes) if (booked.includes(k)) history.retryBuildItem(job.id, k, c.productId);
        update((r) =>
          say(
            { ...r, changes: r.changes.map((x) => (x.id === c.id ? { ...x, phase: undefined, at } : x)) },
            {
              id: newId("m"),
              kind: "result",
              at,
              text: `The new look of ${c.productName} is drawn.`,
              productId: c.productId,
              tab: "concept",
            },
          ),
        );
      } else {
        refund(`${job.id}:change:${c.id}`);
        update((r) =>
          say(
            {
              ...r,
              changes: r.changes.map((x) => (x.id === c.id ? { ...x, status: "cancelled" as const, phase: undefined, failed: true } : x)),
            },
            {
              id: newId("m"),
              kind: "status",
              at,
              text: `The new look of ${c.productName} didn't draw, so nothing else was redone. Its credits are back. Ask again to try once more.`,
              productId: c.productId,
              tone: "error",
            },
          ),
        );
      }
    }
  }, [job, run, drawings, history, update, refund]);

  // ── Stop and continue (D8): a build or a change at work pauses where it is ──────────
  /** The build (or a change redoing pieces) is moving now: Stop can pause it. */
  const working = !!job && isWorkingBuild(job) && !job.pausedAt;
  const paused = !!job?.pausedAt;
  /** Stop: a change still being worked out ends (nothing was charged); a build pauses where it is — nothing more is
   *  charged and nothing comes back, "continue" carries it on. */
  const stop = React.useCallback(() => {
    const thinking = run?.changes.find((c) => c.status === "thinking");
    if (thinking) {
      update((r) => ({
        ...r,
        changes: r.changes.map((c) =>
          c.id === thinking.id ? { ...c, status: "cancelled" as const, stopped: true, stoppedAt: Date.now() } : c,
        ),
      }));
      return;
    }
    if (!job || !working) return;
    history.setBuildPaused(job.id, true);
    update((r) => say(r, { id: newId("m"), kind: "status", at: Date.now(), text: "Stopped by the person.", stopped: true }));
  }, [run, job, working, history, update]);

  const resume = React.useCallback(
    (words: string) => {
      if (!job?.pausedAt) return;
      sayYou(words);
      history.setBuildPaused(job.id, false);
    },
    [job, history, sayYou],
  );

  /** "try again": every piece of the product that didn't finish, and its picture if it didn't come out — free. */
  const retryFailed = React.useCallback(
    (productId: string, words: string) => {
      sayYou(words);
      const t = latestTurn(drawings, productId);
      if (t?.status === "failed") flow.regenerate(t.id);
      if (!job) return;
      const p = productsOf(job).find((x) => x.id === productId);
      for (const it of p?.items ?? []) if (it.status === "failed") history.retryBuildItem(job.id, it.kind, productId);
    },
    [sayYou, drawings, flow, job, history],
  );

  // ── versions (#16): restoring is free ────────────────────────────
  const restore = React.useCallback(
    (v: RunVersion) => {
      if (!job) return;
      history.setBuildProduct(job.id, v.productId, {
        parts: v.parts,
        spec: v.spec,
        summary: v.summary,
        conceptImageUrl: v.conceptImageUrl,
      });
      if (v.spec) flow.editSpec(v.productId, { ...flow.editsFor(v.productId), battery: v.spec.battery });
      update((r) =>
        say(
          { ...r, current: { ...r.current, [v.productId]: v.n } },
          {
            id: newId("m"),
            kind: "status",
            at: Date.now(),
            text: `Restored version ${v.n} of ${products.find((p) => p.id === v.productId)?.name ?? "the product"}. Free.`,
            productId: v.productId,
          },
        ),
      );
    },
    [job, history, flow, update, products],
  );

  /** Try again on a picture that didn't come out — free: the first drawing is in the price. */
  const redraw = React.useCallback(
    (productId: string) => {
      const t = latestTurn(drawings, productId);
      if (t) flow.regenerate(t.id);
    },
    [drawings, flow],
  );

  /** A message typed in the composer: a go-ahead or no for the priced change, an answer to the question waiting, a
   *  fix or a keep for the issue (the piece tagged with "/" first), "continue" after Stop, "try again" — else a change,
   *  worked out and priced before anything runs (D6). Returns false when nothing could take it, "later" for a change
   *  while the build is still at work or stopped (changes open once it finishes). */
  const talk = React.useCallback(
    (text: string, at: { productId: string | null; piece?: TabKey | null; part?: PickedPartTag | null }): boolean | "later" => {
      const words = text.trim();
      if (!words) return false;
      const pid = at.productId;
      const proposed = [...(run?.changes ?? [])].reverse().find((c) => c.status === "proposed" && (!pid || c.productId === pid));
      const q = openQuestions(run, pid ?? undefined)[0] ?? null;
      const scoped = openIssues.filter((i) => !pid || i.productId === pid);
      const issue = (at.piece ? scoped.find((i) => i.piece === at.piece) : undefined) ?? scoped[0] ?? null;
      const target = pid ? products.find((p) => p.id === pid) : products[0];
      const failed = !!target && (target.conceptStatus === "failed" || !!target.booked?.items.some((i) => i.status === "failed"));
      const intent = replyIntentOf(words, {
        proposed: !!proposed,
        question: q ? { suggested: q.suggested.name, options: q.others.map((o) => ({ id: o.id, name: o.name })) } : null,
        issue: issue ? { fixable: !!issueFix(issue) } : null,
        paused,
        failed,
      });
      switch (intent.kind) {
        case "resume":
          resume(words);
          return true;
        case "go":
          if (proposed) confirmChange(proposed.id, words);
          return !!proposed;
        case "cancel":
          if (proposed) cancelChange(proposed.id, words);
          return !!proposed;
        case "keepSuggested":
          if (q) keepSuggested(q.id, words);
          return !!q;
        case "pickOther":
          if (q) pickOther(q.id, intent.id, words);
          return !!q;
        case "fixIssue":
          return issue ? fixIssue(issue.key, words) : false;
        case "keepIssue":
          if (issue) keepIssue(issue.key, words);
          return !!issue;
        case "retry":
          if (target) retryFailed(target.id, words);
          return !!target;
        default:
          if (!job || !target) return false;
          if (isWorkingBuild(job)) return "later";
          propose(words, target.id, at.part ?? null, at.piece ?? null);
          return true;
      }
    },
    [
      run,
      openIssues,
      products,
      issueFix,
      paused,
      resume,
      confirmChange,
      cancelChange,
      keepSuggested,
      pickOther,
      fixIssue,
      keepIssue,
      retryFailed,
      job,
      propose,
    ],
  );

  return {
    flow,
    chat,
    job,
    run,
    setup,
    idea,
    stage,
    products,
    headline,
    open,
    issues,
    openIssues,
    quality,
    perProduct,
    changeQuality,
    setChangeQuality,
    balance,
    /** The credits store has loaded: before it, the balance reads 0 and says nothing. */
    creditsReady: creditsHydrated,
    short,
    shortBy,
    startCost: ask ? ask.cost : stage === "choosing" ? startCost : null,
    setStartCost,
    blockedProduct,
    hydrated: flow.hydrated && runHydrated,
    start,
    /** IDEEZA AI's questions before it draws, while they wait for Start; null otherwise. */
    ask,
    answerAsk,
    answerTyped,
    myPicks,
    openAsk,
    toggleAlso,
    startAsk,
    keepSuggested,
    pickOther,
    propose,
    confirmChange,
    cancelChange,
    stopChange,
    issueFix,
    fixIssue,
    keepIssue,
    restore,
    redraw,
    working,
    paused,
    stop,
    resume,
    talk,
    handEdited,
    boardChecked,
    powerLabel,
    PIECE_ORDER,
  };
}

export type Run = ReturnType<typeof useRun>;
export type { AiRun };
