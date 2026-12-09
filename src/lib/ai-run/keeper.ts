// Which runs the phone's run keeper keeps going (phone AI flow, phase 1). The engine (`useRun`) only moves while
// something calls it: booking the build once the pictures are ready, saying milestones, asking the Power question,
// making Version 1, finishing a change, giving credits back. On the phone a person leaves the screen while it works,
// so the keeper at the phone's root owns every run that still has engine work to do, plus the one on screen.

import type { BuildJob, ChatSession } from "@/lib/create/history";
import type { AiRun } from "./store";

/** At most this many runs are kept going at once (newest first); the one on screen always is. */
export const KEEP_AT_MOST = 3;
/** A finished build is kept a little longer: Version 1, the Power question and the design check come after it. */
const SETTLE_MS = 2 * 60_000;

/** The newest build of a chat. */
export function jobOfChat(builds: BuildJob[], chatId: string): BuildJob | null {
  let best: BuildJob | null = null;
  for (const b of builds) if (b.chatId === chatId && (!best || b.createdAt > best.createdAt)) best = b;
  return best;
}

/** Does this run still have work the engine must do by itself? */
export function runHasWork(run: AiRun, chat: ChatSession | null | undefined, job: BuildJob | null, now: number): boolean {
  if (!chat) return false;
  const setup = chat.turns.find((t) => t.role === "setup");
  if (!setup || setup.status === "loading") return true; // reading the idea
  if (setup.status === "asking") return !!run.brief?.thinking; // thinking about the answers
  // Drawing, then booking the build; a picture that didn't come out waits for Try again (nothing to do by itself).
  if (!job) return !pictureFailed(chat);
  if (job.status === "queued" || job.status === "running") return true;
  if ((run.changes ?? []).some((c) => c.status === "thinking" || c.status === "running")) return true;
  // Version 1 comes once every piece is ready; a build that ended partial or failed never makes it.
  if (!run.versions?.length && job.status === "ready") return true;
  return now - (job.updatedAt ?? job.createdAt) < SETTLE_MS;
}

/** Did the newest picture of some product fail, with nothing drawing? Then the run waits for the person. */
function pictureFailed(chat: ChatSession): boolean {
  const latest = new Map<string, { status: string; ts: number }>();
  for (const t of chat.turns) {
    if (t.role !== "assistant") continue;
    const key = t.companionOf ?? "primary";
    const was = latest.get(key);
    if (!was || t.ts >= was.ts) latest.set(key, { status: t.status, ts: t.ts });
  }
  const all = [...latest.values()];
  return all.some((t) => t.status === "failed") && !all.some((t) => t.status === "pending");
}

/** The chats the keeper owns: the ones on screen first, then the newest with work, up to KEEP_AT_MOST in all. */
export function keptRunIds(
  runs: Record<string, AiRun>,
  chats: ChatSession[],
  builds: BuildJob[],
  onScreen: string[],
  now: number,
): string[] {
  const out = onScreen.filter((id) => runs[id]);
  const working = Object.values(runs)
    .filter((r) => !out.includes(r.chatId))
    .filter((r) => runHasWork(r, chats.find((c) => c.id === r.chatId), jobOfChat(builds, r.chatId), now))
    .sort((a, b) => b.createdAt - a.createdAt);
  for (const r of working) {
    if (out.length >= Math.max(KEEP_AT_MOST, onScreen.length)) break;
    out.push(r.chatId);
  }
  return out;
}
