"use client";

// A build's news where no build pill can say it (Shared kit KIT-TO-03 / 03b /
// 03c, 10617:4745 · 4793 · 4829): off the five tabs — a project, a product,
// Settings, the AI chat of another build — a build that starts running says
// so with its bar, one that finishes says "Build ready", one that stops (a
// piece failed, or the whole build on our side) says "Build stopped"; each
// with Open, to the build's chat. Mounted once by the /m root. Nothing is said
// about the build already on screen (its chat or its pieces), nor about what
// happened before this page loaded, and ready / stopped follow Settings ›
// Notifications (the web's toast gate).
//
// An IDEEZA AI run says its own moments instead (phone AI flow, judge §6), off its own screen and
// where no pill can: a question ("RC Car needs one answer: Power" · Answer), the plan ready, an
// issue, a priced change, ready ("RC Car is ready"), stopped. Each is a run notice (lib/ai-run/
// notices.ts) seen for the first time; the tap lands on the run at what it needs (`?need=`). The
// run screen asks for notification permission on its Start tap; nothing here asks.

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { allItems, statusOf, useCreateHistory, type BuildJob } from "@/lib/create/history";
import { runMomentOf, runOnScreen, withoutRuns } from "@/lib/ai-run/notices";
import { useAiRuns } from "@/lib/ai-run/store";
import { phoneHrefOf } from "@/lib/notifications/phone";
import { buildNotices } from "@/lib/notifications/sources";
import type { Notice } from "@/lib/notifications/types";
import { useNoticeClock, useRunNotices, useToastGate } from "@/components/notifications/use-notices";
import { BUILD_TOASTS, useToast, type ToastInput } from "../kit/toast";
import { pillOnScreen } from "./build-pill";

type Phase = "waiting" | "running" | "ready" | "stopped";

/** A run notice as a toast: its words, with the one thing to do. */
function runToastOf(n: Notice, go: () => void): ToastInput | null {
  const m = runMomentOf(n.id);
  if (!m) return null;
  switch (m.moment) {
    // What waits on the person has no tick: nothing is done yet.
    case "q":
    case "asks":
      return { title: n.title, lead: "none", action: { label: "Answer", onClick: go } };
    case "issue":
      return { title: n.title, lead: "none", action: { label: "Review", onClick: go } };
    case "plan":
    case "change":
      return { title: n.title, lead: "none", action: { label: "Open", onClick: go } };
    case "ready":
      return { title: n.title, lead: "success", action: { label: "Open", onClick: go } };
    case "failed":
    case "draw-failed":
    case "paused":
      return { title: n.title, lead: "error", action: { label: "Open", onClick: go } };
  }
}

/** Which says first when several moments come at once: what waits on an answer, then the rest. */
const RANK: Record<string, number> = { q: 0, asks: 1, plan: 2, issue: 3, change: 4, paused: 5, failed: 6, "draw-failed": 7, ready: 8 };

function phaseOf(job: BuildJob): Phase {
  if (job.blocked) return "waiting";
  const s = statusOf(job);
  if (s === "queued") return "waiting";
  if (s === "running") return "running";
  return s === "ready" ? "ready" : "stopped";
}

export function BuildWatcher() {
  const { hydrated, builds, attentionBuilds, getChat } = useCreateHistory();
  const allowed = useToastGate();
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const seen = React.useRef<Map<string, Phase> | null>(null);
  const runs = useAiRuns();
  const runFeed = useRunNotices(useNoticeClock());
  const heard = React.useRef<Set<string> | null>(null);

  React.useEffect(() => {
    if (!hydrated) return;
    const first = seen.current === null;
    const was = seen.current ?? new Map<string, Phase>();
    const next = new Map<string, Phase>();
    for (const job of builds) {
      // A run's build: its run notices say it (below).
      if (runs[job.chatId]) continue;
      const phase = phaseOf(job);
      next.set(job.id, phase);
      const before = was.get(job.id);
      // The first look only learns where every build stands; news is a change after it.
      if (first || before === phase || (before === undefined && phase !== "running")) continue;
      if (pillOnScreen()) continue;
      if (pathname === `/m/ai/chat/${job.chatId}` || pathname === `/m/ai/build/${job.id}`) continue;
      const open = () => router.push(getChat(job.chatId) ? `/m/ai/chat/${job.chatId}` : `/m/ai/build/${job.id}`);
      const name = job.projectChoiceName?.trim() || job.title;
      if (phase === "running") {
        const live = allItems(job).filter((i) => i.status !== "skipped");
        const progress = live.length ? live.reduce((s, i) => s + i.progress, 0) / live.length : 0;
        toast(BUILD_TOASTS.running(name, progress, open));
        continue;
      }
      if (phase !== "ready" && phase !== "stopped") continue;
      const att = withoutRuns(attentionBuilds, runs).find((a) => a.job.id === job.id);
      if (att && !allowed(buildNotices([att], (id) => !!getChat(id))[0])) continue;
      toast(phase === "ready" ? BUILD_TOASTS.ready(open) : BUILD_TOASTS.stopped(open));
    }
    seen.current = next;
  }, [hydrated, builds, attentionBuilds, runs, allowed, getChat, pathname, router, toast]);

  // A run's moments: news is a notice first seen after the first look, off its run's own screen.
  React.useEffect(() => {
    if (!runFeed.ready) return;
    const ids = runFeed.all.map((n) => n.id);
    // The first look only learns what already waits; what was there before this page loaded isn't news.
    if (heard.current === null) {
      heard.current = new Set(ids);
      return;
    }
    const known = heard.current;
    const fresh = runFeed.all.filter((n) => !known.has(n.id));
    for (const id of ids) known.add(id);
    if (!fresh.length || pillOnScreen()) return;
    const open = runOnScreen(pathname);
    const say = fresh
      .filter((n) => runMomentOf(n.id)?.chatId !== open && allowed(n))
      .sort((a, b) => (RANK[runMomentOf(a.id)?.moment ?? ""] ?? 9) - (RANK[runMomentOf(b.id)?.moment ?? ""] ?? 9))[0];
    const t = say && runToastOf(say, () => router.push(phoneHrefOf(say)));
    if (t) toast(t);
  }, [runFeed, allowed, pathname, router, toast]);

  return null;
}
