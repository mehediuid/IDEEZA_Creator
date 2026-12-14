"use client";

// The plan's two allowances (owner 2026-12-03, report LSQUG71isiWGrHEKoGwH1v):
//
// - PROJECTS (Free 3 · Tinkerer 5 · Builder 20 · Disruptor 50) count only once a project is
//   published — Keep private, Give or Sell. Generating, saving and adding never use one. So the
//   one place they are checked is Publish: the ProjectLimitCard takes the place of the choices
//   there, before any wallet, video or form (publish-dialog.tsx).
// - DRAFTS (twice the projects: Free 6 · Tinkerer 10 · Builder 40 · Disruptor 100) count the
//   projects not published yet. They are checked only when a new idea is sent (Home's Generate,
//   Build manually's new project); the DraftLimitCard takes the send's place and the idea stays
//   in the box. A run that has started is never stopped for it, and a draft is never removed.
//
// The demo projects every account starts with and a project bought whole take neither (takesPlanSlot).
// Both cards: never a warning hung under a form (owner, 2026-11-08) — one designed state with one
// primary action. Neutral surface and brand tints, so they read the same in light and dark.

import * as React from "react";
import Link from "next/link";
import { Folder01Icon, FolderEditIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, buttonVariants } from "@/components/ideeza";
import { useWelcomeOffer } from "@/components/credits/welcome-offer";
import { useJourneyCoupon } from "@/components/journey/use-journey";
import { COUPON_WORDS, couponCheckoutHref, couponLastDay } from "@/lib/journey/rewards";
import { offerPrice } from "@/lib/account/welcome-offer";
import { readBriefDraft } from "@/lib/brief/project-brief";
import { checkoutHref } from "@/lib/create/checkout-route";
import { usd } from "@/lib/create/credit-pricing";
import { useCreatePlan } from "@/lib/create/plan";
import { planOf, priceOf } from "@/lib/create/plans";
import { draftRoom, draftsAllowed, pitchCycle, pitchPlan, projectRoom, takesPlanSlot } from "@/lib/create/upsell";
import { projectStatus } from "@/lib/manual/project-summary";
import { useManualProjects, type ManualProject } from "@/lib/manual/projects";
import { listingViewOf } from "@/lib/market/listing";
import { useMarket } from "@/lib/market/market-store";
import type { ListingMetadata } from "@/lib/market/types";
import { cn } from "@/lib/utils";

const MY_PROJECTS_HREF = "/projects";
const MY_DRAFTS_HREF = "/projects?tab=draft";
/** Tiles drawn for the plan's slots; past this many, the count says the rest. */
const MAX_TILES = 5;
const NO_METADATA: ListingMetadata = { name: "", description: "", products: [], cover: null, at: 0 };

/** The maker's own projects (not the demo ones, not one bought whole), split into published and
 *  drafts by the status their page shows. */
function useOwnProjects(): { ready: boolean; published: ManualProject[]; drafts: ManualProject[] } {
  const { hydrated: projectsReady, projects: all } = useManualProjects();
  const { hydrated: marketReady, data: market } = useMarket();
  const [now] = React.useState(() => Date.now());
  return React.useMemo(() => {
    const ready = projectsReady && marketReady;
    if (!ready) return { ready, published: [], drafts: [] };
    const own = all.filter((p) => takesPlanSlot(p.id));
    const published: ManualProject[] = [];
    const drafts: ManualProject[] = [];
    for (const p of own) {
      const status = projectStatus(p, readBriefDraft(p.id), {
        listing: listingViewOf(p.id, { ...market, now, current: NO_METADATA }),
        sales: market.sales,
      });
      (status === "draft" ? drafts : published).push(p);
    }
    return { ready, published, drafts };
  }, [projectsReady, marketReady, all, market, now]);
}

/** Whether one more PUBLISHED project fits the plan, and what to say when it doesn't. */
export function useProjectRoom() {
  const { hydrated: planReady, sub } = useCreatePlan();
  const own = useOwnProjects();
  const room = projectRoom(sub.tier, own.published.length);
  const plan = planOf(sub.tier);
  const pitch = pitchPlan(sub.tier);
  const ready = planReady && own.ready;
  const cycle = pitchCycle(sub);
  return {
    ready,
    full: ready && room.full,
    held: room.held,
    allowed: room.allowed,
    left: Math.max(0, room.allowed - room.held),
    plan,
    pitch,
    tier: sub.tier,
    cycle,
    names: own.published.map((p) => p.name),
    upgradeHref: pitch ? checkoutHref({ kind: "plan", tier: pitch.tier, cycle }) : null,
  };
}

/** Whether one more draft fits the plan — checked when a new idea is sent. */
export function useDraftRoom() {
  const { hydrated: planReady, sub } = useCreatePlan();
  const own = useOwnProjects();
  const room = draftRoom(sub.tier, own.drafts.length);
  const pitch = pitchPlan(sub.tier);
  const ready = planReady && own.ready;
  const cycle = pitchCycle(sub);
  return {
    ready,
    full: ready && room.full,
    held: room.held,
    allowed: room.allowed,
    plan: planOf(sub.tier),
    pitch,
    upgradeHref: pitch ? checkoutHref({ kind: "plan", tier: pitch.tier, cycle }) : null,
  };
}

/** "3 of 3 used on Free · Builder gives you 20" — the new-project option's own line when it's full. */
export function useNewProjectHint(): string | null {
  const room = useProjectRoom();
  if (!room.full) return null;
  return `${room.held} of ${room.allowed} used on ${room.plan.name}${room.pitch ? ` · ${room.pitch.name} gives you ${room.pitch.projects}` : ""}`;
}

export function ProjectLimitCard({
  projectName,
  onKeepDraft,
  className,
}: {
  /** The project being published, by name. */
  projectName?: string;
  /** "Keep it as a draft": the dialog's own way out; nothing changes. */
  onKeepDraft?: () => void;
  className?: string;
}) {
  const room = useProjectRoom();
  const offer = useWelcomeOffer();
  const journeyCoupon = useJourneyCoupon();
  const headingId = React.useId();
  if (!room.full) return null;

  // The creator journey's Stage 5 coupon, while it works on Free: the card names its plan instead.
  const coupon = room.tier === "free" ? journeyCoupon : null;
  const couponPlan = planOf("tinkerer");
  const { pitch, plan } = room;
  const tiles = Math.min(room.allowed, MAX_TILES);
  // The tile after the folders names the plan the card offers (the coupon's, while it works).
  const offered = coupon ? couponPlan : pitch;
  const more = offered ? offered.projects - room.allowed : 0;
  // The welcome offer halves the first payment while it runs (Free only).
  const offerLive = offer.ready && offer.live && room.tier === "free";
  const price = pitch
    ? offerLive
      ? `${usd(offerPrice(priceOf(pitch.tier, "monthly").period).final)} for the first month`
      : `${usd(priceOf(pitch.tier, room.cycle).perMonth)} a month`
    : null;

  return (
    <section
      aria-labelledby={headingId}
      className={cn("flex flex-col gap-10 rounded-2xl border border-solid border-border bg-bg-surface p-10", className)}
    >
      <div className="flex flex-wrap items-center gap-4">
        {Array.from({ length: tiles }, (_, i) => (
          <span
            key={i}
            aria-hidden
            title={room.names[i]}
            className="inline-flex size-[40px] items-center justify-center rounded-lg bg-bg-brand-subtle text-text-brand"
          >
            <Icon icon={Folder01Icon} size={20} />
          </span>
        ))}
        {more > 0 && offered && (
          <span
            aria-hidden
            className="inline-flex h-[40px] items-center rounded-lg border border-dashed border-border-strong px-6 text-md font-medium leading-md text-text-tertiary"
          >
            +{more.toLocaleString("en-US")} with {offered.name}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <h3 id={headingId} className="text-lg font-semibold leading-lg text-text-primary">
          You&apos;ve used {room.held} of {room.allowed} {room.allowed === 1 ? "project" : "projects"} on {plan.name}
        </h3>
        <p className="text-md leading-md text-text-secondary">
          {projectName ?? "This project"} stays a draft, with everything it has. To publish it, make room or get more
          projects.
          {coupon
            ? ` ${couponPlan.name} gives you ${couponPlan.projects.toLocaleString("en-US")}. Your coupon ${coupon.code} takes ${COUPON_WORDS}, until ${couponLastDay(coupon)}.`
            : pitch && price && ` ${pitch.name} gives you ${pitch.projects.toLocaleString("en-US")} for ${price}.`}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-6">
        {coupon && (
          <Link href={couponCheckoutHref()} className={buttonVariants({ hierarchy: "primary", size: "md" })}>
            Update plan
            <span className="font-regular opacity-[var(--opacity-overlay)]">
              · {couponPlan.projects.toLocaleString("en-US")} projects · first month {coupon.value}% off
            </span>
          </Link>
        )}
        {!coupon && pitch && room.upgradeHref && (
          <Link href={room.upgradeHref} className={buttonVariants({ hierarchy: "primary", size: "md" })}>
            Upgrade to {pitch.name}
            <span className="font-regular opacity-[var(--opacity-overlay)]">
              · {pitch.projects.toLocaleString("en-US")} projects
            </span>
          </Link>
        )}
        {onKeepDraft && (
          <Button type="button" hierarchy="secondary" size="md" onClick={onKeepDraft}>
            Keep it as a draft
          </Button>
        )}
        <Link
          href={MY_PROJECTS_HREF}
          className="rounded-sm text-md font-semibold leading-md text-text-link outline-none hover:text-text-link-hover focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          Free up a project
        </Link>
      </div>
    </section>
  );
}

/** A new idea with every draft in use (report design 3): this takes the send's place, before any
 *  credit moves; what the maker typed stays in the box. */
export function DraftLimitCard({ className }: { className?: string }) {
  const room = useDraftRoom();
  const headingId = React.useId();
  if (!room.full) return null;
  const { pitch } = room;
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "flex flex-col gap-8 rounded-2xl border border-solid border-border bg-bg-surface p-10",
        className,
      )}
    >
      <div className="flex items-start gap-6">
        <span
          aria-hidden
          className="inline-flex size-[40px] shrink-0 items-center justify-center rounded-lg bg-bg-brand-subtle text-text-brand"
        >
          <Icon icon={FolderEditIcon} size={20} />
        </span>
        <div className="flex min-w-0 flex-col gap-2">
          <h3 id={headingId} className="m-0 text-lg font-semibold leading-lg text-text-primary">
            You&apos;re keeping {room.held} of {room.allowed} drafts
          </h3>
          <p className="m-0 text-md leading-md text-text-secondary">
            Publish or delete a draft to start a new idea. Your idea stays here.
            {pitch && ` ${pitch.name} keeps ${draftsAllowed(pitch.tier).toLocaleString("en-US")} drafts.`}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-6">
        <Link href={MY_DRAFTS_HREF} className={buttonVariants({ hierarchy: "primary", size: "md" })}>
          See my drafts
        </Link>
        {pitch && room.upgradeHref && (
          <Link href={room.upgradeHref} className={buttonVariants({ hierarchy: "secondary", size: "md" })}>
            Get more room
          </Link>
        )}
      </div>
    </section>
  );
}

/**
 * C7 of the upgrade plan: contributors past the plan's amount, said on the project's
 * Team tab (Earn carries no upgrade talk, plan rule). Soft — adding
 * one still works (decision 2); the note says which plans include them.
 */
export function ContributorsPlanNote({ count, className }: { count: number; className?: string }) {
  const { hydrated, sub } = useCreatePlan();
  if (!hydrated) return null;
  const plan = planOf(sub.tier);
  const pitch = pitchPlan(sub.tier);
  if (!pitch || count < plan.contributors) return null;
  const n = (v: number) => `${v.toLocaleString("en-US")} ${v === 1 ? "contributor" : "contributors"}`;
  const line =
    sub.tier === "free"
      ? `Contributors come with Tinkerer (${planOf("tinkerer").contributors}) and Builder (${planOf("builder").contributors}).`
      : `Your ${plan.name} plan includes ${n(plan.contributors)}. ${pitch.name} has ${pitch.contributors.toLocaleString("en-US")}.`;
  return (
    <p className={cn("m-0 text-md leading-md text-text-secondary", className)}>
      {line}{" "}
      <Link
        href={checkoutHref({ kind: "plan", tier: pitch.tier, cycle: pitchCycle(sub) })}
        className="rounded-sm font-semibold text-text-link outline-none hover:text-text-link-hover focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        See {pitch.name}
      </Link>
    </p>
  );
}
