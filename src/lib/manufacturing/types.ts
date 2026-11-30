// Send to Manufacture (plan PtdgLH9oLasNaaMdcNmaQP, owner 2026-11-29 "Sob recommended" = every
// default D1–D14): the shapes of the record. One record per account (`ideeza:manufacturing`).
//
// The flow: a Draft is a snapshot of a project's boards and 3D parts with their specifications,
// taken when "Send to manufacturing" is pressed (later changes to the project don't move it). A
// Request (RFQ) sends the draft, with the services and quantities wanted, to one or more sample
// manufacturers; each answers with a Quote. Accepting a quote and paying makes an Order, which
// moves through seven production steps to delivery.
//
// Money is whole US cents, prices are shown in $ (D4: card and PayPal in test mode, USDT one for
// one, IDZ at the one IDZ price). Times are epoch ms. Every option value is the catalog's label
// (catalog.ts lists them, typos fixed per F41), so a stored spec reads as the form shows it.
// Pure types, relative imports only.

// ─────────────────────────────── parts and their specifications ───────────────────────────────

export type PartKind = "pcb" | "3d";

/** Assembly (B24–B26): present when the board's PCB Assembly switch is on. */
export type AssemblySpec = {
  /** The picture cards and the chips are one setting (F8). */
  side: "Top Side" | "Bottom Side" | "Both Sides";
  pcbaType: "Economic" | "Standard";
  toolingHoles: "Added by Manufacturer" | "Added by Customer";
  confirmPlacement: boolean;
  stencilStorage: boolean;
  fixtureStorage: boolean;
  partsSelection: "By Customer" | "By Manufacturer";
  /** The 12 Advanced Options selects, by label → chosen value (catalog.ADVANCED_OPTIONS). */
  advanced: Record<string, string>;
  /** "PCBA remark" as a text box (F11). */
  remark: string;
};

/** Stencil (B31): present when the Stencil switch is on. */
export type StencilSpec = {
  framework: boolean;
  stepStencil: boolean;
  side: string;
  /** Standard Size picks one of catalog.STENCIL_SIZES by id; Custom Size asks width × height. */
  size: { kind: "standard"; id: string } | { kind: "custom"; widthMm: number; heightMm: number };
  qty: number;
  /** Select by Manufacturer, or by Customer with a thickness (catalog.STENCIL_THICKNESS). */
  thickness: { by: "manufacturer" } | { by: "customer"; value: string };
  processType: string;
  fiducials: string;
  confirmFile: boolean;
  /** Engrave Text: null = No; a string = Yes with that text. */
  engrave: string | null;
  packageBox: string;
  remark: string;
};

/** A board's specification (B10–B33). Values are catalog labels. */
export type PcbSpec = {
  baseMaterial: string;
  layers: number;
  widthMm: number;
  heightMm: number;
  productType: string;
  differentDesign: number;
  deliveryFormat: string;
  thickness: string;
  color: string;
  silkscreen: string;
  materialType: string;
  surfaceFinish: string;
  outerCopper: string;
  viaCovering: string;
  viaPlating: string;
  minVia: string;
  outlineTolerance: string;
  confirmFile: boolean;
  markOnPcb: string;
  electricalTest: string;
  goldFingers: boolean;
  castellated: boolean;
  edgePlating: boolean;
  blindSlots: boolean;
  ulMarking: string;
  humidityCard: boolean;
  /** Null = PCB Assembly off. The row's Assembly switch and this are one setting (B07). */
  assembly: AssemblySpec | null;
  /** Null = Stencil off. */
  stencil: StencilSpec | null;
};

/** Product Desc (C08, C09): an item of a category with its HS code, or Other with words. */
export type ProductDesc = { category: string; item: string; hs: string } | { other: string };

/** A 3D part's specification (C03–C10). */
export type PrintSpec = {
  technology: string;
  material: string;
  color: string;
  surfaceFinish: boolean;
  productDesc: ProductDesc | null;
  remark: string;
};

/** One row of a board's parts list (B29). Columns the build doesn't know stay empty, never made up. */
export type BomLine = { ref: string; name: string; mpn?: string; pkg?: string; qty: number; maker?: string };

/** One row of Component Placement (B30): the designators of one part, its name, value, footprint. */
export type PlacementLine = { designators: string; partName: string; comment?: string; footprint?: string };

/** A board or a 3D part in a draft (B03–B05): one per product's board and per product's enclosure. */
export type DraftPart = {
  id: string;
  kind: PartKind;
  /** The project's product row it came from, and its name (shown on the row when a project has
   *  several products, X22). Null for sample work that names no product. */
  productId: string | null;
  productName: string;
  /** "Sensor board PCB", "Enclosure shell". */
  name: string;
  image: string | null;
  /** What the build says (B10): "Detected 2 layer board of 50.2x56.17mm". Boards only. */
  detected?: { layers: number; widthMm: number; heightMm: number };
  /** A 3D part's outer size from the build (the enclosure's spec size), for its summary line. */
  sizeMm?: { l: number; w: number; h: number };
  /** The 3D model to view (C02); null when the build made none (the viewer then says so). */
  modelUrl?: string | null;
  bom?: BomLine[];
  placement?: PlacementLine[];
  pcb?: PcbSpec;
  print?: PrintSpec;
};

/** A file the manufacturer receives (A06, X1). */
export type FileRef = { name: string; size: number; kind: "board" | "bom" | "placement" | "model" | "firmware" };

/** A bought Physical copy a draft was made from (D2, A13–A14): the units rule caps its quantity. */
export type CopySource = {
  copyKey: string;
  /** "Copy #7 of 50 · Business use". */
  label: string;
  /** Units the copy may still make when the draft was made (re-read live from the units log). */
  allowance: number;
  /** Where the copy lives (its purchased page). */
  href: string;
};

// ─────────────────────────────── draft ───────────────────────────────

export type Draft = {
  id: string;
  projectId: string | null;
  /** Set when the draft was made from one product's ⋯ of a project with several products: it is
   *  that product's draft, kept apart from the whole project's (UX study U42). */
  productId?: string | null;
  projectName: string;
  image: string | null;
  createdAt: number;
  updatedAt: number;
  /** One quantity for the whole draft (D8): PCB Qty, Qty and Volume are this number. */
  quantity: number;
  /** The group checkboxes (B02): a group left out leaves the request and the cost. */
  include: Record<PartKind, boolean>;
  parts: DraftPart[];
  files: FileRef[];
  copy: CopySource | null;
  /** What the draft was made from (UX study U34): each product's build and when that build was
   *  made. Missing on sample work and on drafts made before it was kept. */
  madeFrom?: { productId: string; productName: string; buildId: string; at: number }[];
  /** Planted sample work (Prototype only). */
  sample?: boolean;
  /** UX study U29: a Re-order's draft remembers the order it repeats (its request, manufacturer
   *  and per-unit price), so Request Quote opens filled in and checkout can compare prices. */
  reorderOf?: { orderId: string; requestId: string; manufacturerId: string; unitCents: number };
  /** The parts whose spec page was saved or passed with Next (UX study U10): PCB Details' Next
   *  names the first part not in this list. */
  reviewed?: string[];
};

// ─────────────────────────────── request and quotes ───────────────────────────────

export type ServiceId = "fabrication" | "sourcing" | "assembly" | "printing" | "stencil" | "testing";

/** What a request sends (D11–D19). The parts are frozen at sending. */
export type QuoteRequest = {
  /** "RFQ-1042". */
  id: string;
  draftId: string;
  sentAt: number;
  services: Record<ServiceId, boolean>;
  assemblyProcess: "SMT" | "Through-hole (THT)" | "Mixed" | null;
  sides: "Single-side" | "Double-side" | null;
  /** The draft's quantity first, then any Add Volume quantities (D8). */
  volumes: number[];
  targetCents: number | null;
  timeline: { from: number; to: number };
  requirement: string;
  manufacturerIds: string[];
  parts: DraftPart[];
  include: Record<PartKind, boolean>;
  files: FileRef[];
};

export type QuoteStatus =
  | "pending"
  | "received"
  | "declined"
  | "expired"
  | "accepted"
  | "rejected"
  | "withdrawn"
  | "not_chosen";

/** A quote's price for one volume (E12): Grand Total = base − missing credit + substitutes + counter. */
export type QuotePrice = {
  volume: number;
  baseCents: number;
  missingCreditCents: number;
  substituteCents: number;
  counterCents: number;
};

/** A part the manufacturer offers in place of yours (E13, E14). */
export type Substitute = {
  id: string;
  /** Your part: its reference and name. */
  ref: string;
  original: { name: string; mpn?: string };
  suggested: {
    photo: string | null;
    manufacturer: string;
    mfrPart: string;
    partNo: string;
    pkg: string;
    description: string;
    footprintUrl?: string;
    datasheetUrl?: string;
    source: string;
    eccn: string;
    priceCents: number;
    assemblyType: string;
    pcbaType: string;
  };
  justification: string;
};

export type QuoteEventKind = "sent" | "received" | "revise_asked" | "revised" | "declined" | "expired" | "withdrawn" | "rejected" | "accepted" | "not_chosen" | "parts_declined";

/** One line of Quotes Activity (E16). */
export type QuoteEvent = { at: number; kind: QuoteEventKind; note?: string };

export type Quote = {
  /** "QT-1042-2": the request number and the manufacturer's place in it (F38: one id form). */
  id: string;
  requestId: string;
  manufacturerId: string;
  status: QuoteStatus;
  /** The sample manufacturer's planned answer (sim.ts): lands once `at` has passed. */
  plan?: { at: number; answer: "quote" | "decline" };
  receivedAt?: number;
  validUntil?: number;
  prices: QuotePrice[];
  leadDays: number;
  /** Services the quote includes; the request's other ticked services read Not Included. */
  included: ServiceId[];
  substitutes: Substitute[];
  partsReviewed: boolean;
  declineReason?: { title: string; text: string };
  revision: number;
  /** A Request Revise waiting for the manufacturer's revised quote (I04). */
  revise?: { askedAt: number; message: string; answerAt: number };
  events: QuoteEvent[];
  orderId?: string;
  /** Accept & Continue was pressed for this volume and checkout isn't paid yet (UX study U43):
   *  the card reads Accepted with Continue to checkout. Paying gives the quote its order. */
  acceptedVolume?: number;
  /** Review Parts' Decline (owner 2026-11-30): the suggested parts aren't wanted. The quote can't be
   *  accepted as it is; the maker and the manufacturer talk in Messages, and a revised quote (the
   *  manufacturer's update) comes with the maker's own parts. Accepting the parts after all clears it. */
  partsDeclined?: boolean;
  /** Older records only: the parts kept by the first "Keep my part" (UX study U17), replaced by
   *  Decline. A revised quote still leaves them out. */
  keptParts?: string[];
};

// ─────────────────────────────── addresses ───────────────────────────────

/** A saved address (F08–F13, X19): Country, City, Address as the Figma draws them. */
export type Address = { id: string; country: string; city: string; line: string; isDefault: boolean };

// ─────────────────────────────── orders ───────────────────────────────

/** One line of an Order Summary (F06), frozen when paid. */
export type SummaryLine = { label: string; cents: number };

export type PayMethod = "card" | "paypal" | "crypto";

/** The seven production steps (G09), in order; index 0 is reached at payment. */
export type StepId = "confirmed" | "sourcing" | "fabrication" | "assembly" | "qa" | "shipped" | "delivered";

export type OrderStatus =
  | "accepted"
  | "in_progress"
  /** UX study U28: the manufacturer asked a question and production waits for your answer. */
  | "needs_answer"
  | "shipped"
  | "delivered"
  | "completed"
  | "cancel_requested"
  | "cancelled"
  | "refund_requested"
  | "refunded"
  | "disputed";

export type DisputeMessage = {
  id: string;
  at: number;
  author: "you" | "manufacturer" | "ideeza";
  text: string;
  files: { name: string; size: number; type: string; url?: string }[];
  /** The case manager's list (the rules, dispute.ts) and the line after it. */
  points?: string[];
  outro?: string;
  /** Agree / Disagree, when the message is one side's answer (dispute.ts). */
  decision?: "agree" | "disagree";
};

/** Whose turn a dispute is on, or how it ended (dispute.ts). */
export type DisputeStage = "respondent" | "you" | "lawyer" | "resolved" | "court" | "dismissed";

export type Order = {
  /** "ORD-102394". */
  id: string;
  quoteId: string;
  requestId: string;
  draftId: string;
  projectName: string;
  image: string | null;
  manufacturerId: string;
  volume: number;
  /** The accepted specification, frozen (G07). */
  parts: DraftPart[];
  include: Record<PartKind, boolean>;
  services: Record<ServiceId, boolean>;
  assemblyProcess: QuoteRequest["assemblyProcess"];
  sides: QuoteRequest["sides"];
  leadDays: number;
  buildTime: "standard" | "rush";
  shipping: { methodId: string; name: string; days: string; cents: number };
  shipTo: Address;
  billTo: Address | null;
  coupon: { code: string; cents: number } | null;
  summary: SummaryLine[];
  totalCents: number;
  targetCents: number | null;
  paid: { method: PayMethod; at: number; coin?: "USDT" | "IDZ"; txHash?: string; card?: string };
  /** When each step is reached (index = StepId order); steps after the current one are planned. */
  stepAt: number[];
  copy: CopySource | null;
  tracking?: { carrier: string; number: string };
  cancel?: { reason: string; text: string; at: number; answerAt: number; agreed?: boolean };
  /** U26: `files` = the photos or files sent with the request (the manufacturer agrees when there are some). */
  refund?: { reason: string; cents: number; text: string; at: number; answerAt: number; outcome?: "refunded" | "refused"; files?: DisputeMessage["files"] };
  /** U24: a Change address request before Shipped; the manufacturer agrees at `answerAt`. */
  addressChange?: { to: Address; at: number; answerAt: number };
  /** U28: the manufacturer's one question; production waits from `at` until it's answered. */
  question?: { at: number; text: string; answer?: { text: string; at: number } };
  /** The Dispute Center case (dispute.ts): `round` of DISPUTE_ROUNDS, whose turn (`stage`), when the
   *  manufacturer's turn lands (`dueAt`), how it ended (`outcome`), the lawyer's fee and answers. */
  dispute?: {
    caseId: string;
    openedAt: number;
    reason: string;
    cents: number;
    messages: DisputeMessage[];
    round?: number;
    stage?: DisputeStage;
    dueAt?: number;
    outcome?: { kind: "refunded" | "released" | "court" | "dismissed"; at: number };
    lawyer?: { feeCents: number; you?: "agree" | "disagree"; them?: "agree" | "disagree" };
  };
  /** Confirm Delivery (G12); else the money goes to the manufacturer 14 days after delivery (D5). */
  confirmedAt?: number;
  review?: { stars: number; text: string; anonymous: boolean; at: number };
  sample?: boolean;
};

// ─────────────────────────────── the record ───────────────────────────────

export type ManufacturingData = {
  version: 1;
  /** When the sample work was planted (0 = not yet). */
  seeded: number;
  drafts: Draft[];
  requests: QuoteRequest[];
  quotes: Quote[];
  orders: Order[];
  addresses: Address[];
};
