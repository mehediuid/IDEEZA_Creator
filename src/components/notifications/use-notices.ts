"use client";

// The bell's notices, live (spec §5.6, V5): every source in lib/notifications
// read from the stores this browser keeps, with the read state merged. The
// bell lists every one; the Notification settings decide only what counts and
// what pops up (lib/notifications/filter.ts), and hidden words mask a notice's
// text. The sidebar's bell, the phone's, the editor's, the two toasts and the
// pop-ups (notice-popups.tsx) read this one list, so they never disagree.

import * as React from "react";
import { usePathname } from "next/navigation";
import { markNoticesSeen, useSeenNotices } from "@/lib/blog/notice-seen";
import { markSeen } from "@/lib/blog/article";
import { updateBlog, useBlog } from "@/lib/blog/store";
import { useCreateHistory, type BuildAttention } from "@/lib/create/history";
import { useCredits } from "@/lib/create/credits";
import { useCreatePlan } from "@/lib/create/plan";
import { nextCreditsAt, planOf } from "@/lib/create/plans";
import { pitchPlan } from "@/lib/create/upsell";
import { OFFER_MS } from "@/lib/account/welcome-offer";
import { useWelcomeOffer } from "@/components/credits/welcome-offer";
import { COMMENTS_KEY, decodeComments } from "@/lib/innovations/comments-store";
import { personOf, ME as POST_ME } from "@/lib/innovations/people";
import { mineSlugOf, postIdOfProject } from "@/lib/innovations/slug";
import { readStoredKey, subscribeStores, useStoredKey } from "@/lib/key-store";
import { noticesOf } from "@/lib/manufacturing/rules";
import { settle } from "@/lib/manufacturing/sim";
import { MANUFACTURING_KEY, decodeManufacturing } from "@/lib/manufacturing/store";
import { useManualProjects, type ManualProject } from "@/lib/manual/projects";
import { usePayout } from "@/lib/account/use-payout";
import { useMarket } from "@/lib/market/market-store";
import { useMessages } from "@/lib/messages/store";
import { useMessagePeople } from "@/lib/messages/use-people";
import { bellNotices, groupNotices, maskNotice, popupModeOf, toastAllowed, unreadCount, type NoticeGroup } from "@/lib/notifications/filter";
import { isNoticeRead } from "@/lib/notifications/read";
import { markNoticesRead, useNoticeReads } from "@/lib/notifications/read-store";
import { useAuth } from "@/lib/account/auth";
import { NOTIFICATION_KEY, creatorNoticesOf, notificationStoreOf } from "@/lib/admin/notification";
import {
  adminNotices,
  blogNotices,
  buildNotices,
  coinNotices,
  commentNotices,
  manufacturingNotices,
  marketNotices,
  messageNotices,
  payoutNotices,
  videoNotices,
  heldLiveNotices,
  type AdminNoticeInput,
  type ManufacturingNoticeInput,
  type SharedPostInput,
} from "@/lib/notifications/sources";
import type { Notice } from "@/lib/notifications/types";
import { readSettings, updateSettings, type SettingsV1 } from "@/lib/settings/prefs";
import { useSettings } from "@/lib/settings/use-settings";
import { useVideoJobs } from "@/components/video-jobs/video-jobs-provider";
import { useHeld } from "@/lib/market/held";
import { runNotices, runOnScreen, runsNeedingYou, withoutRuns, type RunLens } from "@/lib/ai-run/notices";
import { runLensWith } from "@/lib/ai-run/run-lens";
import { useAiRuns } from "@/lib/ai-run/store";

/** The builds that need the maker, minus the one whose chat is open: it is already in front of
 *  them. The bell used to say "1 needs attention" about the very build on screen. An IDEEZA AI
 *  run's build is left out: its run notices say it (one notice per moment). */
export function useAttentionElsewhere(): BuildAttention[] {
  const pathname = usePathname();
  const { attentionBuilds } = useCreateHistory();
  const runs = useAiRuns();
  return React.useMemo(() => {
    const open = pathname.startsWith("/chat/") ? pathname.split("/")[2] : null;
    const builds = withoutRuns(attentionBuilds, runs);
    return open ? builds.filter((a) => a.job.chatId !== open) : builds;
  }, [attentionBuilds, runs, pathname]);
}

export type RunNoticeFeed = {
  /** False until the stores and the clock are read: before it, "nothing" means "not known yet". */
  ready: boolean;
  /** Every run's notices, the run on screen's too. */
  all: Notice[];
  /** Less the run on screen (its page shows what it needs): what the bell, the pill and the orb say. */
  elsewhere: Notice[];
  /** The run on screen's own. */
  onScreen: Notice[];
  /** The chats of the runs that wait for the person, the one on screen aside (the AI orb's dot, D28). */
  needYou: string[];
  /** The engine's words, for the build pill's run line (runPillOf). */
  lens: RunLens;
};


/** IDEEZA AI runs calling the person back (lib/ai-run/notices.ts): the bell's run notices, read from the
 *  run, chat and build stores, with the run open on this page (web `/ai/<id>`, phone `/m/ai/chat/<id>`)
 *  left out of what is said elsewhere. */
export function useRunNotices(now: number): RunNoticeFeed {
  const pathname = usePathname();
  const runs = useAiRuns();
  const { hydrated, chats, builds } = useCreateHistory();
  const { projects } = useManualProjects();
  const lens = React.useMemo(() => {
    const names = new Map(projects.map((p) => [p.id, p.name.trim()]));
    return runLensWith((job) => (job.projectId ? names.get(job.projectId) || undefined : undefined));
  }, [projects]);
  const all = React.useMemo(
    () => (hydrated && now ? runNotices(runs, chats, builds, now, lens) : []),
    [hydrated, now, runs, chats, builds, lens],
  );
  return React.useMemo(() => {
    const open = runOnScreen(pathname);
    const mine = (n: Notice) => !!open && n.id.startsWith(`run:${open}:`);
    const elsewhere = all.filter((n) => !mine(n));
    return { ready: hydrated && !!now, all, elsewhere, onScreen: all.filter(mine), needYou: runsNeedingYou(elsewhere), lens };
  }, [all, pathname, lens, hydrated, now]);
}

// A clock that moves every half minute: auctions ending, credits expiring and quiet hours all
// turn on it. The server and hydration read 0, and every source waits for its store anyway.
const TICK_MS = 30_000;
function subscribeTick(onChange: () => void) {
  const id = window.setInterval(onChange, TICK_MS);
  return () => window.clearInterval(id);
}
const tickNow = () => Math.floor(Date.now() / TICK_MS) * TICK_MS;
export function useNoticeClock(): number {
  return React.useSyncExternalStore(subscribeTick, tickNow, () => 0);
}

const SEP = "\u0000";

/** The comments on every project this browser shared (showcased) on Innovations. */
function useSharedComments(projects: readonly ManualProject[]): SharedPostInput[] {
  const shared = React.useMemo(() => projects.filter((p) => typeof p.showcasedAt === "number"), [projects]);
  const snapshot = React.useSyncExternalStore(
    subscribeStores,
    () => shared.map((p) => readStoredKey(COMMENTS_KEY(postIdOfProject(p.id))) ?? "").join(SEP),
    () => "",
  );
  return React.useMemo(() => {
    const raws = snapshot.split(SEP);
    return shared.map((p, i) => ({
      projectId: p.id,
      projectName: p.name.trim() || "Untitled project",
      slug: mineSlugOf(p),
      comments: decodeComments(raws[i] || null, postIdOfProject(p.id))?.comments ?? [],
    }));
  }, [shared, snapshot]);
}

/** Send to Manufacture's news (plan I06): the stored record with the sample manufacturers' due
 *  moves landed in memory. Read only — the bell never plants the sample work or writes the record;
 *  an account that never opened Manufacturing has none. */
function useManufacturingNews(now: number): { hydrated: boolean; list: ManufacturingNoticeInput[]; plantedAt: number } {
  const { hydrated, raw } = useStoredKey(MANUFACTURING_KEY);
  return React.useMemo(() => {
    const data = hydrated && now ? decodeManufacturing(raw) : null;
    if (!data) return { hydrated, list: [], plantedAt: 0 };
    return { hydrated, list: noticesOf(settle(data, now).data, now), plantedAt: data.seeded };
  }, [hydrated, raw, now]);
}

/** What the Super Admin sent to creators (Super Admin › Notification, User or All), read from the panel's
 *  record in this browser (`ideeza:admin:notification`), with the samples IDEEZA sent by now. One sent
 *  before this account was made lists as read (the account's createdAt). */
function useIdeezaNews(now: number): { hydrated: boolean; list: AdminNoticeInput[]; since: number } {
  const { hydrated, raw } = useStoredKey(NOTIFICATION_KEY);
  const auth = useAuth();
  const since = auth.account?.createdAt ?? 0;
  return React.useMemo(() => {
    if (!hydrated || !now) return { hydrated, list: [], since };
    let parsed: unknown = null;
    try {
      parsed = raw ? JSON.parse(raw) : null;
    } catch {
      parsed = null;
    }
    return { hydrated, list: creatorNoticesOf(notificationStoreOf(parsed), now), since };
  }, [hydrated, raw, now, since]);
}

/** Marks notices read: in the bell's own keys, and a Blog result also where the Blog keeps it,
 *  so its article page and the bell agree. */
export function markRead(list: readonly Notice[]): boolean {
  for (const n of list) {
    if (!n.blog || n.read) continue;
    const { key, articleId, notice } = n.blog;
    if (notice) markNoticesSeen([key]);
    else updateBlog((d) => markSeen(d, articleId));
  }
  return markNoticesRead(list.map((n) => n.id)).ok;
}

/** Adds a project to the muted list; false when the browser refused the write. */
export function muteProject(projectId: string): boolean {
  const muted = readSettings().notifications.mutedProjects;
  return muted.includes(projectId) || updateSettings("notifications", { mutedProjects: [...muted, projectId] });
}

export function unmuteProject(projectId: string): boolean {
  const muted = readSettings().notifications.mutedProjects;
  return updateSettings("notifications", { mutedProjects: muted.filter((id) => id !== projectId) });
}

export type NoticeFeed = {
  /** False until every store has been read: the count waits, so it never flickers. */
  hydrated: boolean;
  settings: SettingsV1;
  /** Every notice the sources hold, as they wrote it (before the bell trims and masks). */
  all: Notice[];
  /** Notices about the run on this page: left out of the bell (it is in front of the maker), but a
   *  hidden tab's page is not seen, so the browser's pop-ups still say them. */
  onScreen: Notice[];
  /** What the bell lists: newest first, hidden words masked. Nothing is left out by a setting. */
  list: Notice[];
  /** `list` under a heading per day once a day (one group with no heading otherwise). */
  groups: NoticeGroup[];
  /** The bell's count: what is heard and unread, but messages (quiet hours hold back what comes in). */
  unread: number;
  /** Every unread notice: what Mark all as read marks. */
  unreadList: Notice[];
  isRead: (n: Notice) => boolean;
  projectName: (projectId: string) => string | null;
};

export function useNotices(): NoticeFeed {
  const settings = useSettings();
  const now = useNoticeClock();
  const attention = useAttentionElsewhere();
  const history = useCreateHistory();
  const blog = useBlog();
  const seen = useSeenNotices();
  const messages = useMessages();
  const people = useMessagePeople();
  const market = useMarket();
  const { projects, hydrated: projectsReady } = useManualProjects();
  const credits = useCredits();
  const plan = useCreatePlan();
  const video = useVideoJobs();
  const held = useHeld();
  const shared = useSharedComments(projects);
  const reads = useNoticeReads();
  const payout = usePayout();
  const offer = useWelcomeOffer();
  const manufacturing = useManufacturingNews(now);
  const runs = useRunNotices(now);
  const ideeza = useIdeezaNews(now);

  const { hydrated: historyReady, getChat } = history;
  const all = React.useMemo<Notice[]>(() => {
    if (!now) return [];
    const sub = plan.sub;
    const pending = sub.pending && sub.pending.tier !== "free" ? planOf(sub.pending.tier).name : null;
    return [
      ...(historyReady ? buildNotices(attention, (id) => !!getChat(id)) : []),
      ...(blog.hydrated && seen.hydrated ? blogNotices(blog.data, seen.seen) : []),
      ...(messages.hydrated && people.hydrated ? messageNotices(messages.data, people.nameOf) : []),
      ...(market.hydrated && projectsReady ? marketNotices(market.data, projects, now) : []),
      ...(credits.hydrated && plan.hydrated
        ? coinNotices({
            balance: credits.balance,
            ledger: credits.ledger,
            lowAt: settings.credits.lowAt,
            expiryReminderDays: settings.credits.expiryReminderDays,
            plan:
              sub.tier === "free"
                ? null
                : {
                    subId: sub.id,
                    tier: sub.tier,
                    name: plan.plan.name,
                    renewsAt: sub.renewsAt,
                    autoRenew: sub.autoRenew && sub.pending?.tier !== "free",
                    pendingName: pending,
                  },
            now,
            // The upgrade plan's C4, D3 and F1.
            refillAt: nextCreditsAt(sub, now),
            pitch: (() => {
              const p = pitchPlan(sub.tier);
              return p ? { name: p.name, credits: p.credits } : null;
            })(),
            onFree: sub.tier === "free",
            offer: offer.live && offer.entry ? { startedAt: offer.entry.startedAt, endsAt: offer.entry.startedAt + OFFER_MS } : null,
          })
        : []),
      ...(video.hydrated ? videoNotices(video.jobs) : []),
      ...(held.hydrated ? heldLiveNotices(held.store.live) : []),
      ...commentNotices(shared, POST_ME.id, (id) => personOf(id).name),
      ...(payout ? payoutNotices(payout.methodLog) : []),
      ...manufacturingNotices(manufacturing.list, manufacturing.plantedAt),
      ...adminNotices(ideeza.list, ideeza.since),
      ...runs.elsewhere,
    ];
  }, [
    now,
    historyReady,
    attention,
    getChat,
    blog.hydrated,
    blog.data,
    seen.hydrated,
    seen.seen,
    messages.hydrated,
    messages.data,
    people.hydrated,
    people.nameOf,
    market.hydrated,
    market.data,
    projectsReady,
    projects,
    credits.hydrated,
    credits.balance,
    credits.ledger,
    offer.live,
    offer.entry,
    plan.hydrated,
    plan.sub,
    plan.plan.name,
    settings.credits.lowAt,
    settings.credits.expiryReminderDays,
    video.hydrated,
    video.jobs,
    held.hydrated,
    held.store.live,
    shared,
    payout,
    manufacturing,
    ideeza,
    runs.elsewhere,
  ]);

  const names = React.useMemo(() => new Map(projects.map((p) => [p.id, p.name.trim() || "Untitled project"])), [projects]);
  return React.useMemo(() => {
    const keys = reads.keys;
    const words = settings.blocking.hiddenWords;
    const list = bellNotices(all, keys, now).map((n) => maskNotice(n, words));
    return {
      hydrated:
        !!now &&
        historyReady &&
        blog.hydrated &&
        seen.hydrated &&
        messages.hydrated &&
        people.hydrated &&
        market.hydrated &&
        projectsReady &&
        credits.hydrated &&
        plan.hydrated &&
        video.hydrated &&
        manufacturing.hydrated &&
        ideeza.hydrated &&
        reads.hydrated,
      settings,
      all,
      onScreen: runs.onScreen,
      list,
      groups: groupNotices(list, popupModeOf(settings), now, settings.language.dateLocale),
      unread: unreadCount(all, keys, settings, now),
      unreadList: all.filter((n) => !isNoticeRead(n, keys)),
      isRead: (n: Notice) => isNoticeRead(n, keys),
      projectName: (id: string) => names.get(id) ?? null,
    };
  }, [
    all,
    settings,
    reads.keys,
    reads.hydrated,
    now,
    historyReady,
    blog.hydrated,
    seen.hydrated,
    messages.hydrated,
    people.hydrated,
    market.hydrated,
    projectsReady,
    credits.hydrated,
    plan.hydrated,
    video.hydrated,
    manufacturing.hydrated,
    ideeza.hydrated,
    names,
    runs,
  ]);
}

/** Whether a toast may show for `n` now (pop-ups, quiet hours, the kind's switch, mutes, hidden words). */
export function useToastGate(): (n: Notice) => boolean {
  const settings = useSettings();
  const now = useNoticeClock();
  return React.useCallback((n: Notice) => !!now && toastAllowed(n, settings, now), [settings, now]);
}
