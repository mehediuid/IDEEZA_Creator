// The creator journey (owner 2026-12-14, plan https://claude.ai/artifact/TKQcqXVgve3NdH3M9os3AV,
// stages and rewards in the business case https://claude.ai/artifact/8U3dfxrJwiqvVcrqBAdVUY):
// a push from IDEEZA's side for Free users. Five stages of three steps:
//
// - Stages 1, 3 and 5 carry a prize (150, 200, 500 AI credits; with sign-up's 150, 1,000 in all,
//   each prize about what the next stage's work costs) and push work out in public: products in one
//   project, projects on Innovations, projects listed or given, each going further than the last
//   (1 → 2 → 3, 1 → 2 → 3, 1 → 2 → 4; the fourth listing is past Free's three published projects).
// - Stages 2 and 4 carry no prize but have to be passed: small features that make a project ready to
//   sell (a profile, a business plan, a comment on someone else's project; a network, a
//   manufacturer's quote, pictures of your own). They cost no credits.
// - A stage opens once every stage before it has its three steps done (not when its prize is
//   claimed). A locked stage shows what it holds, greyed. Work done earlier counts the moment its
//   stage opens. Only the journey's stages open in order: every feature of the app stays open to
//   everyone, always (owner: "ফিচার কোনটাই লক থাকবে না").
//
// Beside the credits (rewards.ts): Stage 3 takes no IDEEZA fee off the first sale, Stage 5 hands a
// coupon the moment it opens (the wall is inside it, so a coupon after it would come too late), and
// finishing Stage 5 gives a "Founding creator" badge. The steps never talk about upgrading; the
// app's own limit card speaks at the wall.
//
// Pure: the host reads the facts from the stores (`journeyFactsOf` in facts.ts, read by
// components/journey/use-journey.ts) and the account's own small record (`JourneyRecord`), and this
// file says where the user stands.

import { PLANS } from "../create/plans";

export type StageN = 1 | 2 | 3 | 4 | 5;

export type JourneyStepId =
  | "build"
  | "secondProduct"
  | "thirdProduct"
  | "share"
  | "shareTwo"
  | "shareThree"
  | "goPublic"
  | "publicTwo"
  | "publicFour"
  | "profile"
  | "businessPlan"
  | "comment"
  | "network"
  | "quote"
  | "pictures";

/** A project the journey links to. */
export type JourneyRef = { id: string; name: string };

/** A project that could still move a step, with its built products. */
export type JourneyPick = JourneyRef & { built: number };

/** The steps about one of the user's projects (their button goes to My projects). */
export type JourneyPickTrack = "build" | "share" | "public" | "businessPlan" | "network" | "quote" | "pictures";

/** What the journey reads of the user's own work (never the demo projects, never one bought whole). */
export type JourneyFacts = {
  /** The most products with a finished build in one of the user's projects. */
  builtInOneProject: number;
  /** The project those builds belong to. */
  lead: JourneyRef | null;
  /** The user's projects shared on Innovations. */
  sharedProjects: number;
  /** The user's projects out in public: listed, paused, sold or given, or with a copy on sale.
   *  Keep private never counts. */
  publicProjects: number;
  /** 1 once the profile has a photo and a few lines about you. */
  profile: number;
  /** The user's projects with a business plan written. */
  businessPlans: number;
  /** Comments the user wrote on other creators' projects or products. */
  comments: number;
  /** The user's projects with a network joining two or more of their products. */
  networks: number;
  /** Quote requests the user sent to manufacturers (never the planted sample work). */
  quotes: number;
  /** The user's projects with pictures of their own on Media. */
  pictures: number;
  /** For each step about a project, every project that could still move it (the lead first). Any
   *  of them counts; with none left, the step's button starts a new idea instead. */
  picks: Record<JourneyPickTrack, JourneyPick[]>;
  /** The user's shared or public projects that were reported: they don't count for sharing or listing
   *  (owner 2026-12-16), so a stage that needs them waits. */
  reported?: readonly string[];
};

/** The lines a step counts along: the prize stages' three, and one for each small feature. */
export type JourneyTrack = "build" | "share" | "public" | "profile" | "businessPlan" | "comment" | "network" | "quote" | "pictures";

export type JourneyStep = {
  id: JourneyStepId;
  track: JourneyTrack;
  /** How far the track has to get: products in one project, or projects shared / public, or 1. */
  goal: number;
  /** The step in the app's words. It never names a project: any of the user's projects counts. */
  title: string;
  /** The step in a few words (the pill's second line, "Next: …"). */
  short: string;
  done: (f: JourneyFacts) => boolean;
};

export type JourneyStage = {
  n: StageN;
  /** Its name in the popover ("Ready to sell"). */
  name: string;
  /** AI credits once its three steps are done; 0 on a stage without a prize. */
  prize: number;
  /** Stage 3: the first sale after the claim keeps the whole price (rewards.ts). */
  feeFree?: boolean;
  /** Stage 5: a coupon handed out the moment the stage opens (rewards.ts). */
  coupon?: boolean;
  /** Stage 5: the "Founding creator" badge once claimed. */
  badge?: boolean;
  steps: readonly JourneyStep[];
};

/** How far the user has got on a step's track. */
export function haveOf(track: JourneyTrack, f: JourneyFacts): number {
  switch (track) {
    case "build":
      return f.builtInOneProject;
    case "share":
      return f.sharedProjects;
    case "public":
      return f.publicProjects;
    case "profile":
      return f.profile;
    case "businessPlan":
      return f.businessPlans;
    case "comment":
      return f.comments;
    case "network":
      return f.networks;
    case "quote":
      return f.quotes;
    case "pictures":
      return f.pictures;
  }
}

function step(id: JourneyStepId, track: JourneyTrack, goal: number, title: string, short: string): JourneyStep {
  return { id, track, goal, title, short, done: (f) => haveOf(track, f) >= goal };
}

/** A step's words where it is read: the phone app has no Innovations, its share goes to your Feed (the
 *  same post; QA 2026-12-15: the phone sheet said "Share 3 projects on Innovations"). */
export function stepTitle(s: JourneyStep, phone: boolean): string {
  return phone ? s.title.replace(/ on Innovations$/, " to your Feed") : s.title;
}

export const JOURNEY_STAGES: readonly JourneyStage[] = [
  {
    n: 1,
    name: "First product",
    prize: 150,
    steps: [
      step("build", "build", 1, "Build your first product", "Build your first product"),
      step("share", "share", 1, "Share a project on Innovations", "Share a project"),
      step("goPublic", "public", 1, "List a project, or give it to the community", "List or give a project"),
    ],
  },
  {
    n: 2,
    name: "Ready to sell",
    prize: 0,
    steps: [
      step("profile", "profile", 1, "Add a photo and a few lines about you", "Complete your profile"),
      step("businessPlan", "businessPlan", 1, "Write a business plan for a project", "Write a business plan"),
      step("comment", "comment", 1, "Comment on another creator's project", "Comment on a project"),
    ],
  },
  {
    n: 3,
    name: "Grow",
    prize: 200,
    feeFree: true,
    steps: [
      step("secondProduct", "build", 2, "Add a second product to a project", "Add a second product"),
      step("shareTwo", "share", 2, "Share 2 projects on Innovations", "Share 2 projects"),
      step("publicTwo", "public", 2, "List or give 2 projects", "List or give 2 projects"),
    ],
  },
  {
    n: 4,
    name: "Go further",
    prize: 0,
    steps: [
      step("network", "network", 1, "Connect a project's products in a network", "Connect your products"),
      step("quote", "quote", 1, "Ask a manufacturer for a quote", "Ask for a quote"),
      step("pictures", "pictures", 1, "Add pictures of your own to a project's Media", "Add your own pictures"),
    ],
  },
  {
    n: 5,
    name: "Creator",
    prize: 500,
    coupon: true,
    badge: true,
    steps: [
      step("thirdProduct", "build", 3, "Add a third product to a project", "Add a third product"),
      step("shareThree", "share", 3, "Share 3 projects on Innovations", "Share 3 projects"),
      step("publicFour", "public", 4, "List or give 4 projects", "List or give 4 projects"),
    ],
  },
];

/** The stages with a prize. */
export const PRIZE_STAGES = JOURNEY_STAGES.filter((s) => s.prize > 0);

/** Sign-up's credits: Free's one grant, already the user's when the journey starts. */
export const JOURNEY_SIGNUP = PLANS.find((p) => p.tier === "free")?.credits ?? 0;
/** The three prizes together. */
export const JOURNEY_PRIZES = JOURNEY_STAGES.reduce((sum, s) => sum + s.prize, 0);
/** The one number the journey is told by: sign-up and the prizes (1,000). */
export const JOURNEY_TOTAL = JOURNEY_SIGNUP + JOURNEY_PRIZES;

/** The account's own record (localStorage `ideeza:journey`, per account like every work key). */
export type JourneyRecord = {
  v: 1;
  /** When the journey first counted this account. */
  startedAt: number;
  /** The account was on Free when the journey started: only then does it ever show. */
  free: boolean;
  /** Prize stages whose prize was claimed, with when. */
  claimed: Partial<Record<StageN, number>>;
  /** Stages already done when the journey first counted the account: counted, no prize (N6). */
  before: StageN[];
  /** When each stage was first seen open (Stage 5's coupon runs from it). */
  opened?: Partial<Record<StageN, number>>;
  /** How many steps were done when the popover was last opened (the yellow dot is anything new since). */
  seenDone: number;
  /** "Hide for 7 days": the pill is only its ring until then. */
  hiddenUntil?: number;
};

// A record from the three-stage journey (no `opened`): its Stages 1, 2 and 3 are now 1, 3 and 5.
const OLD_STAGE: Record<number, StageN> = { 1: 1, 2: 3, 3: 5 };

/** The stored record, or null when there is none or it can't be read. A record from the
 *  three-stage journey is read in five stages, its prizes kept on the stages that now carry them. */
export function recordIn(raw: string | null): JourneyRecord | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as JourneyRecord;
    if (!v || v.v !== 1 || typeof v.startedAt !== "number") return null;
    const claimed = v.claimed ?? {};
    const before = v.before ?? [];
    if (v.opened) return { ...v, claimed, before };
    return {
      ...v,
      claimed: Object.fromEntries(Object.entries(claimed).map(([k, at]) => [OLD_STAGE[Number(k)] ?? Number(k), at])),
      before: before.map((n) => OLD_STAGE[n] ?? n),
      opened: {},
    };
  } catch {
    return null;
  }
}

export const HIDE_DAYS = 7;
const DAY = 86_400_000;

export const complete = (s: JourneyStage, f: JourneyFacts): boolean => s.steps.every((st) => st.done(f));

/** A stage opens once every stage before it has its three steps done. */
export function isOpen(s: JourneyStage, f: JourneyFacts): boolean {
  return JOURNEY_STAGES.filter((x) => x.n < s.n).every((x) => complete(x, f));
}

/** The stages done in order from the start: what the journey counts as done (a later stage's work
 *  waits until its stage opens). */
export function doneInOrder(f: JourneyFacts): JourneyStage[] {
  const out: JourneyStage[] = [];
  for (const s of JOURNEY_STAGES) {
    if (!complete(s, f)) break;
    out.push(s);
  }
  return out;
}

/** Each open stage with the moment it was first seen open; the same object when none is new. */
function openedNow(opened: Partial<Record<StageN, number>>, f: JourneyFacts, at: number): Partial<Record<StageN, number>> {
  let next = opened;
  for (const s of JOURNEY_STAGES) if (next[s.n] == null && isOpen(s, f)) next = { ...next, [s.n]: at };
  return next;
}

export function newRecord(at: number, free: boolean, facts: JourneyFacts): JourneyRecord {
  const before = doneInOrder(facts).map((s) => s.n);
  // seenDone -1: never opened, so the pill carries its dot until the first look.
  return { v: 1, startedAt: at, free, claimed: {}, before, opened: openedNow({}, facts, at), seenDone: -1 };
}

/** Steps done in the stages that are open (a locked stage's steps aren't counted yet). */
export function doneCount(f: JourneyFacts): number {
  return JOURNEY_STAGES.filter((s) => isOpen(s, f)).reduce((n, s) => n + s.steps.filter((st) => st.done(f)).length, 0);
}


/** A stage is settled once it needs nothing more: a prize stage claimed (or done before the journey
 *  counted the account), a stage without a prize done. */
export function settledOf(rec: JourneyRecord, f: JourneyFacts): (s: JourneyStage) => boolean {
  return (s) => (s.prize > 0 ? rec.claimed[s.n] != null || rec.before.includes(s.n) : isOpen(s, f) && complete(s, f));
}

export type JourneyNow = {
  /** The stage the user is on: the first one not done yet (the last one once all are done). */
  stage: JourneyStage;
  /** Steps of that stage done. */
  doneInStage: number;
  /** The first step of that stage still to do (null once all three are done). */
  next: JourneyStep | null;
  /** A prize stage, open, whose three steps are done and whose prize waits to be claimed. */
  claimable: JourneyStage | null;
  /** Prize credits claimed so far. */
  earned: number;
  /** Prize credits still to earn. */
  left: number;
  /** Every stage done and every prize claimed (or done before). */
  finished: boolean;
  /** Something changed since the popover was last opened: a step done, or a prize to claim. */
  news: boolean;
};

export function journeyNow(f: JourneyFacts, rec: JourneyRecord): JourneyNow {
  const settled = settledOf(rec, f);
  const claimable = PRIZE_STAGES.find((s) => !settled(s) && isOpen(s, f) && complete(s, f)) ?? null;
  const current = JOURNEY_STAGES.find((s) => !complete(s, f)) ?? null;
  const stage = current ?? JOURNEY_STAGES[JOURNEY_STAGES.length - 1];
  const doneInStage = stage.steps.filter((st) => st.done(f)).length;
  const earned = PRIZE_STAGES.filter((s) => rec.claimed[s.n] != null).reduce((sum, s) => sum + s.prize, 0);
  const missed = PRIZE_STAGES.filter((s) => rec.claimed[s.n] == null && rec.before.includes(s.n)).reduce((sum, s) => sum + s.prize, 0);
  return {
    stage,
    doneInStage,
    next: stage.steps.find((st) => !st.done(f)) ?? null,
    claimable,
    earned,
    left: JOURNEY_PRIZES - earned - missed,
    finished: !current && JOURNEY_STAGES.every(settled),
    news: !!claimable || doneCount(f) > rec.seenDone,
  };
}

/** Whether the journey shows at all: only for an account that started on Free; after an upgrade it
 *  stays until every stage is settled, so Stage 5 (whose steps need what Free doesn't have) can
 *  still be claimed (N1). */
export function journeyShows(rec: JourneyRecord | null, onFree: boolean, now: JourneyNow | null): boolean {
  if (!rec) return onFree;
  if (!rec.free) return false;
  return !now?.finished;
}

export function hidden(rec: JourneyRecord, at: number): boolean {
  return rec.hiddenUntil != null && rec.hiddenUntil > at;
}

/** Claiming a stage: the record after it (the credits themselves are the ledger's, `journey:stage-n`). */
export function claimed(rec: JourneyRecord, stage: JourneyStage, at: number): JourneyRecord {
  if (stage.prize <= 0 || rec.claimed[stage.n] != null) return rec;
  return { ...rec, claimed: { ...rec.claimed, [stage.n]: at } };
}

/** The record with the stages open now noted (the same record when nothing opened since). */
export function withOpened(rec: JourneyRecord, f: JourneyFacts, at: number): JourneyRecord {
  const before = rec.opened ?? {};
  const opened = openedNow(before, f, at);
  return opened === before ? rec : { ...rec, opened };
}

export function hiddenFor(rec: JourneyRecord, at: number): JourneyRecord {
  return { ...rec, hiddenUntil: at + HIDE_DAYS * DAY };
}

export function seen(rec: JourneyRecord, f: JourneyFacts): JourneyRecord {
  const n = doneCount(f);
  return n === rec.seenDone ? rec : { ...rec, seenDone: n };
}

/** The order id the credit ledger keeps a stage's prize under, so it is added once. */
export function prizeOrderId(stage: JourneyStage): string {
  return `journey:stage-${stage.n}`;
}

/** The number the pill and the popover lead with: all 1,000 until a prize is claimed (sign-up's
 *  150 is inside it), then what is still to earn ("650 more"). */
export function journeyHeadline(now: JourneyNow): { n: number; more: boolean } {
  return now.left === JOURNEY_PRIZES ? { n: JOURNEY_TOTAL, more: false } : { n: now.left, more: true };
}

/** The next stage with a prize after `n` (Stage 2 opens Stage 3's 200). */
export function nextPrizeStage(n: StageN): JourneyStage | null {
  return PRIZE_STAGES.find((s) => s.n > n) ?? null;
}

/** The pill's short line: how close the next prize, or the next stage, is. */
export function stepsToGo(now: JourneyNow): string {
  const left = now.stage.steps.length - now.doneInStage;
  const steps = `${left} ${left === 1 ? "step" : "steps"}`;
  if (now.stage.prize > 0) return `${steps} to ${now.stage.prize}`;
  return `${steps} to open Stage ${now.stage.n + 1}`;
}
