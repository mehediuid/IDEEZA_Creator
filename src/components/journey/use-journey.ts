"use client";

// The creator journey's host: reads the user's own work from the app's stores, keeps the account's
// small record (`ideeza:journey`, swapped per account by the work vault like every `ideeza:` key),
// notes when each stage first opens (Stage 5's coupon runs from it), and claims a stage's prize into
// the credit ledger once (`journey:stage-n`). The rules are lib/journey/steps.ts and rewards.ts;
// this file only reads and writes.

import * as React from "react";
import { readBriefDraft } from "@/lib/brief/project-brief";
import { projectLockOf } from "@/lib/commerce/edit-gate";
import type { Coupon } from "@/lib/create/coupons";
import { useCredits } from "@/lib/create/credits";
import { useCreateHistory } from "@/lib/create/history";
import { useCreatePlan } from "@/lib/create/plan";
import { PLANS } from "@/lib/create/plans";
import { takesPlanSlot } from "@/lib/create/upsell";
import { COMMENTS_KEY, decodeComments } from "@/lib/innovations/comments-store";
import { isOwnThread } from "@/lib/innovations/threads";
import { ME_ID } from "@/lib/innovations/types";
import { journeyFactsOf, type JourneyProject } from "@/lib/journey/facts";
import { feeFreeWaiting, liveJourneyCoupon, prizeExpiresAt } from "@/lib/journey/rewards";
import { IDEEZA_FEE_BPS } from "@/lib/market/fee";
import {
  claimed as claimedRecord,
  complete,
  hidden as isHidden,
  hiddenFor,
  isOpen,
  journeyNow,
  journeyShows,
  newRecord,
  prizeOrderId,
  recordIn,
  seen as seenRecord,
  withOpened,
  type JourneyFacts,
  type JourneyNow,
  type JourneyRecord,
  type JourneyStage,
} from "@/lib/journey/steps";
import { parseStored, readStoredKey, subscribeStores, useStoredKey, writeStoredKey } from "@/lib/key-store";
import { reportedIdParts } from "@/lib/data/reports";
import { postIdOfProject } from "@/lib/innovations/slug";
import { readBusinessPlan } from "@/lib/manual/business-plan-store";
import { decodeManufacturing, MANUFACTURING_KEY } from "@/lib/manufacturing/store";
import { buildsOf, productsOfProject } from "@/lib/manual/project-read";
import { mediaIn } from "@/lib/manual/project-media";
import { projectStatus } from "@/lib/manual/project-summary";
import { useManualProjects } from "@/lib/manual/projects";
import { liveTracksOf } from "@/lib/market/editions";
import { useProjectsEditions } from "@/lib/market/editions-store";
import { listingViewOf } from "@/lib/market/listing";
import { useMarket } from "@/lib/market/market-store";
import type { ListingMetadata } from "@/lib/market/types";
import { readNetworks } from "@/lib/network/store";
import { useMyPhoto } from "@/lib/people/photo-store";
import { useMyProfile } from "@/lib/people/profile-store";

export const JOURNEY_KEY = "ideeza:journey";
const NO_METADATA: ListingMetadata = { name: "", description: "", products: [], cover: null, at: 0 };
const PUBLIC = new Set(["listed", "paused", "sold", "given"]);
const COMMENTS_PREFIX = COMMENTS_KEY("");
const NETWORK_EVENT = "ideeza:network-change";
const MINE = postIdOfProject("");

export const decodeRecord = recordIn;

/** The account's journey record, live (the rewards read it: the coupon, the fee, the badge). */
export function useJourneyRecord(): { hydrated: boolean; record: JourneyRecord | null } {
  const { hydrated, raw } = useStoredKey(JOURNEY_KEY);
  return { hydrated, record: React.useMemo(() => decodeRecord(raw), [raw]) };
}

/** Stage 5's coupon while it still works (null before the stage opens, once used, once past). */
export function useJourneyCoupon(): Coupon | null {
  const { record } = useJourneyRecord();
  const { sub } = useCreatePlan();
  const [now] = React.useState(() => Date.now());
  return React.useMemo(() => liveJourneyCoupon(record, sub.orders, now), [record, sub.orders, now]);
}

/** The fee on the user's next sale of `projectId`, for the "Each sale" boxes and payout lines:
 *  0 while Stage 3's fee-free sale waits and the project is the user's own, else IDEEZA's fee.
 *  The sale itself reads the same rule (rewards.ts journeyFeeBps). */
export function useNextSaleFeeBps(projectId: string): number {
  const { record } = useJourneyRecord();
  const { data: market } = useMarket();
  const { projects } = useManualProjects();
  return React.useMemo(() => {
    const own = new Set(projects.filter((p) => takesPlanSlot(p.id)).map((p) => p.id));
    if (!own.has(projectId)) return IDEEZA_FEE_BPS;
    return feeFreeWaiting(record, market.sales, (id) => own.has(id)) ? 0 : IDEEZA_FEE_BPS;
  }, [record, market.sales, projects, projectId]);
}

/** The record as it is now, outside React. */
export function readJourneyRecord(): JourneyRecord | null {
  return decodeRecord(readStoredKey(JOURNEY_KEY));
}

/** A number that changes whenever a store does (the key store, and the network store, which writes
 *  past it), so reads of keys the journey has no hook for stay fresh. */
function useStoresTick(): number {
  const [tick, setTick] = React.useState(0);
  React.useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    const off = subscribeStores(bump);
    window.addEventListener(NETWORK_EVENT, bump);
    window.addEventListener("storage", bump);
    return () => {
      off();
      window.removeEventListener(NETWORK_EVENT, bump);
      window.removeEventListener("storage", bump);
    };
  }, []);
  return tick;
}

/** Comments this account wrote on other creators' projects and products (deleted ones don't count). */
function commentsOnOthers(): number {
  let n = 0;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key?.startsWith(COMMENTS_PREFIX)) continue;
      const postId = key.slice(COMMENTS_PREFIX.length);
      if (isOwnThread(postId)) continue;
      const stored = decodeComments(window.localStorage.getItem(key), postId);
      n += stored?.comments.filter((c) => c.authorId === ME_ID && c.deletedAt == null).length ?? 0;
    }
  } catch {}
  return n;
}

const REPORTED_POSTS_KEY = "ideeza:innovations:reported-posts";

/** Projects reported from any account in this browser (each account keeps the reports it made, and
 *  a signed-out account's wait under its parked prefix): "mine:<projectId>", or "…#<productId>" for
 *  one of its products. Until there is moderation, a report is enough to stop it counting. */
function reportedProjects(): Set<string> {
  const out = new Set<string>();
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key?.endsWith(REPORTED_POSTS_KEY)) continue;
      const { value } = parseStored(window.localStorage.getItem(key));
      if (!Array.isArray(value)) continue;
      for (const id of value) {
        if (typeof id !== "string") continue;
        const post = reportedIdParts(id).postId;
        if (post.startsWith(MINE)) out.add(post.slice(MINE.length));
      }
    }
  } catch {}
  return out;
}

/** Quote requests sent from the user's own projects (the planted sample work never counts). */
function quotesFrom(own: ReadonlySet<string>): number {
  const data = decodeManufacturing(readStoredKey(MANUFACTURING_KEY));
  if (!data) return 0;
  const drafts = new Map(data.drafts.map((d) => [d.id, d]));
  return data.requests.filter((r) => {
    const d = drafts.get(r.draftId);
    return !!d && !d.sample && !!d.projectId && own.has(d.projectId);
  }).length;
}

export type Journey = {
  ready: boolean;
  /** The pill shows (Free, or an account that started on Free and hasn't settled every stage). */
  show: boolean;
  facts: JourneyFacts;
  now: JourneyNow;
  record: JourneyRecord | null;
  hidden: boolean;
  /** Stage 5's coupon once the stage has opened, until it is used or runs out (null otherwise). */
  coupon: Coupon | null;
  /** Stage 3's fee-free first sale: still to come, already used, or not won yet. */
  feeFree: "waiting" | "used" | null;
  /** The account's plan, as the listing step's room line reads it. */
  plan: { name: string; projects: number };
  /** Adds the stage's prize to the ledger once and records it; false when it can't (not open, not
   *  complete, no prize, already had). */
  claim: (stage: JourneyStage) => boolean;
  hide: () => void;
  unhide: () => void;
  /** The popover was opened: what is done now isn't news any more. */
  markSeen: () => void;
};

export function useJourney(): Journey {
  const { hydrated: projectsReady, projects } = useManualProjects();
  const { hydrated: historyReady, builds } = useCreateHistory();
  const { hydrated: marketReady, data: market } = useMarket();
  const { hydrated: planReady, sub } = useCreatePlan();
  const { hydrated: profileReady, fields: profile } = useMyProfile();
  const photo = useMyPhoto();
  const credits = useCredits();
  const { hydrated: recordReady, record } = useJourneyRecord();
  const tick = useStoresTick();
  const [now] = React.useState(() => Date.now());

  const own = React.useMemo(
    () => projects.filter((p) => takesPlanSlot(p.id)).slice().sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)),
    [projects],
  );
  const ownIds = React.useMemo(() => own.map((p) => p.id), [own]);
  const { hydrated: editionsReady, record: tracks } = useProjectsEditions(ownIds);

  const facts = React.useMemo<JourneyFacts>(() => {
    void tick; // the reads below are of keys without a hook of their own
    const reported = reportedProjects();
    const rows: JourneyProject[] = own.map((p) => {
      const refs = buildsOf(p, builds);
      const built = productsOfProject(p, refs).filter(
        (x) =>
          x.dropped === null &&
          !!x.built &&
          x.built.product.items.filter((i) => i.status !== "skipped").every((i) => i.status === "ready"),
      ).length;
      const status = projectStatus(p, readBriefDraft(p.id), {
        listing: listingViewOf(p.id, { ...market, now, current: NO_METADATA }),
        sales: market.sales,
      });
      const locked = projectLockOf(p, market.sales) !== null;
      const copyLive = liveTracksOf(
        tracks.filter((t) => t.projectId === p.id),
        market.sales,
        locked,
      ).length > 0;
      return {
        id: p.id,
        name: p.name,
        built,
        shared: typeof p.showcasedAt === "number",
        public: PUBLIC.has(status) || copyLive,
        // A plan with at least one section written (QA 2026-12-15: a run where the writer failed
        // every section left an empty version, and the step was ticked).
        businessPlan: (readBusinessPlan(p.id)?.versions ?? []).some((v) => v.sections.some((x) => x.state === "done")),
        network: readNetworks(p.id).some((n) => n.productIds.length >= 2),
        pictures: (mediaIn(p.media)?.pictures.length ?? 0) > 0,
        reported: reported.has(p.id),
      };
    });
    return journeyFactsOf(rows, {
      // "A few lines about you": the headline or the About text (QA 2026-12-15: a maker who filled
      // only the Headline, the form's first box, was never counted).
      profile: !!photo.url && (profile.bio.trim().length > 0 || profile.headline.trim().length > 0),
      comments: commentsOnOthers(),
      quotes: quotesFrom(new Set(ownIds)),
    });
  }, [own, ownIds, builds, market, now, tracks, profile.bio, profile.headline, photo.url, tick]);

  const ready =
    projectsReady && historyReady && marketReady && planReady && profileReady && photo.hydrated && recordReady && editionsReady && credits.hydrated;
  const onFree = sub.tier === "free";

  // The first count: written once the stores are read, so a stage the account had already
  // finished is recorded as done before (counted, no prize: N6).
  React.useEffect(() => {
    if (!ready || record) return;
    writeStoredKey(JOURNEY_KEY, newRecord(Date.now(), onFree, facts));
  }, [ready, record, onFree, facts]);

  // A stage that has just opened is noted with when (Stage 5's coupon counts its days from it).
  React.useEffect(() => {
    if (!ready || !record) return;
    const next = withOpened(record, facts, Date.now());
    if (next !== record) writeStoredKey(JOURNEY_KEY, next);
  }, [ready, record, facts]);

  const fallback = React.useMemo(() => newRecord(now, onFree, facts), [now, onFree, facts]);
  const rec = record ?? fallback;
  const state = React.useMemo(() => journeyNow(facts, rec), [facts, rec]);

  const write = React.useCallback((fn: (r: JourneyRecord) => JourneyRecord) => {
    const current = readJourneyRecord();
    if (current) writeStoredKey(JOURNEY_KEY, fn(current));
  }, []);

  const claim = React.useCallback(
    (stage: JourneyStage): boolean => {
      const current = readJourneyRecord();
      if (!current || stage.prize <= 0 || current.claimed[stage.n] != null) return false;
      if (!isOpen(stage, facts) || !complete(stage, facts)) return false;
      const at = Date.now();
      credits.grant({ orderId: prizeOrderId(stage), credits: stage.prize, plan: `Creator journey · Stage ${stage.n}`, ts: at, expiresAt: prizeExpiresAt(at) });
      writeStoredKey(JOURNEY_KEY, seenRecord(claimedRecord(current, stage, at), facts));
      return true;
    },
    [credits, facts],
  );

  const ownSet = React.useMemo(() => new Set(ownIds), [ownIds]);
  const coupon = React.useMemo(() => liveJourneyCoupon(record, sub.orders, now), [record, sub.orders, now]);
  const plan = React.useMemo(() => {
    const p = PLANS.find((x) => x.tier === sub.tier) ?? PLANS[0];
    return { name: p.name, projects: p.projects };
  }, [sub.tier]);
  const feeFree = record?.claimed[3] == null ? null : feeFreeWaiting(record, market.sales, (id) => ownSet.has(id)) ? "waiting" : "used";

  return {
    ready,
    show: ready && journeyShows(record, onFree, state),
    facts,
    now: state,
    record,
    hidden: !!record && isHidden(record, now),
    coupon,
    feeFree,
    plan,
    claim,
    hide: () => write((r) => hiddenFor(r, Date.now())),
    unhide: () => write((r) => ({ ...r, hiddenUntil: undefined })),
    markSeen: () => write((r) => seenRecord(r, facts)),
  };
}
