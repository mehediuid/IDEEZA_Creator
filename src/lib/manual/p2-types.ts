// Phase 2's project-side shared types (spec §3.3.4): contributors and the
// ownership split, the product-scoped editor, the readiness gate, the lock,
// the edit gate, the delete facts, the legal details and the description
// hint. Their logic lives in the files §3.5 names; this file only fixes the
// shapes, so every task reads one contract.
//
// Types only, with relative imports.

import type { Vesting } from "./vesting";
import type { ProjectVideoStatus } from "../video/project-video";
import type { ProductVideoStatus } from "../video/types";
import type { DemoBuyerId } from "../wallet/types";
import type { ProjectStep } from "./projects";

/** D11: the stored ids stay, so older records read; the words are the Figma's four
 *  (Viewer · Developer · Owner · Freelancer, contributors.ts ROLE_WORD). */
export type ContributorRole = "viewer" | "editor" | "coOwner" | "freelancer";
export type Contributor = {
  id: string;
  name: string;
  role: ContributorRole;
  share: number;
  addedAt: number;
  updatedAt?: number;
  /** An Owner's share given in parts over time (vesting.ts); without it the whole share is theirs at once. */
  vesting?: Vesting;
} & ContributorAccess;

/** D10's 21 modules, in the picker's order (contributor-access.ts MODULES). */
export type ModuleId =
  | "schematic"
  | "pcb"
  | "code"
  | "3d"
  | "assembly"
  | "wiring"
  | "bom"
  | "network"
  | "preview"
  | "video"
  | "products"
  | "settings"
  | "versions"
  | "comments"
  | "premiumParts"
  | "aiGenerate"
  | "aiCredits"
  | "brief"
  | "marketplace"
  | "mint"
  | "legal";
export type AccessLevel = "view" | "edit";
/** F31's statuses; Ended is read off `expiresAt` (contributor-access.ts statusOf). */
export type AccessStatus = "invited" | "requested" | "active" | "declined" | "revoked";
/** How they came: an invite from the Contributors tab, the invite link, or a job post (D12). */
export type AccessSource = "invite" | "link" | "job";
export type AccessEventKind =
  | "requested"
  | "invited"
  | "accepted"
  | "granted"
  | "upgraded"
  | "downgraded"
  | "modules"
  | "expires"
  | "declined"
  | "revoked"
  | "opened";
/** One line of Manage access's Access activity (G14). `by: "you"` = the project's owner did it. */
export type AccessEvent = {
  kind: AccessEventKind;
  at: number;
  by?: "you";
  access?: AccessLevel;
  module?: ModuleId;
  source?: AccessSource;
  /** "expires": the new end, or null when it no longer ends. */
  until?: number | null;
};

/** The Contributors tab's access record (G01–G19), every field optional so a row
 *  written before it (Splits' name · role · share) still reads: no status = Active,
 *  no access = the role's default (contributor-access.ts accessOf). An Owner has full
 *  access and no end date, so `access`, `modules` and `expiresAt` never sit on one. */
export type ContributorAccess = {
  email?: string;
  /** The avatar's colour, a `var(--color-…)` token. */
  tone?: string;
  /** A sample freelancer (lib/freelance/people.ts), Prototype only. */
  freelancerId?: string;
  access?: AccessLevel;
  /** Edit access: the modules they can change (view opens every module read-only). */
  modules?: ModuleId[];
  expiresAt?: number;
  status?: AccessStatus;
  source?: AccessSource;
  jobId?: string;
  jobTitle?: string;
  invitedAt?: number;
  /** Prototype only (D1): when a sample freelancer accepts the invite on their own. */
  acceptsAt?: number;
  grantedAt?: number;
  lastOpenedAt?: number;
  lastOpenedModule?: ModuleId;
  /** Oldest first. */
  activity?: AccessEvent[];
  /** A pending request (status "requested"): when, what level, which modules, their note. */
  requestedAt?: number;
  wantedAccess?: AccessLevel;
  wanted?: ModuleId[];
  requestNote?: string;
};

export type Holder =
  | { kind: "maker" }
  | { kind: "coOwner"; id: string; name: string }
  | { kind: "buyer"; saleId: string; buyerId: DemoBuyerId; name: string };
export type Holding = { holder: Holder; percent: number; since: number };
export type OwnershipSplit = {
  holdings: Holding[];
  maker: number;
  reserved: number;
  sellable: number;
  total: number;
  overAllocated: boolean;
  split: boolean;
  majority: Holding | null;
};
/** Buyers are covered by the delete gate's "sold" rule. */
export type OtherOwner = { kind: "coOwner"; name: string; percent: number };

export type EditorStep = Exclude<ProjectStep, "brief">;
/** productId = a row id, including the virtual "p1". */
export type EditorScope = { projectId: string; productId: string };
export type EditorDoc =
  | "pcb"
  | "wiring"
  | "assembly"
  | "three.ai"
  | "three.shapes"
  | "three.right"
  | "three.sketches"
  | "code.files"
  | "code.blockly"
  | "preview.canvas"
  | "preview.mates";

export type ReadinessPurpose = "showcase" | "sell" | "give" | "relist" | "edition" | "videos";
export type ReadinessRuleId = "minted" | "videos" | "projectVideo" | "ownership" | "license";
export type ProductReadiness = { productId: string; name: string; thumb: string | null; video: ProductVideoStatus };
export type ReadinessRule = {
  id: ReadinessRuleId;
  ok: boolean;
  fixedIn: "gate" | "form" | "brief";
  reason: string | null;
};
export type Readiness = {
  purpose: ReadinessPurpose;
  ok: boolean;
  rules: ReadinessRule[];
  products: ProductReadiness[];
  /** `review`: finished, not yet chosen (owner, 2026-10-21) — counted apart from ready. */
  counts: { total: number; ready: number; rendering: number; review: number; missing: number };
  /** The project video, where the purpose asks for it (every whole-project purpose; not an edition). */
  project: ProjectVideoStatus | null;
  blocker: string | null;
  gateBlocker: string | null;
};

export type ProjectLock = { kind: "soldInFull"; at: number; buyers: string[]; line: string };

export type EditGate =
  | { kind: "free" }
  | { kind: "confirm"; listingId: string }
  | { kind: "blocked"; reason: string }
  | { kind: "locked"; reason: string };

/** What decides whether a project can be deleted (§3.8.4). Built by `deleteFactsOf(view)` (T10). */
export type DeleteFacts = {
  marketUnreadable: boolean;
  /**
   * `sharePct`: the Main share buyers hold; `editions`: the edition NFTs they hold.
   * `buyers` (T01's addition, optional): how many distinct buyers hold a Main share,
   * which picks "A buyer owns …" over "Buyers own …". Absent reads as one.
   */
  sold: { sharePct: number; editions: number; buyers?: number };
  /** `ended`: past its end and not yet closed. */
  auction: { endsAt: number; ended?: boolean } | null;
  /** The Main listing: a live or paused Buy now. */
  listed: boolean;
  /** Edition tracks still listed (absent = none): they block delete too, whatever Main's state. */
  editionsListed?: number;
  otherOwners: OtherOwner[];
  /** A guard's lock that isn't the 100 % sale (a presell campaign, gap item 17): its line. Absent = none. */
  locked?: { reason: string };
};

export type LegalRightKind = "patent" | "copyright" | "trademark";

/** One right as the maker states it (legal.ts): a patent number, a copyright notice or a
 *  trademark, an optional https link and, for a trademark, an optional attorney. */
export type LegalRight = {
  id: string;
  kind: LegalRightKind;
  text: string;
  url?: string;
  attorney?: string;
};

/** The project's rights, as many as the maker has (owner, 2026-10-13), oldest first. */
export type ProjectLegal = {
  rights: LegalRight[];
  updatedAt: number;
};

export type DescriptionHint = { dismissedAt: number; productCount: number };
