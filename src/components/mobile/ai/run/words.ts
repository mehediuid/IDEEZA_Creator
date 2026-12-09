// What the phone's run screen says and offers, worked out from the engine (phone AI flow v2.1, judge §7). Engine words
// (`headline`, needs, piece names) come from the shared files; the few phone-only words are marked * in the plan.

import type { Run } from "@/components/ai-workspace/use-run";
import { needsOf, needsWordsOf, type Need } from "@/components/ai-workspace/needs";
import { PIECE_NAME, STEP_ORDER } from "@/lib/ai-run/status";
import { buildingPieceOf } from "@/lib/mobile-ai/flow";
import type { RunChange } from "@/lib/ai-run/store";
import type { BuildItem, BuildItemKind } from "@/lib/create/history";
import { CREDIT_ALERTS_HREF } from "@/components/mobile/settings/kit";

/** Everything that waits for the person, every product's (D15): questions and issues, then priced changes. */
export type Waiting = { needs: Need[]; priced: RunChange[] };

export function waitingOf(r: Run): Waiting {
  const needs = needsOf(r.open, r.openIssues);
  const priced = (r.run?.changes ?? []).filter((c) => c.status === "proposed");
  return { needs, priced };
}

export const waitingCount = (w: Waiting) => w.needs.length + w.priced.length;

/** The change being redone now, if any (Version n). */
export function runningChange(r: Run): RunChange | null {
  return (r.run?.changes ?? []).find((c) => c.status === "running") ?? null;
}

/** The change IDEEZA AI is still working out. */
export function thinkingChange(r: Run): RunChange | null {
  return (r.run?.changes ?? []).find((c) => c.status === "thinking") ?? null;
}

/** The version a running change makes: one after the product's newest. */
export function nextVersionOf(r: Run, productId: string): number {
  const vs = (r.run?.versions ?? []).filter((v) => v.productId === productId);
  return (vs.length ? Math.max(...vs.map((v) => v.n)) : 1) + 1;
}

/** How far a change's redo is, 0–100, from its pieces on the build. */
export function changeProgress(r: Run, c: RunChange): number {
  const items = r.products.find((p) => p.id === c.productId)?.booked?.items ?? [];
  const redo = items.filter((i) => c.redoes.includes(i.kind));
  if (!redo.length) return 0;
  return Math.round(redo.reduce((s, i) => s + (i.status === "ready" ? 100 : i.progress), 0) / redo.length);
}

/** How far the work is, 0–100: a change's redo while one runs, else the whole build's pieces. The top bar's 2 pt line,
 *  its words and the bar on other tabs all say this one number (audit M1: three different numbers). */
export function overallProgress(r: Run): number {
  const change = runningChange(r);
  if (change) return changeProgress(r, change);
  const items = r.products.flatMap((p) => (p.booked?.items ?? []).filter((i) => i.status !== "skipped"));
  return items.length ? Math.round(items.reduce((s, i) => s + (i.status === "ready" ? 100 : i.progress), 0) / items.length) : 0;
}

export type TopStatus = { text: string; tone: "busy" | "needs" | "error" | "ok" | "review"; act?: "needs" | "credits" | "limit" | "change" };

/** Where the monthly limit is set on the phone (Settings › Credit alerts and limits). */
export const LIMITS_HREF = CREDIT_ALERTS_HREF ?? "/m/plans?tab=credits";

/** "1 credit", "6 credits". */
export function creditsWords(n: number): string {
  return `${n} ${n === 1 ? "credit" : "credits"}`;
}

/** The top bar's status line: a button when it names something to do (owner rule: a status mark leads to its action). */
export function topStatusOf(r: Run, w: Waiting, saved: boolean): TopStatus {
  if (r.stage === "reading") return { text: "Reading your idea", tone: "busy" };
  if (r.stage === "choosing") {
    if (r.ask?.thinking) return { text: "Thinking about your answers", tone: "busy" };
    if (r.ask && !r.ask.done) return { text: "Waiting for your answers", tone: "needs" };
    return { text: "Ready to start", tone: "needs" };
  }
  if (r.job?.blocked === "cap") return { text: "Paused: monthly limit", tone: "needs", act: "limit" };
  if (r.job?.blocked) return { text: "Paused: needs credits", tone: "needs", act: "credits" };
  // One number for how far it is, the same as the 2 pt line under it (audit M1). The tiles show each piece.
  const items = r.products.flatMap((p) => p.booked?.items ?? []);
  const building = !!buildingPieceOf(items);
  if (r.paused) return { text: building ? `Stopped at ${overallProgress(r)} %` : "Stopped", tone: "needs" };
  const running = runningChange(r);
  if (running) {
    const v = nextVersionOf(r, running.productId);
    return running.phase === "drawing"
      ? { text: `Version ${v} · Drawing the new look`, tone: "busy" }
      : { text: `Version ${v} · ${overallProgress(r)} %`, tone: "busy" };
  }
  if (w.needs.length) return { text: needsWordsOf(waitingCount(w)), tone: "needs", act: "needs" };
  // A change: while it is worked out, then waiting for your yes (its price is on its card, said once, audit M2).
  if (thinkingChange(r)) return { text: "Working out your change", tone: "busy" };
  if (w.priced.length) return { text: "Waiting for your yes", tone: "needs", act: "change" };
  if (r.stage === "drawing") return { text: "Drawing the concept", tone: "busy" };
  if (building && r.working) return { text: `Building · ${overallProgress(r)} %`, tone: "busy" };
  if (saved && r.stage === "done" && r.headline.tone !== "error" && !r.openIssues.length) return { text: "Saved draft", tone: "ok" };
  // "Ready · Checked" named nothing (audit L6): the phone says which checks.
  return { text: r.headline.text === "Ready · Checked" ? "Ready · all checks passed" : r.headline.text, tone: r.headline.tone };
}

/** A product's pieces in the web's order, the Concept among them (Schematic · PCB · 3D Module · Concept · BOM ·
 *  Firmware), the left-out ones aside. Assembly is a build step, not a piece to open: on the web it has no tab, and its
 *  check shows on the 3D Module (owner 2026-12-09: "was Assembly on the web?"). */
export function piecesOf(items: BuildItem[]): ("concept" | BuildItem)[] {
  return STEP_ORDER.flatMap((k): ("concept" | BuildItem)[] => {
    if (k === "assembly") return [];
    if (k === "concept") return ["concept"];
    const it = items.find((i) => i.kind === k && i.status !== "skipped");
    return it ? [it] : [];
  });
}

export const pieceName = (k: BuildItemKind | "concept") => (k === "concept" ? "Concept" : PIECE_NAME[k]);

/** "Schematic, PCB and BOM". */
export function listWords(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** An issue's headline (the check's sentence up to its dash) and the rest. */
export function splitProblem(text: string): { head: string; rest: string } {
  const i = text.indexOf(" — ");
  if (i < 0) return { head: text, rest: "" };
  // The part after the dash shows as a sentence of its own on the phone, so it starts with a capital.
  const rest = text.slice(i + 3);
  return { head: text.slice(0, i), rest: rest.charAt(0).toUpperCase() + rest.slice(1) };
}

/** Seconds as the change card says them: "Thought for 6 s". */
export const secondsOf = (ms: number) => `${Math.max(1, Math.round(ms / 1000))} s`;

/** IDEEZA AI's words as the phone says them: the run's record is shared with the web, which speaks of keys. */
export function phoneWords(text: string): string {
  return text.replace("so you can just press Enter.", "so you can just tap Next.");
}
