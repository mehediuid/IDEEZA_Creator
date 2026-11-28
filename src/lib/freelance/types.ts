// Freelance hiring (plan https://claude.ai/artifact/6kb82MWB4NLBRsTMShKyaJ, owner 2026-11-26
// "sob recommended"): a creator posts a job, compares proposals or sends a direct offer, hires,
// funds escrow and pays as the work comes in. Only the hiring side exists (D1): the freelancers
// are sample people who act on their own (sim.ts). Every amount is whole US cents.
//
// Types only, relative imports.

export type PayType = "fixed" | "hourly" | "milestone";
export type Experience = "entry" | "intermediate" | "expert";
export type Visibility = "public" | "private";
export type DurationId = "lt1w" | "1to4w" | "1to3m" | "3to6m" | "gt6m";
export type CategoryId = "pcb" | "3d" | "uiux" | "firmware" | "other";

/** A file on a job, proposal, delivery or dispute. `url` is a picture that opens large (an uploaded
 *  image is shrunk to a data URL); any other file is kept by name only. */
export type Attachment = { id: string; name: string; type: string; size: number; url?: string };

/** One paid step of a Milestone job or proposal. `due` is the target day (ms, start of day). */
export type MilestonePlan = { id: string; title: string; amount: number; due: number };

/** A sample freelancer (D1). `tone` is the avatar's DS colour token. */
export type Freelancer = {
  id: string;
  name: string;
  initials: string;
  tone: string;
  role: string;
  location: string;
  /** Their own hourly rate (cents). */
  rate: number;
  /** Earned on IDEEZA so far (cents). */
  earned: number;
  rating: number;
  reviews: number;
  totalHours: number;
  jobSuccess: number;
  memberSince: number;
  skills: string[];
  online: boolean;
  email: string;
};

export type OfferStatus = "pending" | "accepted" | "declined" | "expired" | "withdrawn" | "cancelled" | "funded";

/** What a direct offer asks (E04): Fixed = the job's Max Budget, Hourly = the freelancer's own rate,
 *  Milestone = the job's milestones. */
export type OfferTerms =
  | { payType: "fixed"; amount: number }
  | { payType: "hourly"; rate: number }
  | { payType: "milestone"; milestones: MilestonePlan[] };

export type Offer = {
  id: string;
  freelancerId: string;
  terms: OfferTerms;
  sentAt: number;
  expiresAt: number;
  status: OfferStatus;
  answeredAt?: number;
  /** The sample person's answer and when it lands (sim.ts); absent = they never answer. */
  plan?: { answer: "accepted" | "declined"; at: number };
  /** Accepted: fund by this day. */
  fundBy?: number;
};

export type JobStatus = "draft" | "open" | "closed";

export type Job = {
  id: string;
  title: string;
  category: CategoryId | null;
  description: string;
  attachments: Attachment[];
  payType: PayType;
  /** Fixed: the budget range; Hourly: the rate range (cents per hour). Milestone: unused (0, 0). */
  min: number;
  max: number;
  milestones: MilestonePlan[];
  duration: DurationId | null;
  skills: string[];
  experience: Experience;
  visibility: Visibility;
  status: JobStatus;
  createdAt: number;
  postedAt?: number;
  updatedAt: number;
  closedAt?: number;
  /** Every direct offer, oldest first; the last is the one the job shows. */
  offers: Offer[];
  /** D6: after a hire the job shows Order created and takes no more offers or hires. */
  orderId?: string;
  sample?: true;
};

export type ProposalStatus = "new" | "shortlisted" | "declined" | "hired";

export type Proposal = {
  id: string;
  jobId: string;
  freelancerId: string;
  /** When it arrives; a proposal from the future isn't shown yet (sim.ts). */
  at: number;
  coverLetter: string;
  attachments: Attachment[];
  /** Fixed: the total; Hourly: the rate; Milestone: the milestones' sum. */
  price: number;
  milestones: MilestonePlan[];
  /** "3 weeks" (Fixed, Milestone) or the estimated duration (Hourly). */
  delivery: string;
  revisions: number;
  status: ProposalStatus;
  /** The status a Decline replaced, for Undo. */
  before?: Exclude<ProposalStatus, "declined">;
};

/** A step of a Fixed (one step) or Milestone order.
 *  awaiting = not funded · escrow = funded, waiting for delivery · review = delivered, 14 days to
 *  answer · revision = changes asked · released = paid out. */
export type StepStatus = "awaiting" | "escrow" | "review" | "revision" | "released";

export type OrderStep = {
  id: string;
  title: string;
  amount: number;
  due: number;
  status: StepStatus;
  fundedAt?: number;
  /** sim.ts: when the sample freelancer's delivery lands. */
  deliverAt?: number;
  deliveredAt?: number;
  /** 14 days after delivery: released on its own if nobody answers. */
  reviewUntil?: number;
  files: Attachment[];
  revisionNote?: string;
  releasedAt?: number;
  /** Released with no answer from you (14 days passed). */
  autoReleased?: true;
};

export type HourlyTerms = {
  rate: number;
  /** Hours a week the freelancer may bill. */
  weeklyLimit: number;
  /** Optional monthly cap (cents); null = rate × weekly × 4. */
  monthlyLimit: number | null;
  manualAllowed: boolean;
  /** Hours worked before the diary's sample days (Since start). */
  baseMinutes: number;
  /** Your review of each hour session, keyed by the session's start (ms, as a string): approved,
   *  or disputed with the request that holds it. A session with none waits (or was approved on
   *  its own once its week's review ended). */
  reviews?: Record<string, SessionReview>;
};

export type SessionReview = { state: "approved" | "disputed"; at: number; requestId?: string };

export type RefundReason = "notCompleted" | "poorQuality" | "wrongHours" | "other";
export type CancelReason = "noLongerNeeded" | "unresponsive" | "outOfScope" | "duplicate" | "mutual";
export type DisputeReason = "notAsDescribed" | "incomplete" | "quality" | "missedDeadline" | "other";
export type HoursReason = "manualNotAuthorized" | "idle" | "unrelated" | "noMemos";

export type OrderRequest =
  | { id: string; kind: "refund"; at: number; amount: number; reason: RefundReason; message: string }
  | { id: string; kind: "cancel"; at: number; reason: CancelReason; details: string }
  | { id: string; kind: "dispute"; at: number; reason: DisputeReason; statement: string; evidence: Attachment[] }
  | { id: string; kind: "disputeHours"; at: number; sessions: number[]; minutes: number; reasons: HoursReason[]; explanation: string };

export type OrderRequestKind = OrderRequest["kind"];

export type Order = {
  id: string;
  jobId: string;
  proposalId?: string;
  offerId?: string;
  freelancerId: string;
  title: string;
  payType: PayType;
  createdAt: number;
  due: number;
  coverLetter: string;
  attachments: Attachment[];
  delivery: string;
  revisions: number;
  /** Fixed: one step; Milestone: one per milestone; Hourly: none. */
  steps: OrderStep[];
  hourly?: HourlyTerms;
  paused?: boolean;
  requests: OrderRequest[];
  /** Ended (an hourly contract cancelled by agreement); a fixed or milestone order completes when
   *  every step is released. */
  endedAt?: number;
  sample?: true;
};

export type PaymentType = "escrow" | "release" | "hourly";
export type PaymentStatus = "scheduled" | "inProgress" | "escrow" | "done";

/** One movement of money on the Payments tab (D06). Escrow and Hourly rows are what left your
 *  wallet; a Release row says escrow you already paid went to the freelancer. */
export type Payment = {
  id: string;
  at: number;
  orderId: string;
  freelancerId: string;
  type: PaymentType;
  status: PaymentStatus;
  description: string;
  /** The line under it, e.g. "Freelancer receives $810.00 after 10% fee". */
  note?: string;
  amount: number;
  /** The escrow row a release paid out (its status turns Done). */
  stepId?: string;
  txHash?: string;
  sample?: true;
};

export type FreelanceData = {
  version: 1;
  /** The sample data was planted (once per account). */
  seeded: number;
  jobs: Job[];
  proposals: Proposal[];
  orders: Order[];
  payments: Payment[];
};

// ─────────────── a freelancer's public profile (owner 2026-11-26, plan SvLA8d9dXxoBGBi3gGNPuS) ───────────────
// Exactly what the Freelancer Panel's own Profile shows a client in its "View as public" mode
// (IDEEZA Freelancer Panel v-3.html): header, stats strip, About, Portfolio, Work history & reviews,
// Experience, Education & certifications, Availability, Verifications, Skills, Languages. The
// panel's private parts (profile completion, performance health, edit forms, contact and payout
// details) are never here. Sample people, so sample data.

/** The kind of work — picks the lines their older reviews are written from. */
export type Discipline = "pcb" | "power" | "embedded" | "mechanical" | "industrial3d" | "product" | "electronics";

/** The panel's Add Language choices. */
export type LanguageLevel = "Basic" | "Conversational" | "Fluent" | "Native or bilingual";

/** A portfolio project (the panel's Add Portfolio Item: title, description, cover image). */
export type PortfolioItem = {
  id: string;
  title: string;
  /** The tile's second line: "PCB Design · 4-layer". */
  line: string;
  description: string;
  /** A picture under /public; null draws a colour tile, as the panel does without a cover. */
  cover: string | null;
  /** The colour tile's colour, a DS colour variable. */
  tone: string;
};

/** The panel's Add Work Experience: job title, company, start and end year, location, description. */
export type ExperienceItem = { title: string; company: string; from: string; to: string; location?: string; description?: string };

/** The panel's Add Education / Certification: type, title, institution or issuer, years ("2012 – 2016" or "Issued 2021"). */
export type EducationItem = { kind: "education" | "certification"; title: string; org: string; years: string; verified?: true };

/** A client's review of a finished project. */
export type ProfileReview = { client: string; country: string; stars: 1 | 2 | 3 | 4 | 5; at: number; text: string; project: string; amount: number };

export type FreelancerProfile = {
  id: string;
  discipline: Discipline;
  /** The line under the name: "Hardware & Firmware Engineer · PCB / ESP32 / Embedded". */
  headline: string;
  topRated: boolean;
  /** Availability on: "Available now" by the name and "Open to new projects"; off: "Not taking new work". */
  available: boolean;
  jobsCompleted: number;
  /** Percent. */
  onTime: number;
  /** Percent. */
  repeatClients: number;
  about: string;
  highlights: [string, string, string];
  portfolio: PortfolioItem[];
  /** The newest reviews, as written; older ones up to the review count come from the discipline's lines. */
  pinnedReviews: ProfileReview[];
  /** How many reviews have 5, 4, 3, 2 and 1 stars: adds up to the review count and averages to the rating. */
  stars: [number, number, number, number, number];
  experience: ExperienceItem[];
  education: EducationItem[];
  /** "30+ hrs / week". */
  capacity: string;
  /** "~1 hour". */
  responseTime: string;
  /** IANA zone for their local time. */
  timeZone: string;
  /** Identity is always verified: the panel keeps a profile private until KYC (D5). */
  verified: { identity: true; email: boolean; phone: boolean; payout: boolean };
  languages: { name: string; level: LanguageLevel }[];
};

/** What a discipline's older reviews are written from. A project is `${subject} ${task}`. */
export type ReviewPool = {
  subjects: string[];
  tasks: { task: string; size: "s" | "m" | "l" }[];
  /** A five-star review: opener, detail and (often) closer. */
  openers: string[];
  details: string[];
  closers: string[];
  /** Added to a four-star review. */
  catches: string[];
  /** A three-star review, whole. */
  mixed: string[];
  /** A two-star review, whole. */
  poor: string[];
};
