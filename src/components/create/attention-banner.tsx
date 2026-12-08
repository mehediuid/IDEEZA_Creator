"use client";

// BuildAttentionBanner — spec §7b / Ai-Flow frame 20. Renders a floating
// toast whenever a build needs the user's attention: ready to review, a
// piece failed and needs a retry, or the build is paused waiting on
// credits.
//
// The banner:
//   • Shows the first not-yet-dismissed attention item (by build order)
//     that the Notification settings let toast: none once a day or with
//     pop-ups paused, during quiet hours, for a muted project, or with
//     Builds and videos switched off (lib/notifications/filter.ts). The
//     bell still lists it.
//   • Auto-hides when the user is already on the target build page —
//     no point telling them about something they're already looking at.
//   • Renders a primary CTA ("Open build" / "Buy credits") + a ×
//     dismiss that records a dismiss timestamp. The red dot on the
//     sidebar's History row stays on independently (until the user
//     actually resolves the situation), so dismiss never hides the
//     underlying signal.
//   • Sits in the bottom-right corner as one quiet card (CornerNotice;
//     owner 2026-12-08: top-centre it covered Home's heading and prompt —
//     "it shouldn't cover the content; show it elsewhere, simply, minimal,
//     premium"), portalled into the shared `ToastLayer`'s "attention" slot
//     (src/app/layout.tsx), stacked over the video renders' slot in the same
//     corner. "Ready to review" only tells, so it goes to the bell after a
//     few seconds (held while pointed at or focused, kept by "Keep notices
//     until I close them"); a retry or a pause stays until it is dealt with.

import * as React from "react";
import { createPortal } from "react-dom";
import { isWorkspaceChat } from "@/lib/ai-run/store";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CREDIT_ALERTS_HREF } from "@/lib/create/credit-limits";
import { jobCost, useCreateHistory, ITEM_LABELS, type BuildItem } from "@/lib/create/history";
import { buildNotices } from "@/lib/notifications/sources";
import { useToastGate } from "@/components/notifications/use-notices";
import { BuyCreditsButton } from "@/components/credits/buy-credits";
import { CORNER_ACTION, CORNER_HIDE_MS, CornerNotice, type CornerTone } from "@/components/notifications/corner-notice";
import { useSettings } from "@/lib/settings/use-settings";
// "PCB" · "PCB and Firmware code" — the build page's own join rule, so
// the two surfaces can't word one list two ways.
import { joinLabels } from "./build-status";

/** When this page was opened: a build that was already "ready to review" by then is old news, so it is not toasted
 *  (it stays in the bell and History). Review 2026-12-06: old runs' "Build ready" toasts queued one after another
 *  and sat over a new run's work, and over Home's heading. */
const OPENED_AT = Date.now();

function failedLabels(items: BuildItem[]): string[] {
  return items.filter((i) => i.status === "failed").map((i) => ITEM_LABELS[i.kind]);
}

const noSubscribe = () => () => {};
function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}
const attentionSlot = () => document.getElementById("ideeza-toast-layer-attention");

export function BuildAttentionBanner() {
  const pathname = usePathname();
  const { attentionBuilds, dismissAttention, getChat } = useCreateHistory();
  const allowed = useToastGate();
  const onWorkspace = pathname.startsWith("/ai/");
  const topAttention = React.useMemo(
    () =>
      attentionBuilds.find(
        (a) =>
          !a.job.attentionDismissedAt &&
          // "Ready to review" only for a build that finished while this page was open, and never over the AI workspace,
          // whose own build is on screen and whose other runs are one menu away; a retry or a pause still shows.
          (a.reason !== "review" || (!onWorkspace && (a.job.endedAt ?? a.job.updatedAt) >= OPENED_AT - 30_000)) &&
          allowed(buildNotices([a], (id) => !!getChat(id))[0]),
      ) ?? null,
    [attentionBuilds, allowed, getChat, onWorkspace],
  );
  const keep = useSettings().appearance.keepNotices;

  // "Ready to review" only tells: it goes to the bell after a few seconds, never while the pointer or the keyboard
  // is on it. Gone = dismissed, so it doesn't come back on the next page; the bell and History still have it.
  const [heldId, setHeldId] = React.useState<string | null>(null);
  const shownJob = topAttention?.job;
  const shownHere =
    !!shownJob &&
    !pathname.startsWith("/build/") &&
    !(shownJob.chatId && (pathname === `/chat/${shownJob.chatId}` || pathname === `/ai/${shownJob.chatId}`));
  const telling = shownHere && topAttention?.reason === "review" && shownJob?.failure !== "system";
  const toldId = telling && shownJob ? shownJob.id : null;
  const held = !!toldId && heldId === toldId;
  // Its seconds count only while the tab is in view: a build that finished in a hidden tab is still there on return.
  const inView = React.useSyncExternalStore(subscribeVisibility, () => document.visibilityState === "visible", () => false);
  React.useEffect(() => {
    if (!toldId || keep || held || !inView) return;
    const t = window.setTimeout(() => dismissAttention(toldId), CORNER_HIDE_MS);
    return () => window.clearTimeout(t);
  }, [toldId, keep, held, inView, dismissAttention]);

  // The shared toast layer's "attention" slot — queried after mount so this
  // never touches `document` during SSR; the portal is skipped until it's
  // found.
  const slot = React.useSyncExternalStore(noSubscribe, attentionSlot, () => null);

  if (!topAttention || !slot) return null;

  const { job, reason } = topAttention;

  // Auto-hide on any build page — every build page carries its own
  // "← Back" control the toast would otherwise sit on top of, and the
  // status/review surface itself IS the action they'd take.
  if (pathname.startsWith("/build/")) return null;

  // And on the chat the build belongs to, for the same reason: the build
  // runs there now — its pipeline is in that rail and its deliverables are
  // on that canvas — so a toast saying it is ready, over a control offering
  // to take the maker somewhere else, is offering them the page they are
  // already standing on.
  if (job.chatId && pathname === `/chat/${job.chatId}`) return null;
  // The AI workspace shows its own build (owner 2026-12-03): no toast over it.
  if (job.chatId && pathname === `/ai/${job.chatId}`) return null;

  // A system failure (the whole job died on our side, not the maker's)
  // gets its own tone and copy — it is not "a piece failed", it's
  // everything, and `failBuildSystem` marks every unfinished item
  // failed, so rendering it as a partial-failure rollup produced broken
  // grammar
  // ("…the 3D model, PCB, Firmware code, Wiring and Parts step failed").
  const systemFailure = job.failure === "system";
  // Paused by the monthly spending limit rather than the balance: its way
  // out is the limit, not Buy credits.
  const capped = job.blocked === "cap";
  const eyebrow = systemFailure
    ? "Build stopped"
    : reason === "retry"
      ? "Build needs a retry"
      : reason === "credits"
        ? "Build paused"
        : "Build ready to review";

  // The work is called by its project's name, as it is everywhere else.
  const name = job.projectChoiceName?.trim() || job.title;
  // A piece that failed is named, the build page's own join rule ("PCB and Firmware code").
  const failedWords = () => {
    const labels = failedLabels(job.items);
    return `${name} · the ${joinLabels(labels)} ${labels.length <= 1 ? "step" : "steps"} failed`;
  };

  // The build's home is the chat it was started from — that is where its
  // pipeline and its output are. /build/<id> stays as the destination for a
  // job whose chat this browser no longer holds. A paused build's way out is
  // the Buy credits dialog, in place: the build starts once it's covered.
  // A build from the AI workspace opens there; /chat/<id> would also send it on (chat-route.tsx).
  const ctaHref = job.chatId ? (isWorkspaceChat(job.chatId) ? `/ai/${job.chatId}` : `/chat/${job.chatId}`) : `/build/${job.id}`;
  const tone: CornerTone = systemFailure ? "error" : reason === "review" ? "done" : "warning";
  const cornerTitle = systemFailure
    ? `${name} stopped`
    : reason === "retry"
      ? failedWords()
      : reason === "credits"
        ? `${name} is paused`
        : `${name} is ready`;
  const cornerLine = systemFailure
    ? job.creditsRefunded
      ? "The build stopped on our side. Your credits were refunded."
      : "The build stopped on our side."
    : reason === "credits"
      ? capped
        ? "You reached your monthly limit"
        : "Buy credits to start it"
      : eyebrow;

  return createPortal(
    <CornerNotice
      key={`${job.id}:${reason}`}
      tone={tone}
      title={cornerTitle}
      line={cornerLine}
      onHold={(on) => setHeldId(on ? job.id : null)}
      closeLabel="Dismiss this notification"
      onClose={() => dismissAttention(job.id)}
      action={
        reason === "credits" && capped ? (
          <Link href={CREDIT_ALERTS_HREF} className={CORNER_ACTION}>
            Change limit
          </Link>
        ) : reason === "credits" ? (
          <BuyCreditsButton need={jobCost(job)} className={CORNER_ACTION}>
            Buy credits
          </BuyCreditsButton>
        ) : (
          <Link href={ctaHref} className={CORNER_ACTION}>
            Open build
          </Link>
        )
      }
    />,
    slot,
  );
}
