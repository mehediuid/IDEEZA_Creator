"use client";

// Build queue popups (10706:6681, 01–06): a build keeps running while the
// maker is elsewhere, and a bar says where it is — queued (and how many are
// ahead), building with its percentage, then ready to review, needing a retry,
// stopped or paused. An older chat's words are the web's (attention-banner.tsx),
// worked out by `pillOf`. A running build's bar stays while it runs; the rest
// stay, as the web's banner does, until tapped or dismissed (✕), and follow
// Settings › Notifications (quiet hours, a muted project, Builds off). Tapping
// opens the build's chat; on that chat the bar says nothing, since the build is
// already in front of the maker.
//
// An IDEEZA AI run says where it is before, during and after its build (phone AI flow, judge §6, round 3 S20, audit
// M11): the run's name alone over its state — "Building · 62 %" (the build's overall %, the run screen's own line),
// "Needs you · Power" with Answer, "Ready" with Open (runPillOf, lib/ai-run/notices.ts; words in runPillWords) — and a
// tap lands on the run at what it needs (`?need=`). A running build comes first; with none, a run that waits for the
// person, then a run still working, then an older build. The run on screen says nothing here.
//
// Where it shows (owner 2026-12-09: the card floating over the Feed's video "nothing could look worse"):
// · on a tab with a screen (Messages, Earn, Profile…): a full-bleed bar flush on top of the tab bar, in the screen's
//   foot dock slot (kit/dock.tsx) so the content ends above it and nothing is covered — the tab bar's own background,
//   a hairline on top and the 2 pt progress line, no radius, no shadow, no card;
// · on the Feed (full-bleed clips, no Screen): nothing over the clip at all. The run shows only on the tab bar's AI
//   orb — a thin progress ring while it works, the DS Badge count when it needs you (tab-bar.tsx, `useRunBar`).

import * as React from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { Alert02Icon, Cancel01Icon, CubeIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button } from "@/components/ideeza";
import { allItems, productsOf, queuedAhead, statusOf, useCreateHistory, ITEM_LABELS, type BuildJob } from "@/lib/create/history";
import { jobOfChat } from "@/lib/ai-run/keeper";
import { runOnScreen, runPillOf, withoutRuns, type RunPill } from "@/lib/ai-run/notices";
import { useAiRuns } from "@/lib/ai-run/store";
import { chainSeconds, choiceOfItem, pieceSeconds } from "@/lib/create/pieces";
import { pillOf, type Pill } from "@/lib/mobile-ai/flow";
import { buildNotices } from "@/lib/notifications/sources";
import { useNoticeClock, useRunNotices, useToastGate } from "@/components/notifications/use-notices";
import { cn } from "@/lib/utils";
import { HIT } from "./run/buttons";
import { T } from "../type";
import { useDockSlot } from "../kit/dock";
import { Chevron } from "../kit/list";
import { PRESSED } from "../kit/press";

/** Under this long since it started, a running build is "just started". */
const STARTING_MS = 4_000;

/** Seconds the slowest product still needs, from each piece's own estimate. */
export function secondsLeftOf(job: BuildJob): number {
  let most = 0;
  for (const p of productsOf(job)) {
    const sec: Partial<Record<(typeof p.items)[number]["kind"], number>> = {};
    for (const it of p.items) {
      if (it.status !== "building" && it.status !== "pending") continue;
      sec[it.kind] = pieceSeconds(it.kind, choiceOfItem(it)) * (1 - it.progress / 100);
    }
    most = Math.max(most, chainSeconds(sec));
  }
  return Math.round(most);
}

function failedNames(job: BuildJob): string[] {
  const products = productsOf(job);
  const multi = products.length > 1;
  return products.flatMap((p) =>
    p.items.filter((i) => i.status === "failed").map((i) => (multi ? `${p.name} ${ITEM_LABELS[i.kind]}` : ITEM_LABELS[i.kind])),
  );
}

export function pillForJob(job: BuildJob, builds: BuildJob[], now: number): Pill | null {
  const status = statusOf(job);
  const live = allItems(job).filter((i) => i.status !== "skipped");
  const percent = live.length ? live.reduce((s, i) => s + (i.status === "ready" ? 100 : i.progress), 0) / live.length : 0;
  const pill = pillOf({
    status,
    name: job.projectChoiceName?.trim() || job.title,
    ahead: queuedAhead(job, builds),
    percent,
    secondsLeft: secondsLeftOf(job),
    justStarted: !!job.startedAt && now - job.startedAt < STARTING_MS,
    blocked: job.blocked,
    systemFailure: job.failure === "system",
    refunded: job.creditsRefunded,
    failed: failedNames(job),
    saved: !!job.projectId,
  });
  // The same overall number for the progress line and the orb's ring.
  return pill && status === "running" && !job.blocked ? { ...pill, percent: Math.round(percent) } : pill;
}

// How many build bars are mounted now: the build watcher (build-watcher.tsx) says a build's news in a toast only where
// no bar can (off the tabs).
let pillsMounted = 0;
export function pillOnScreen(): boolean {
  return pillsMounted > 0;
}

/** What the bar shows: a build's (older chats) or a run's line, where a tap goes and the chat's picture. */
export type RunBar = { pill: Pill; job: BuildJob | null; href: string; dismissBuild: string | null; chatId: string; thumb: string | null };

/** The one run (or older build) that speaks for the AI tab off its own screen: the bar above the tab bar draws it, and
 *  where no bar can be drawn (the Feed) the AI orb's ring does. Null when nothing is said. */
export function useRunBar(): RunBar | null {
  const { hydrated, builds, chats, attentionBuilds, getChat } = useCreateHistory();
  const allowed = useToastGate();
  const runs = useAiRuns();
  const clock = useNoticeClock();
  const runFeed = useRunNotices(clock);
  const pathname = usePathname();
  const [now, setNow] = React.useState(() => Date.now());
  // The building one first; else a run that waits for the maker, a run still working, then the
  // newest older build that still asks for the maker — each not dismissed, and allowed by Settings ›
  // Notifications (quiet hours, a muted project, Builds off: the web's gate, through its notice).
  // The run or build on screen is left out: it is already in front of the maker.
  const onScreen = runOnScreen(pathname);
  const shown = React.useMemo<RunBar | null>(() => {
    const here = (chatId: string) => chatId === onScreen;
    const thumbOf = (chatId: string): string | null => {
      const turns = chats.find((c) => c.id === chatId)?.turns ?? [];
      for (let i = turns.length - 1; i >= 0; i--) {
        const x = turns[i];
        if (x.role === "assistant" && (x.companionOf ?? "primary") === "primary" && x.imageUrl) return x.imageUrl;
      }
      return null;
    };
    const runLine = (chatId: string, job: BuildJob | null): RunPill | null =>
      runPillOf(runs[chatId] ?? null, job, chats.find((c) => c.id === chatId) ?? null, runFeed.lens, Math.max(now, clock));
    const ofRun = (p: RunPill, job: BuildJob | null): RunBar => ({
      pill: p,
      job,
      href: p.href,
      dismissBuild: p.dismissBuild ?? null,
      chatId: p.chatId,
      thumb: thumbOf(p.chatId),
    });
    const ofJob = (pill: Pill, job: BuildJob, dismissBuild: string | null): RunBar => ({
      pill,
      job,
      href: `/m/ai/chat/${job.chatId}`,
      dismissBuild,
      chatId: job.chatId,
      thumb: job.conceptImageUrl ?? thumbOf(job.chatId),
    });
    const heard = (p: RunPill, job: BuildJob | null) => {
      if (p.dismissBuild && job?.attentionDismissedAt) return false;
      const n = p.noticeId ? runFeed.all.find((x) => x.id === p.noticeId) : undefined;
      return !n || allowed(n);
    };

    const sorted = [...builds].sort((a, b) => b.updatedAt - a.updatedAt);
    const running = sorted.find((b) => ["queued", "running"].includes(statusOf(b)) && !b.blocked && !here(b.chatId));
    if (running) {
      if (!runs[running.chatId]) {
        const pill = pillForJob(running, builds, now);
        return pill ? ofJob(pill, running, null) : null;
      }
      const p = runLine(running.chatId, running);
      if (p) return ofRun(p, running);
    }

    const lines = Object.values(runs)
      .filter((r) => !here(r.chatId))
      .sort((a, b) => b.createdAt - a.createdAt)
      .flatMap((r) => {
        const job = jobOfChat(builds, r.chatId);
        const p = runLine(r.chatId, job);
        return p && heard(p, job) ? [{ p, job }] : [];
      });
    const waiting = lines.find((l) => l.p.needs) ?? lines.find((l) => l.p.lasting);
    if (waiting) return ofRun(waiting.p, waiting.job);

    const att = withoutRuns(attentionBuilds, runs)
      .filter((a) => !here(a.job.chatId) && !a.job.attentionDismissedAt && allowed(buildNotices([a], (id) => !!getChat(id))[0]))
      .sort((a, b) => b.job.updatedAt - a.job.updatedAt)[0];
    if (!att) return null;
    const pill = pillForJob(att.job, builds, now);
    return pill ? ofJob(pill, att.job, pill.lasting ? null : att.job.id) : null;
  }, [builds, chats, runs, runFeed, attentionBuilds, allowed, getChat, onScreen, now, clock]);

  // Ticks while an older build's lasting line shows, so "about 2 min left" moves on its own (a run's line moves with
  // its stores, and with the notice clock).
  const lasting = !!shown?.pill.lasting && !!shown.job && !runs[shown.job.chatId];
  React.useEffect(() => {
    if (!lasting) return;
    const t = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(t);
  }, [lasting]);

  return hydrated ? shown : null;
}

/** The 2 pt progress line's value while it works (the build's overall %, never under 4 so it is seen), else null. */
export function barPercentOf(pill: Pill): number | null {
  if (typeof pill.percent !== "number") return null;
  if (pill.tone !== "working" && pill.tone !== "attention") return null;
  return Math.max(4, Math.min(100, pill.percent));
}

export function BuildPill() {
  const { dismissAttention } = useCreateHistory();
  const shown = useRunBar();
  const router = useRouter();
  // Docked flush on the tab bar (audit M11; owner 2026-12-09: the boxed card "was just put there"): the screen's foot
  // dock slot (kit/dock.tsx), in the layout flow, so the screen's content ends above it. The Feed has no slot: there
  // the orb's ring says it (tab-bar.tsx), never a card over the clip.
  const slot = useDockSlot("foot");
  React.useEffect(() => {
    pillsMounted += 1;
    return () => {
      pillsMounted -= 1;
    };
  }, []);

  if (!shown || !slot) return null;
  const pill = shown.pill;
  const open = () => {
    // What happened is now in front of the maker: it doesn't ask again (a running build keeps its bar).
    if (shown.dismissBuild) dismissAttention(shown.dismissBuild);
    router.push(shown.href);
  };
  const put = shown.dismissBuild;
  const act = pill.act ?? null;
  const pct = barPercentOf(pill);
  // Line 2: the state. What waits leads in one tone everywhere (audit M16): a question in brand, an issue in warning;
  // the rest stays quiet. A build that didn't finish has an error mark before the words (never red words).
  const state = pill.detail ?? "";
  const lead = pill.mark && pill.state && state.startsWith(pill.state) ? pill.state : null;
  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="relative border-t-[length:var(--border-width-1)] border-solid border-border-subtle bg-bg-page motion-safe:animate-in motion-safe:fade-in motion-safe:duration-normal"
    >
      {pct !== null && (
        <span aria-hidden className="absolute inset-x-0 top-0 h-[2px] bg-[color:var(--color-border-subtle)]">
          <span className="block h-full bg-bg-brand motion-safe:transition-[width] motion-safe:duration-normal" style={{ width: `${pct}%` }} />
        </span>
      )}
      <div className="flex items-center">
        <button
          type="button"
          onClick={open}
          className={cn(
            "flex min-w-0 flex-1 items-center gap-6 py-4 pl-8 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus",
            PRESSED,
            act || put ? "pr-4" : "pr-6",
          )}
        >
          {/* The run's concept picture; a plain piece mark until there is one. Never a spinner. */}
          <span className="flex size-[32px] shrink-0 items-center justify-center overflow-hidden rounded-md bg-bg-subtle text-[color:var(--color-icon-default)]">
            {shown.thumb ? (
              // eslint-disable-next-line @next/next/no-img-element -- the run's own concept picture, any host
              <img src={shown.thumb} alt="" className="size-full object-cover" />
            ) : (
              <Icon icon={CubeIcon} size={16} />
            )}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className={cn(T.body, "truncate text-text-primary")}>{pill.title}</span>
            {state && (
              <span className={cn(T.meta, "flex min-w-0 items-center gap-2")}>
                {pill.tone === "error" && <Icon icon={Alert02Icon} size={14} className="shrink-0 text-[color:var(--color-icon-error)]" />}
                <span className={cn("truncate", pill.tone === "error" && "text-text-primary")}>
                  {lead ? (
                    <>
                      <span className={pill.mark === "warning" ? "text-text-warning" : "text-text-brand"}>{lead}</span>
                      {state.slice(lead.length)}
                    </>
                  ) : (
                    state
                  )}
                </span>
              </span>
            )}
          </span>
          {!act && !put && <Chevron />}
        </button>
        {act && (
          <span className={cn("shrink-0", put ? "pr-1" : "pr-8")}>
            <Button hierarchy="secondary" size="sm" className={HIT} onClick={open}>
              {act}
            </Button>
          </span>
        )}
        {put && (
          <button
            type="button"
            onClick={() => dismissAttention(put)}
            aria-label="Dismiss"
            className={cn(
              "mr-2 inline-flex size-[44px] shrink-0 items-center justify-center rounded-md text-[color:var(--color-icon-default)] outline-none focus-visible:ring-2 focus-visible:ring-border-focus",
              PRESSED,
            )}
          >
            <Icon icon={Cancel01Icon} size={16} />
          </button>
        )}
      </div>
    </div>,
    slot,
  );
}
