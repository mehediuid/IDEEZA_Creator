"use client";

// The conversation as an agent transcript (owner 2026-12-06: "more interactive, more agentic", on the dev team's
// "hardware-agents" screen; plan XqoVdZmhUGQ1WyYCR3PZRk, D3 D4 D6 D8 D11). What it shows, in time order:
//   • your words in the panel's chat bubble on the right, the quality they were sent at under them (D11);
//   • IDEEZA AI's work as tool calls, grouped between the things it says — "● 6 tool calls · Lamp (ctrl+o)" and the
//     last call under it, "└ route_board(Lamp) → 2-layer · 61 × 45 mm". Every call is one of the run's real steps:
//     reading the idea, drawing the picture, each piece of the build, the question asked, the checks, finishing,
//     and a change worked out, priced and redone. A group opens with a click or ctrl+o, and stays open while it
//     works (D4);
//   • what it says as plain prose after a ●, its key words in bold, the time on hover — no avatar, name or time per
//     turn (D3). A question is a bold sentence in it with what it recommends; the run carries on with that. A price
//     is said in it, and nothing runs until "go" or Go · n credits (D6). An issue is explained in it, with Fix it
//     priced and Keep it;
//   • "stopped: stopped by the person" where Stop was pressed (D8).
// Every answer can be typed (agent-words.ts) or pressed on its small text button.
//
// Drawn from DS tokens and parts: the Messages bubble, DS Tag, Spinner, CreditBadge, link buttons, DS type sizes.

import * as React from "react";
import { AlertCircleIcon, Cancel01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Spinner, linkVariants } from "@/components/ideeza";
import { CreditBadge } from "@/components/credits/credit-badge";
import { bubbleClass } from "@/components/messages/message-item";
import { useDates } from "@/lib/settings/use-dates";
import { QUALITY_INFO } from "@/lib/create/quality";
import { productsOf, type BuildItemKind, type BuildProduct, type ChatTurn } from "@/lib/create/history";
import { STEP_ORDER, planWordsOf, type IssueRow, pieceInSentence } from "@/lib/ai-run/status";
import { STEP_CALL, boldRuns, callArgs } from "@/lib/ai-run/agent-words";
import type { PickedPartTag, ReplyTo, RunChange, RunQuestion, TabKey } from "@/lib/ai-run/store";
import { boardLabel } from "@/lib/spec/format";
import { cn } from "@/lib/utils";
import { PartTag, PieceTag, RepliedTo } from "./turns";
import type { Run } from "./use-run";

type AssistantTurn = Extract<ChatTurn, { role: "assistant" }>;

// ─────────────────────────────── the model ───────────────────────────────

type CallState = "done" | "working" | "failed" | "stopped";
type Call = { key: string; at: number; name: string; args: string; result?: string; state: CallState; productId?: string };
type Act = { key: string; label: string; credits?: number; run: () => void };
type Entry =
  | {
      kind: "you";
      key: string;
      at: number;
      text: string;
      quality?: "low" | "medium" | "high";
      part?: PickedPartTag;
      piece?: TabKey;
      reply?: ReplyTo;
    }
  | { kind: "say"; key: string; at: number; text: string; tone?: "error"; acts?: Act[]; anchor?: string }
  | { kind: "call"; key: string; at: number; call: Call }
  | { kind: "stopped"; key: string; at: number };
type Group = { kind: "calls"; key: string; at: number; calls: Call[] };
type Shown = Exclude<Entry, { kind: "call" }> | Group;

/** Where an issue is explained in the conversation: a ⚠ on a piece tab brings it into view. */
export const issueAnchorOf = (key: string) => `ai-issue-${Array.from(key).reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7)}`;

/** In a tie, your words first, then the calls they started, then what IDEEZA AI says about them. */
const RANK: Record<Entry["kind"], number> = { you: 0, call: 1, say: 2, stopped: 2 };

const credits = (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "credit" : "credits"}`;
const listOf = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const pieceWord = (k: BuildItemKind) => (k === "3d" ? "3D model" : pieceInSentence(k));
const pieces = (ks: BuildItemKind[]) => listOf(ks.map(pieceWord));

/** The headline and the rest of a check's sentence ("Design rule checks have not run — this build …"). */
function splitLine(text: string): { head: string; rest: string } {
  const at = text.indexOf(" — ");
  if (at < 0) return { head: text, rest: "" };
  const rest = text.slice(at + 3).trim();
  return { head: text.slice(0, at), rest: rest.charAt(0).toUpperCase() + rest.slice(1) };
}

/** What a finished step made, in a few true words: the result of its call. */
function factOf(kind: BuildItemKind, p: BuildProduct): string {
  if (kind === "3d") {
    const s = p.spec?.size;
    return s ? `${s.l} × ${s.w} × ${s.h} mm` : "model ready";
  }
  if (kind === "parts") return `${p.parts.length} ${p.parts.length === 1 ? "part" : "parts"}`;
  if (kind === "pcb") return p.spec ? boardLabel(p.spec) : "board routed";
  if (kind === "wiring") return "schematic drawn";
  if (kind === "code") return "firmware written";
  return "fits the case";
}

/** A thinking step as the call it is (thinkingOf's steps, in its order). */
function thinkCall(text: string, c: RunChange): { name: string; args: string } {
  if (/^Reading/.test(text)) return { name: "read_request", args: callArgs(c.ask, 32) };
  if (/^Finding/.test(text)) return { name: "find_part", args: c.target ? `${c.target.ref}, ${c.productName}` : c.productName };
  if (/^Looking/.test(text)) return { name: "look_over_model", args: c.productName };
  if (/^Checking/.test(text)) return { name: "check_impact", args: c.productName };
  if (/price/i.test(text)) return { name: "price_change", args: c.productName };
  return { name: "plan_redo", args: c.productName };
}

/** The conversation's entries, in time order: your messages, IDEEZA AI's calls and its words. */
function entriesOf(r: Run, now: number): Entry[] {
  const run = r.run;
  const job = r.job;
  const out: Entry[] = [];
  const one = r.products.length <= 1;
  const nameOf = (id?: string) => r.products.find((p) => p.id === (id ?? "primary"))?.name ?? r.chat?.title ?? "your product";
  const paused = r.paused;
  const call = (c: Omit<Call, "key"> & { key?: string }) =>
    out.push({ kind: "call", key: c.key ?? `${c.name}:${c.args}:${c.at}`, at: c.at, call: { key: c.key ?? `${c.name}:${c.args}:${c.at}`, ...c } });

  // Reading the idea.
  const startedAt = run?.createdAt ?? r.chat?.createdAt ?? now;
  if (r.idea || r.chat) {
    call({
      key: "read_idea",
      at: startedAt,
      name: "read_idea",
      args: callArgs(r.idea?.text ?? r.chat?.title ?? "", 36),
      state: r.stage === "reading" ? "working" : "done",
      result: r.stage === "reading" ? undefined : `${r.products.length} ${r.products.length === 1 ? "product" : "products"}`,
    });
  }

  // Each picture drawn (a new look's too).
  for (const t of (r.chat?.turns ?? []).filter((x): x is AssistantTurn => x.role === "assistant")) {
    const id = t.companionOf ?? "primary";
    call({
      key: `draw:${t.id}`,
      at: t.ts,
      name: STEP_CALL.concept,
      args: t.kind === "refine" ? `${nameOf(id)}, new look` : nameOf(id),
      state: t.status === "pending" ? "working" : t.status === "failed" ? "failed" : "done",
      result: t.status === "ready" ? "picture ready" : t.status === "failed" ? "didn't come out" : undefined,
      productId: id,
    });
  }

  if (job) {
    const versions = run?.versions ?? [];
    for (const p of productsOf(job)) {
      const name = p.title || p.name;
      const kinds = STEP_ORDER.filter((k): k is BuildItemKind => k !== "concept" && !!p.items.find((i) => i.kind === k && i.status !== "skipped"));
      const first = versions.find((v) => v.productId === p.id && v.n === 1);
      const start = job.startedAt ?? job.createdAt;
      if (first) {
        // Built: each step of the first build, said once, in its order; a later change's redo is its own call.
        kinds.forEach((k, i) => {
          call({
            key: `build:${p.id}:${k}`,
            at: start + ((first.at - start) * (i + 1)) / (kinds.length + 2),
            name: STEP_CALL[k],
            args: name,
            state: "done",
            result: factOf(k, p),
            productId: p.id,
          });
        });
        // The checks, then the finish (the done line follows them).
        const rows = r.issues.filter((x) => x.productId === p.id);
        const board = rows.filter((x) => x.piece === "pcb");
        const rest = rows.filter((x) => x.piece !== "pcb");
        call({
          key: `drc:${p.id}`,
          at: first.at - 3,
          name: "run_drc",
          args: name,
          state: board.length ? "failed" : "done",
          result: board.length ? `blocked(${splitLine(board[0].problem).head})` : "passed",
          productId: p.id,
        });
        call({
          key: `interfaces:${p.id}`,
          at: first.at - 2,
          name: "check_interfaces",
          args: name,
          state: rest.length ? "failed" : "done",
          result: rest.length ? `blocked(${splitLine(rest[0].problem).head})` : "passed",
          productId: p.id,
        });
        call({
          key: `finish:${p.id}`,
          at: first.at - 1,
          name: "finish",
          args: name,
          state: "done",
          result: `${kinds.length} pieces built${rows.length ? ` · ${rows.length} ${rows.length === 1 ? "issue" : "issues"}` : ""}`,
          productId: p.id,
        });
      } else {
        // The first build at work: the steps started so far, live.
        for (const k of kinds) {
          const it = p.items.find((i) => i.kind === k)!;
          if (it.status === "pending" || it.status === "skipped") continue;
          const state: CallState =
            it.status === "ready" ? "done" : it.status === "failed" ? "failed" : paused ? "stopped" : "working";
          call({
            key: `build:${p.id}:${k}`,
            at: it.startedAt ?? start,
            name: STEP_CALL[k],
            args: name,
            state,
            result:
              state === "done" ? factOf(k, p) : state === "failed" ? "didn't finish" : state === "stopped" ? "stopped" : `${Math.round(it.progress)}%`,
            productId: p.id,
          });
        }
      }
    }
  }

  // The questions asked; the run never waits on them.
  for (const q of run?.questions ?? []) {
    const picked = q.others.find((o) => o.id === q.pickedId)?.name;
    call({
      key: `ask:${q.id}`,
      at: q.askedAt,
      name: "ask",
      args: q.topic,
      state: "done",
      result: q.status === "open" ? `going on with ${q.suggested.name}` : q.status === "kept" ? `kept ${q.suggested.name}` : `switched to ${picked}`,
      productId: q.productId,
    });
  }

  // Each change: worked out (its steps as calls), priced in words, then its pieces redone.
  for (const c of run?.changes ?? []) {
    const steps = c.thinking ?? [];
    const total = steps.reduce((s, x) => s + x.ms, 0);
    const thought = c.thoughtAt ?? c.at;
    let t = thought - total;
    const until = c.status === "thinking" ? now : c.stopped ? (c.stoppedAt ?? thought) : Infinity;
    for (const [i, s] of steps.entries()) {
      const end = t + s.ms;
      if (t > until) break;
      const done = end <= until;
      const { name, args } = thinkCall(s.text, c);
      call({
        key: `think:${c.id}:${i}`,
        at: t,
        name,
        args,
        state: done ? "done" : c.stopped ? "stopped" : "working",
        result: done ? callArgs(s.detail, 56) : c.stopped ? "stopped" : undefined,
        productId: c.productId,
      });
      t = end;
    }
    const plan = planWordsOf(c);
    const quality = QUALITY_INFO[c.quality ?? r.changeQuality].label;
    const priced = `${plan.replace(/ Nothing is charged until you say go\.$/, "")} That's **${credits(c.credits)}** at ${quality} quality — nothing is charged until you say **go**.`;
    if (c.status === "cancelled" && !c.stopped && !c.failed && c.thinking) {
      // Said no to: the price it was offered at stays where it was said, its choices gone.
      out.push({ kind: "say", key: `plan:${c.id}`, at: thought, text: priced });
    }
    if (c.status === "proposed") {
      out.push({
        kind: "say",
        key: `plan:${c.id}`,
        at: thought,
        text: priced,
        acts: [
          { key: "go", label: "Go", credits: c.credits, run: () => r.confirmChange(c.id, "Go") },
          { key: "cancel", label: "Cancel", run: () => r.cancelChange(c.id, "Cancel") },
        ],
      });
    } else if (c.status === "running" || c.status === "done") {
      // Started from a question or an issue it had no plan said: its words say what it does and what it cost.
      out.push({
        kind: "say",
        key: `plan:${c.id}`,
        at: c.thinking ? thought : c.at,
        text: c.thinking
          ? `${plan.replace(/ Nothing is charged until you say go\.$/, "")} **${credits(c.credits)}**.`
          : `${c.summary}: redoing the ${pieces(c.redoes)}${c.keeps.length ? `, keeping the ${pieces(c.keeps)}` : ""}. **${credits(c.credits)}**.`,
      });
      const p = job ? productsOf(job).find((x) => x.id === c.productId) : undefined;
      if (p && c.phase !== "drawing") {
        for (const k of STEP_ORDER) {
          if (k === "concept" || !c.redoes.includes(k)) continue;
          const it = p.items.find((i) => i.kind === k && i.status !== "skipped");
          if (!it) continue;
          const fresh = (it.startedAt ?? 0) >= c.at - 1000;
          const state: CallState =
            c.status === "done" || (it.status === "ready" && fresh)
              ? "done"
              : it.status === "failed"
                ? "failed"
                : it.status === "building"
                  ? paused
                    ? "stopped"
                    : "working"
                  : "stopped";
          if (c.status === "running" && it.status === "pending") continue;
          call({
            key: `redo:${c.id}:${k}`,
            // A finished change keeps its calls where it ran: a later change restarts the same pieces, and their new
            // start times must not pull this change's calls down into that one's group.
            at: c.status === "done" ? c.at + 1 : Math.max(c.at, it.startedAt ?? c.at) + 1,
            name: STEP_CALL[k],
            args: c.productName,
            state,
            result:
              state === "done" ? factOf(k, p) : state === "failed" ? "didn't finish" : state === "stopped" ? "stopped" : `${Math.round(it.progress)}%`,
            productId: c.productId,
          });
        }
      }
      const v = (run?.versions ?? []).find((x) => x.productId === c.productId && x.label === c.summary && x.at >= c.at);
      if (c.status === "done" && v) {
        out.push({
          kind: "say",
          key: `done:${c.id}`,
          at: v.at,
          text: `Done — this is **version ${v.n}**${one ? "" : ` of ${c.productName}`}: the ${pieces(c.redoes)} ${c.redoes.length === 1 ? "is" : "are"} redone${c.keeps.length ? `, the ${pieces(c.keeps)} kept` : ""}. Every earlier version is in the sliders, free to restore.`,
        });
      }
    } else if (c.status === "cancelled" && c.stopped) {
      out.push({ kind: "stopped", key: `stop:${c.id}`, at: c.stoppedAt ?? thought });
    } else if (c.status === "cancelled" && !c.failed) {
      out.push({ kind: "say", key: `cancel:${c.id}`, at: c.cancelledAt ?? thought + 1, text: "Cancelled. Nothing was charged." });
    }
  }

  // The messages: yours, and what IDEEZA AI said in words (its milestones are calls now).
  for (const m of run?.messages ?? []) {
    if (m.kind === "user") {
      out.push({
        kind: "you",
        key: m.id,
        at: m.at,
        text: m.text,
        quality: m.quality,
        part: m.part,
        piece: m.piece,
        reply: m.reply,
      });
      continue;
    }
    if (m.kind === "question") {
      const q = run?.questions.find((x) => x.id === m.questionId);
      if (q) out.push({ kind: "say", key: m.id, at: m.at, text: questionWords(q, one), acts: questionActs(q, r) });
      continue;
    }
    if (m.kind !== "status") continue;
    if (m.stopped) {
      out.push({ kind: "stopped", key: m.id, at: m.at });
      continue;
    }
    const text = m.text;
    if (/^I read your idea/.test(text)) {
      out.push({ kind: "say", key: m.id, at: m.at, text: readWords(r) });
      continue;
    }
    const pic = /^(.+): the picture didn't come out\./.exec(text);
    if (pic) {
      const p = r.products.find((x) => x.name === pic[1]);
      // Asked to try again only while it still hasn't come out; once drawn, the line stays as what happened.
      const still = !!p && p.conceptStatus === "failed";
      out.push({
        kind: "say",
        key: m.id,
        at: m.at,
        tone: "error",
        text: `The **picture**${one ? "" : ` of ${pic[1]}`} didn't come out. No credits were used.${still ? " Say **try again** to draw it again." : ""}`,
        acts: still && p ? [{ key: "retry", label: "Try again", run: () => r.talk("try again", { productId: p.id }) }] : undefined,
      });
      continue;
    }
    const fail = /^(.+): the (.+) didn't finish\./.exec(text);
    if (fail) {
      const p = r.products.find((x) => x.name === fail[1]);
      const still = p?.booked?.items.some((i) => i.status === "failed");
      out.push({
        kind: "say",
        key: m.id,
        at: m.at,
        tone: "error",
        text: `The **${fail[2]}**${one ? "" : ` of ${fail[1]}`} didn't finish.${still ? " Say **try again**: it uses no more credits, and the other pieces aren't touched." : ""}`,
        acts: p && still ? [{ key: "retry", label: "Try again", run: () => r.talk("try again", { productId: p.id }) }] : undefined,
      });
      continue;
    }
    if (/^Everything is built\b/.test(text)) {
      out.push({ kind: "say", key: m.id, at: m.at, text: doneWords(r) });
      // Each issue the checks found, explained here, with what to do about it.
      for (const row of r.issues) out.push(issueEntry(row, r, m.at, one));
      continue;
    }
    // Milestones said as calls: the start of drawing and building.
    if (/^Drawing the concept picture of /.test(text) || /^Building .+: the 3D model/.test(text)) continue;
    if (/didn't draw, so nothing else was redone/.test(text)) {
      out.push({ kind: "say", key: m.id, at: m.at, tone: "error", text: text.replace(/^The new look/, "The **new look**") });
      continue;
    }
    out.push({ kind: "say", key: m.id, at: m.at, text: plain(text, r) });
  }
  return out.sort((a, b) => a.at - b.at || RANK[a.kind] - RANK[b.kind]);
}

/** One product: its name in front of a line says nothing. */
function plain(text: string, r: Run): string {
  const one = r.products.length <= 1 ? r.products[0]?.name : undefined;
  if (!one) return text;
  for (const sep of [": ", " · "]) {
    if (text.startsWith(one + sep)) {
      const rest = text.slice(one.length + sep.length);
      return rest.charAt(0).toUpperCase() + rest.slice(1);
    }
  }
  return text;
}

/** The idea read, with what it costs before anything moves (#1): said once, in words. */
function readWords(r: Run): string {
  const main = r.setup?.productName || r.chat?.title || "your idea";
  const extra = r.setup?.companions.length ?? 0;
  if (r.setup?.status === "asking" && extra) {
    return `I read your idea: **${main}**, with ${extra === 1 ? "one more product" : `${extra} more products`} that work with it. Each is **${credits(r.perProduct)}** to draw and build — choose what to draw.`;
  }
  const n = r.products.length;
  return n > 1
    ? `I read your idea: **${main}**. Drawing and building the ${n} products is **${credits(r.perProduct * n)}**, their first pictures included. Starting now.`
    : `I read your idea: **${main}**. Drawing and building it is **${credits(r.perProduct)}**, the first picture included. Starting now.`;
}

/** The build's end with what still waits, worked out now (never stale after an answer). */
function doneWords(r: Run): string {
  const asks = r.open.length;
  const issues = r.openIssues.length;
  if (!asks && !issues) {
    const reviewed = r.issues.filter((i) => i.state !== "open").length;
    return reviewed ? `Everything is built. **${reviewed} ${reviewed === 1 ? "issue" : "issues"}** gone through.` : "Everything is built and checked.";
  }
  const waits = [
    asks ? `**${asks} ${asks === 1 ? "question" : "questions"}**` : null,
    issues ? `**${issues} ${issues === 1 ? "issue" : "issues"}**` : null,
  ]
    .filter(Boolean)
    .join(" and ");
  return `Everything is built. ${waits} ${asks + issues === 1 ? "waits" : "wait"} for you.`;
}

/** A question in the run's words: the question in bold, what it recommends and why; the run carries on with it. */
function questionWords(q: RunQuestion, one: boolean): string {
  const of = one ? "" : ` (${q.productName})`;
  const head = `**${q.text}**${of} I recommend **${q.suggested.name}** — ${q.suggested.detail}. ${q.reason}`;
  if (q.status !== "open") return head;
  const others = q.others.map((o) => `**${o.name}** (${credits(o.credits)})`).join(", ");
  return `${head} I'm carrying on with it: say **ok** to keep it${others ? `, or name another — ${others}` : ""}.`;
}

function questionActs(q: RunQuestion, r: Run): Act[] | undefined {
  if (q.status !== "open") return undefined;
  return [
    { key: "keep", label: `Use ${q.suggested.name}`, credits: 0, run: () => r.keepSuggested(q.id) },
    ...q.others.map((o) => ({ key: o.id, label: `Use ${o.name}`, credits: o.credits, run: () => r.pickOther(q.id, o.id) })),
  ];
}

/** An issue explained where the build ends: where, what, why, what to do — and Fix it priced or Keep it. */
function issueEntry(row: IssueRow, r: Run, at: number, one: boolean): Entry {
  const { head, rest } = splitLine(row.problem);
  const where = `the **${row.place}**${one ? "" : ` of ${row.productName}`}`;
  const plan = r.issueFix(row);
  const open = row.state === "open";
  const base = `On ${where}: **${head}**.${rest ? ` ${rest}` : ""} ${row.todo}`;
  const tail = !open
    ? row.state === "kept"
      ? " Kept as it is."
      : row.state === "fixed"
        ? " Fixed."
        : " Being fixed."
    : plan
      ? ` I can fix it for **${credits(plan.credits)}** — it redoes the ${pieces(plan.redoes)}. Say **fix it**, or **keep it** as it is.`
      : " Say **got it** and I'll note it.";
  return {
    kind: "say",
    key: `issue:${row.key}`,
    at,
    anchor: issueAnchorOf(row.key),
    text: `${base}${tail}`,
    acts: !open
      ? undefined
      : plan
        ? [
            { key: "fix", label: "Fix it", credits: plan.credits, run: () => r.fixIssue(row.key) },
            { key: "keep", label: "Keep it", run: () => r.keepIssue(row.key) },
          ]
        : [{ key: "got", label: "Got it", run: () => r.keepIssue(row.key) }],
  };
}

/** Consecutive calls become one group: what IDEEZA AI did between two things said. */
function shownOf(entries: Entry[]): Shown[] {
  const out: Shown[] = [];
  for (const e of entries) {
    if (e.kind !== "call") {
      out.push(e);
      continue;
    }
    const last = out[out.length - 1];
    if (last?.kind === "calls") last.calls.push(e.call);
    else out.push({ kind: "calls", key: `calls:${e.key}`, at: e.at, calls: [e.call] });
  }
  return out;
}

/** A clock for the live parts (a change being worked out, a build at work): a few ticks a second, only then. */
function useNow(active: boolean): number {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 400);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

// ─────────────────────────────── the view ───────────────────────────────

export function AgentConversation({ r }: { r: Run }) {
  const thinking = (r.run?.changes ?? []).some((c) => c.status === "thinking");
  const now = useNow(thinking);
  const shown = shownOf(entriesOf(r, now));
  const groups = shown.filter((s): s is Group => s.kind === "calls");
  const newest = groups[groups.length - 1]?.key ?? null;
  // Opened by the maker (a click, ctrl+o); a group still at work stays open by itself.
  const [opened, setOpened] = React.useState<Set<string>>(() => new Set());
  const toggle = React.useCallback(
    (key: string) =>
      setOpened((s) => {
        const next = new Set(s);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      }),
    [],
  );
  // ctrl+o opens or folds the newest group, as the dev screen says beside every group.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== "o" || !newest) return;
      e.preventDefault();
      toggle(newest);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [newest, toggle]);

  return (
    <>
      {shown.map((s) =>
        s.kind === "calls" ? (
          <CallGroup key={s.key} group={s} r={r} open={opened.has(s.key) || s.calls.some((c) => c.state === "working")} onToggle={() => toggle(s.key)} />
        ) : s.kind === "you" ? (
          <YouLine key={s.key} entry={s} />
        ) : s.kind === "stopped" ? (
          <li key={s.key} className="text-center text-sm leading-sm text-text-tertiary">
            stopped: stopped by the person
          </li>
        ) : (
          <SayLine key={s.key} entry={s} />
        ),
      )}
    </>
  );
}

/** The time on hover, as the dev screen keeps it off the line (D3). */
function useStamp(at: number): string {
  const dates = useDates();
  // The time on hover (D3): read when the line is drawn, close enough for "3:17 pm".
  const [now] = React.useState(() => Date.now());
  return dates.stamp(at, now);
}

/** The ● in front of what IDEEZA AI says and of a group of calls, on the line's first row. */
function Dot({ tone, box }: { tone: "say" | "call" | "error"; box: "md" | "sm" }) {
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center", box === "md" ? "h-[20px]" : "h-[16px]")}>
      <span
        className={cn(
          "size-[8px] rounded-full",
          tone === "error"
            ? "bg-[var(--color-icon-error)]"
            : tone === "say"
              ? "bg-[var(--color-text-primary)]"
              : "bg-[var(--color-text-tertiary)]",
        )}
      />
    </span>
  );
}

function Rich({ text }: { text: string }) {
  return (
    <>
      {boldRuns(text).map((run, i) =>
        run.bold ? (
          <strong key={i} className="font-semibold text-text-primary">
            {run.text}
          </strong>
        ) : (
          <React.Fragment key={i}>{run.text}</React.Fragment>
        ),
      )}
    </>
  );
}

function SayLine({ entry }: { entry: Extract<Entry, { kind: "say" }> }) {
  const stamp = useStamp(entry.at);
  return (
    <li id={entry.anchor} tabIndex={entry.anchor ? -1 : undefined} title={stamp} className="flex scroll-mt-8 items-start gap-4 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-border-focus">
      <Dot tone={entry.tone === "error" ? "error" : "say"} box="md" />
      <div className="flex min-w-0 flex-col gap-3">
        <p className="text-md leading-md text-text-primary">
          <Rich text={entry.text} />
        </p>
        {entry.acts && (
          <span className="flex flex-wrap items-center gap-x-8 gap-y-2">
            {entry.acts.map((a) => (
              <button key={a.key} type="button" onClick={a.run} className={cn(linkVariants({ size: "sm" }), "font-semibold")}>
                {a.label}
                {a.credits !== undefined && <CreditBadge credits={a.credits} />}
              </button>
            ))}
          </span>
        )}
      </div>
    </li>
  );
}

const QUALITY_WORD: Record<"low" | "medium" | "high", string> = { low: "Low", medium: "Medium", high: "High" };

function YouLine({ entry }: { entry: Extract<Entry, { kind: "you" }> }) {
  const stamp = useStamp(entry.at);
  return (
    <li title={stamp} className="flex flex-col items-end gap-2 pl-10">
      {entry.reply && <RepliedTo reply={entry.reply} />}
      <div className={cn(bubbleClass(true, false), "max-w-full gap-3")}>
        {entry.part && <PartTag part={entry.part} />}
        {entry.piece && <PieceTag piece={entry.piece} />}
        <span>{entry.text}</span>
      </div>
      {entry.quality && <span className="text-sm leading-sm text-text-tertiary">{QUALITY_WORD[entry.quality]}</span>}
    </li>
  );
}

const fmt = (c: Call) => `${c.name}(${c.args})${c.result ? ` → ${c.result}` : ""}`;

function CallMark({ state }: { state: CallState }) {
  if (state === "working") return <Spinner size={16} />;
  if (state === "failed") return <Icon icon={AlertCircleIcon} size={14} className="text-[var(--color-icon-warning)]" />;
  if (state === "stopped") return <Icon icon={Cancel01Icon} size={14} className="text-[var(--color-icon-secondary)]" />;
  return <Icon icon={Tick02Icon} size={14} className="text-[var(--color-icon-secondary)]" />;
}

/** "● 6 tool calls · Lamp (ctrl+o)" with the last call under it; open, every call with what it returned. */
function CallGroup({ group, r, open, onToggle }: { group: Group; r: Run; open: boolean; onToggle: () => void }) {
  const stamp = useStamp(group.at);
  const ids = Array.from(new Set(group.calls.map((c) => c.productId).filter(Boolean)));
  const product =
    ids.length === 1 ? (r.products.find((p) => p.id === ids[0])?.name ?? r.chat?.title) : (r.chat?.title ?? r.products[0]?.name);
  const working = group.calls.some((c) => c.state === "working");
  const last = group.calls[group.calls.length - 1];
  const n = group.calls.length;
  const id = `calls-${group.key}`;
  return (
    <li title={stamp} className="flex flex-col gap-1">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
        className="flex items-start gap-4 self-start rounded-md text-left text-sm leading-sm outline-none transition-colors duration-fast hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        {working ? (
          <span aria-hidden className="flex h-[16px] shrink-0 items-center">
            <Spinner size={16} />
          </span>
        ) : (
          <Dot tone="call" box="sm" />
        )}
        <span className="min-w-0">
          <span className="font-medium text-text-secondary">{`${n} tool ${n === 1 ? "call" : "calls"}`}</span>
          <span className="text-text-tertiary">{` · ${product}`}</span>
          {/* A keyboard shortcut: no use on a phone. */}
          <span className="hidden text-text-tertiary [@media(pointer:fine)]:inline"> (ctrl+o)</span>
        </span>
      </button>
      {open ? (
        <ol id={id} className="flex flex-col gap-2 pl-8">
          {group.calls.map((c) => (
            <li key={c.key} className="flex items-start gap-3 text-sm leading-sm">
              <span aria-hidden className="flex h-[16px] shrink-0 items-center">
                <CallMark state={c.state} />
              </span>
              <span className="min-w-0 break-words text-text-secondary">
                {c.name}({c.args})
                {c.result && <span className="text-text-tertiary">{` → ${c.result}`}</span>}
                <span className="sr-only">{`, ${c.state}`}</span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="truncate pl-8 text-sm leading-sm text-text-tertiary">
          <span aria-hidden>└ </span>
          {fmt(last)}
        </p>
      )}
    </li>
  );
}
