// Users › Projects & Products (Figma Super Admin V2 › Project & product, 5152:947826).
//
// Every project on IDEEZA, one row each: its picture, name and whether its Main NFT is minted, who made
// it, who can see it (Public · Private · Contributed), what the maker is doing now (its Activity), how
// many products it holds, whether it is on the Marketplace, the day it was made and how it stands. The
// admin can open a project or one of its products, and restrict either: it is locked with its progress,
// contributors and settings for a week, then removed from IDEEZA for good unless the admin lifts the
// restriction first (the Figma's warning).
//
// Prototype only: the projects are the creator side's own samples, so the admin reads what the rest of
// IDEEZA shows —
// - the 36 sample projects shared on Innovations (Public), with their products, specs, parts, videos,
//   comments, views and appreciations, and the Marketplace rows and sales of those on sale (the demo
//   buyers Mira, Leo and Sam bought some, demo-purchases.ts; the rest of a row's "38 of 100 sold" were
//   bought by sample people, at times fixed between the listing and ANCHOR). These sales are part of the
//   marketplace's one ledger (market-ledger.ts), so Purchase History and Income Sources show the same;
// - the four projects every account starts with, made by the demo account (demo-projects.ts): Smart
//   Plant Pot and Gesture LED Lamp (Public: shared and on the Marketplace), Heart Rate Band (Contributed:
//   private, with the sample contributors of its Contributors tab) and BLE Data Logger (Private: a
//   draft).
// What the admin does is kept in this browser (ideeza:admin:projects). Times are worked out against one
// fixed day, never the clock, so the page reads the same on every visit.
//
// Fixed from the Figma (owner 2026-12-17 "next"; the decisions are in HANDOFF):
// - Activity uses the creator side's Activity types (Planning … Improvement), not "Idea · Prototyping ·
//   Mass production": one name for what a maker is doing, everywhere.
// - Project Type says who can see the project: Public (on Innovations or the Marketplace), Private
//   (only its creator), Contributed (its creator and the people they added).
// - The restriction asks why the PROJECT is restricted (the Figma said "this account"), and names the
//   reasons picked (the Figma always said "Violation of platform policies").
// - A restricted project can be let go again (Lift restriction), and one left for the week reads
//   Removed with its day, as Orders' closed orders do.
// - The NFT activity lists what happened to the project's NFTs (listed, minted, bought); the Figma's
//   "Log In · Nick Rough login into the system" was a placeholder.
// - The File size row is left out: no file size is kept for a project.
//
// Relative imports only (node:test loads this).

import { addDays, dayKey, type DayKey } from "../blog/date-range";
import { demoSeedOf } from "../demo/demo-projects";
import { withDemoSampleSales } from "../demo/demo-purchases";
import { PROJECTS } from "../feed";
import { SAMPLE_CONTRIBUTORS_PROJECT, sampleContributorsOf } from "../freelance/contributor-samples";
import { sampleCommentsOf, SAMPLE_POSTS } from "../innovations/sample-posts";
import { personOf } from "../innovations/people";
import type { InnovationPost, PostPiece } from "../innovations/types";
import { CATALOGUES } from "../manual/journey";
import { ROLE_WORD } from "../manual/contributors";
import { STATUS_LABEL, statusOf } from "../manual/contributor-access";
import type { SampleSale } from "../market/phone-sample-sales";
import { SAMPLE_COLLECTION, copyUseStateOf, copyUsesOf, sampleMarketOf } from "../market/sample-market";
import { PROJECT_SCOPE, type Sale } from "../market/types";
import { BUYER_NAME } from "../wallet/demo-wallet";
import { formatAmount } from "../wallet/money";
import type { DemoBuyerId } from "../wallet/types";
import { mix, personOf as samplePersonOf } from "./income";
import { SAMPLE_ANCHOR, SAMPLE_RESTRICTED } from "./sample-day";
import { dayWords, emailOf } from "./words";

export { dayWords };

/** A restricted project or product is removed for good this many days after it was restricted (the
 *  Figma's "temporarily locked for a week"). */
export const RESTRICT_DAYS = 7;

/** The day the samples are timed against (the demo account's projects, the demo buyers' purchases). */
export const ANCHOR: DayKey = SAMPLE_ANCHOR;
const ANCHOR_MS = Date.parse(`${ANCHOR}T09:00:00Z`);
const DAY_MS = 86_400_000;

export const NETWORK_WORD = "Base Sepolia (Testnet)";

// ── Words ────────────────────────────────────────────────────────────────────

export type ProjectType = "public" | "private" | "contributed";
export const PROJECT_TYPES: readonly ProjectType[] = ["public", "private", "contributed"];
export const TYPE_WORD: Record<ProjectType, string> = { public: "Public", private: "Private", contributed: "Contributed" };
export const TYPE_LINE: Record<ProjectType, string> = {
  public: "On Innovations or the Marketplace, so anyone can see it.",
  private: "Only its creator sees it.",
  contributed: "Its creator and the people they added see it.",
};

/** Whether the Main NFT is on the blockchain: minted, minted when first bought (lazy), or not minted. */
export type MintState = "minted" | "lazy" | "none";
export const MINT_STATES: readonly MintState[] = ["minted", "lazy", "none"];
export const MINT_WORD: Record<MintState, string> = { minted: "Minted", lazy: "Lazy minted", none: "Not minted" };
export const MINT_LINE: Record<MintState, string> = {
  minted: "Its Main NFT is on the blockchain.",
  lazy: "Its Main NFT goes on the blockchain when someone first buys it.",
  none: "Its creator hasn't minted it yet.",
};

export type ProjectStatus = "active" | "restricted" | "removed";
export const PROJECT_STATUSES: readonly ProjectStatus[] = ["active", "restricted", "removed"];
export const STATUS_WORD: Record<ProjectStatus, string> = { active: "Active", restricted: "Restricted", removed: "Removed" };

/** The project Activity types, in the creator side's order (journey.ts CATALOGUES.project). */
export const ACTIVITIES: readonly { id: string; label: string }[] = CATALOGUES.project.map((t) => ({ id: t.id, label: t.label }));
const activityWord = (id: string) => ACTIVITIES.find((a) => a.id === id)?.label ?? "Others";

/** The Figma's eight reasons, in its order. */
export const RESTRICT_REASONS = [
  ["policies", "Violation of platform policies"],
  ["fake", "Incomplete or fake information"],
  ["reported", "Reported by other users"],
  ["scam", "Fraudulent or scam project"],
  ["inactive", "Inactive for a long time"],
  ["nft", "Violates NFT guidelines"],
  ["legal", "Legal or ownership disputes"],
  ["other", "Other"],
] as const;
export type RestrictReason = (typeof RESTRICT_REASONS)[number][0];
export const RESTRICT_REASON_WORD = Object.fromEntries(RESTRICT_REASONS) as Record<RestrictReason, string>;
export const OTHER_REASON_MAX = 300;

// ── What the admin did, kept in this browser ─────────────────────────────────

/** A restriction on a project (keyed by its id) or a product (keyed "<project id>/<product id>"). */
export type Restriction = { on: DayKey; reasons: RestrictReason[]; other: string };
/** A lifted sample restriction is stored as null, so it stays lifted. */
export type AdminProjectsStore = { v: 1; restrictions: Record<string, Restriction | null> };
export const EMPTY_PROJECTS: AdminProjectsStore = { v: 1, restrictions: {} };
export const PROJECTS_KEY = "ideeza:admin:projects";

export const productKey = (projectId: string, productId: string) => `${projectId}/${productId}`;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isReason = (r: unknown): r is RestrictReason => typeof r === "string" && RESTRICT_REASONS.some(([k]) => k === r);

/** A stored record read back; anything that isn't one reads as nothing done. A row the admin lifted is
 *  stored as `null`, so a sample restriction stays lifted. */
export function projectsStoreOf(raw: unknown): AdminProjectsStore {
  if (!raw || typeof raw !== "object") return EMPTY_PROJECTS;
  const src = (raw as { restrictions?: unknown }).restrictions;
  if (!src || typeof src !== "object") return EMPTY_PROJECTS;
  const restrictions: Record<string, Restriction | null> = {};
  for (const [id, r] of Object.entries(src as Record<string, unknown>)) {
    if (r === null) {
      restrictions[id] = null;
      continue;
    }
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    if (typeof o.on !== "string" || !DAY.test(o.on) || !Array.isArray(o.reasons)) continue;
    const reasons = o.reasons.filter(isReason);
    if (!reasons.length) continue;
    const other = typeof o.other === "string" ? o.other.slice(0, OTHER_REASON_MAX) : "";
    restrictions[id] = { on: o.on, reasons, other: reasons.includes("other") ? other : "" };
  }
  return Object.keys(restrictions).length ? { v: 1, restrictions } : EMPTY_PROJECTS;
}

// ── The shapes ───────────────────────────────────────────────────────────────

/** Someone the admin reads about: a creator, a buyer or a contributor. `userId` opens their User
 *  details when they have an IDEEZA account on User Management. */
export type AdminPerson = { id: string; name: string; initials: string; color: string; email: string | null; userId: string | null; note: string | null };

export type AdminPart = { name: string; qty: number; use: string };
export type AdminSpec = { label: string; value: string };

export type AdminProduct = {
  id: string;
  name: string;
  summary: string;
  image: string | null;
  /** Its video (the sample products' rendered clips); null when there is none. */
  video: string | null;
  pieces: PostPiece[];
  specs: AdminSpec[];
  parts: AdminPart[];
};

export type NftKind = "main" | "physical" | "virtual";
export const KIND_WORD: Record<NftKind, string> = { main: "Main NFT", physical: "Physical NFT", virtual: "Virtual NFT" };

/** A row on the Marketplace: what it sells, its price and how many are sold. `productId` null = the
 *  whole project. */
export type AdminOffer = {
  kind: NftKind;
  name: string;
  price: string;
  sold: string | null;
  productId: string | null;
  /** How many are sold, of how many (null: the creator set no total), and when it went on sale. */
  count: number;
  of: number | null;
  listedAt: number;
};

/** One purchase: who bought what, when and for how much. */
export type AdminSale = {
  id: string;
  buyer: AdminPerson;
  /** The buyer's number among the platform's sample people (income.ts personOf); null for a named demo buyer. */
  buyerNo: number | null;
  kind: NftKind;
  name: string;
  copy: string | null;
  price: string;
  at: number;
  productId: string | null;
};

export type AdminContributor = { id: string; person: AdminPerson; role: string; share: number | null; status: string; addedAt: number };

export type NftEvent = { key: string; title: string; at: number };

export type AdminProject = {
  id: string;
  title: string;
  image: string | null;
  description: string;
  creator: AdminPerson;
  type: ProjectType;
  activity: { id: string; label: string };
  mint: MintState;
  marketplace: boolean;
  createdAt: number;
  createdOn: DayKey;
  products: AdminProduct[];
  views: number;
  appreciations: number;
  comments: number;
  chain: { network: string; collection: string; tokenId: number | null } | null;
  /** Who holds the Main NFT and how much of it; null while it is not minted. */
  holder: { person: AdminPerson; pct: number } | null;
  offers: AdminOffer[];
  sales: AdminSale[];
  contributors: AdminContributor[];
  events: NftEvent[];
  /** Where the creator side shows it: its Innovations post and its Marketplace page. */
  links: { innovations: string | null; marketplace: string | null };
  status: ProjectStatus;
  restriction: (Restriction & { until: DayKey }) | null;
  /** Products the admin restricted, by product id. */
  productRestrictions: Record<string, Restriction & { until: DayKey; status: ProjectStatus }>;
};

// ── People ───────────────────────────────────────────────────────────────────

function creatorPerson(id: string): AdminPerson {
  const p = personOf(id);
  return { id: p.id, name: p.name, initials: p.initials, color: p.color, email: emailOf(p.name), userId: p.id, note: null };
}

/** The account every demo project belongs to: the creator side's seeded demo account. */
export const DEMO_ACCOUNT: AdminPerson = {
  id: "demo-account",
  name: "Maya Karim",
  initials: "MK",
  color: "var(--color-violet-600)",
  email: null,
  userId: null,
  note: "Demo account",
};

const BUYER_COLOR: Record<DemoBuyerId, string> = {
  "buyer-mira": "var(--color-blue-600)",
  "buyer-leo": "var(--color-green-600)",
  "buyer-sam": "var(--color-orange-600)",
};

function buyerPerson(id: DemoBuyerId): AdminPerson {
  const name = BUYER_NAME[id];
  return { id, name, initials: name.slice(0, 1).toUpperCase(), color: BUYER_COLOR[id], email: null, userId: null, note: "Demo buyer" };
}

/** "38 of 100 sold", "3 sold" with no total, null when none is sold and there is no total. */
const soldWords = (count: number, of: number | null) => (of === null ? (count ? `${count} sold` : null) : `${count} of ${of} sold`);

// ── The sample projects (Innovations) ────────────────────────────────────────

const SAMPLE_SALES: readonly SampleSale[] = withDemoSampleSales([], ANCHOR_MS);

function sampleOf(post: InnovationPost, feedId: string): AdminProject {
  const market = sampleMarketOf(feedId);
  const sales: AdminSale[] = SAMPLE_SALES.filter((s) => s.projectId === feedId)
    .map((s) => ({
      id: s.id,
      buyer: buyerPerson(s.buyerId),
      buyerNo: null,
      kind: s.kind,
      name: s.name,
      copy: s.serial === null ? null : `#${s.serial}`,
      price: formatAmount(s.price, s.token),
      at: s.at,
      productId: null,
    }))
    .sort((a, b) => b.at - a.at);
  const mainSale = sales.find((s) => s.kind === "main") ?? null;
  const hasMain = !!market?.offers.some((o) => o.kind === "main");
  const mint: MintState = !post.minted ? "none" : mainSale ? "minted" : hasMain ? "lazy" : "minted";
  // The Main NFT's row, then each copy kind's uses as its Marketplace page lists them (Personal use and
  // Business use), sold counts with the demo buyers' purchases.
  const offers: AdminOffer[] = market
    ? [
        ...market.offers
          .filter((o) => o.kind === "main")
          .map((o) => ({ kind: o.kind, name: o.name, price: formatAmount(o.price, o.token), sold: mainSale ? "Sold" : null, productId: null, count: mainSale ? 1 : 0, of: 1, listedAt: post.sharedAt })),
        ...(["physical", "virtual"] as const).flatMap((k) =>
          copyUsesOf(market, k).map((o) => {
            const st = copyUseStateOf(o, feedId, SAMPLE_SALES);
            return { kind: o.kind, name: o.name, price: formatAmount(o.price, o.token), sold: soldWords(st.count, st.of), productId: null, count: st.count, of: st.of, listedAt: post.sharedAt };
          }),
        ),
      ]
    : [];
  const creator = creatorPerson(post.creator.id);
  const events: NftEvent[] = market ? [{ key: `listed:${post.sharedAt}`, title: "Listed on the Marketplace", at: post.sharedAt }] : [];
  return {
    id: feedId,
    title: post.title,
    image: post.products[0]?.image ?? null,
    description: post.description,
    creator,
    type: "public",
    activity: post.stage ? { id: post.stage, label: activityWord(post.stage) } : { id: "others", label: "Others" },
    mint,
    marketplace: !!market,
    createdAt: post.createdAt,
    createdOn: dayKey(post.createdAt),
    products: post.products.map((p) => ({
      id: p.id,
      name: p.name,
      summary: p.summary,
      image: p.image,
      video: p.video?.kind === "video" ? p.video.src : null,
      pieces: p.pieces,
      specs: p.specs.map((s) => ({ ...s })),
      parts: p.parts.map((x) => ({ ...x })),
    })),
    views: post.base.views,
    appreciations: post.base.appreciations,
    comments: sampleCommentsOf(post.id, ANCHOR_MS).length,
    chain: post.minted ? { network: post.chain ?? NETWORK_WORD, collection: SAMPLE_COLLECTION, tokenId: null } : null,
    holder: mint === "none" ? null : { person: mainSale ? mainSale.buyer : creator, pct: 100 },
    offers,
    sales,
    contributors: [],
    events,
    links: { innovations: `/innovations/${post.slug}`, marketplace: market ? `/marketplace/${feedId}` : null },
    status: "active",
    restriction: null,
    productRestrictions: {},
  };
}

// ── The demo account's projects (the four every account starts with) ────────

const USE_WORD = { private: "Personal use", commercial: "Business use" } as const;

function demoProjects(): AdminProject[] {
  const seed = demoSeedOf(ANCHOR_MS);
  return seed.projects.map((p) => {
    const build = seed.builds.find((b) => b.projectId === p.id) ?? null;
    const first = p.products?.[0] ?? null;
    const productId = first?.id ?? "main";
    const shared = typeof p.showcasedAt === "number";
    const listings = seed.listings.filter((l) => l.projectId === p.id);
    const tracks = seed.editions[p.id] ?? [];
    const raw: Sale[] = seed.sales.filter((s) => s.projectId === p.id);
    const sales: AdminSale[] = raw
      .map((s) => {
        const it = s.item;
        const kind: NftKind = it.nft === "main" ? "main" : it.nft;
        const name = it.nft === "main" ? "Main NFT" : `${KIND_WORD[kind]} · ${USE_WORD[it.use]}`;
        return {
          id: s.id,
          buyer: buyerPerson(s.buyerId),
          buyerNo: null,
          kind,
          name,
          copy: it.nft === "main" ? null : `#${it.serial}`,
          price: formatAmount(s.price, s.token),
          at: s.at,
          productId: it.nft === "main" || it.productId === PROJECT_SCOPE ? null : it.productId,
        };
      })
      .sort((a, b) => b.at - a.at);
    const mainSale = sales.find((s) => s.kind === "main") ?? null;
    const mint: MintState = !p.mint ? "none" : mainSale || p.mint.type !== "lazy" ? "minted" : "lazy";
    const contributors: AdminContributor[] =
      p.id === SAMPLE_CONTRIBUTORS_PROJECT
        ? sampleContributorsOf(ANCHOR_MS).map((c) => ({
            id: c.id,
            person: { id: c.id, name: c.name, initials: c.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(), color: "var(--color-teal-600)", email: c.email ?? null, userId: null, note: "Sample freelancer" },
            role: ROLE_WORD[c.role],
            share: c.role === "coOwner" ? c.share : null,
            status: STATUS_LABEL[statusOf(c, ANCHOR_MS)],
            addedAt: c.addedAt,
          }))
        : [];
    const offers: AdminOffer[] = [
      ...listings.map((l) => ({ kind: "main" as const, name: "Main NFT", price: formatAmount(l.price ?? "0", l.token), sold: mainSale ? "Sold" : null, productId: null, count: mainSale ? 1 : 0, of: 1, listedAt: l.listedAt })),
      ...tracks
        .filter((t) => t.listing)
        .map((t) => {
          const kind: NftKind = t.kind;
          const sold = raw.filter((s) => s.item.nft !== "main" && s.item.trackId === t.id).length;
          return {
            kind,
            name: `${KIND_WORD[kind]} · ${USE_WORD[t.use]}`,
            price: formatAmount(t.listing!.regular, t.listing!.token),
            sold: soldWords(sold, t.supply.total),
            productId: t.productId === PROJECT_SCOPE ? null : t.productId,
            count: sold,
            of: t.supply.total,
            listedAt: t.listing!.listedAt,
          };
        }),
    ];
    const type: ProjectType = contributors.length ? "contributed" : shared || listings.length || tracks.some((t) => t.listing) ? "public" : "private";
    const events: NftEvent[] = [
      ...(p.mint ? [{ key: `mint:${p.mint.at}`, title: p.mint.type === "lazy" ? "Minted (lazy mint)" : "Minted", at: p.mint.at }] : []),
      ...listings.map((l) => ({ key: `listed:${l.id}`, title: "Listed on the Marketplace", at: l.listedAt })),
    ];
    return {
      id: p.id,
      title: p.name,
      image: build?.conceptImageUrl ?? null,
      description: p.description ?? "",
      creator: DEMO_ACCOUNT,
      type,
      activity: { id: "planning", label: activityWord("planning") },
      mint,
      marketplace: listings.length > 0 || tracks.some((t) => t.listing),
      createdAt: p.createdAt,
      createdOn: dayKey(p.createdAt),
      products: [
        {
          id: productId,
          name: first?.name ?? p.name,
          summary: first?.description ?? p.description ?? "",
          image: build?.conceptImageUrl ?? null,
          video: null,
          pieces: ["3d", "pcb", "code", "wiring", "parts"],
          specs: [],
          parts: (build?.parts ?? []).map((x) => ({ name: x.name, qty: 1, use: x.role })),
        },
      ],
      views: 0,
      appreciations: 0,
      comments: 0,
      chain: p.mint ? { network: NETWORK_WORD, collection: p.mint.collection, tokenId: p.mint.tokenId } : null,
      holder: mint === "none" ? null : { person: mainSale ? mainSale.buyer : DEMO_ACCOUNT, pct: 100 },
      offers,
      sales,
      contributors,
      events,
      links: { innovations: null, marketplace: listings.length || tracks.some((t) => t.listing) ? `/marketplace/${p.id}` : null },
      status: "active",
      restriction: null,
      productRestrictions: {},
    };
  });
}

// ── Every project ────────────────────────────────────────────────────────────

const BASES: readonly AdminProject[] = [
  ...SAMPLE_POSTS.map((post, i) => sampleOf(post, PROJECTS[i]!.id)),
  ...demoProjects(),
];

/** Two sample restrictions, so the list shows every state the Figma draws: one in its week, one left
 *  for the week and removed. On projects that aren't minted, on sale or ordered (nothing anyone holds or
 *  waits for); the first was reported by other users too (Users › Reports). */
export const SAMPLE_RESTRICTIONS: Readonly<Record<string, Restriction>> = {
  [SAMPLE_RESTRICTED.inItsWeek]: { on: addDays(ANCHOR, -2), reasons: ["reported", "fake"], other: "" },
  [SAMPLE_RESTRICTED.removed]: { on: addDays(ANCHOR, -20), reasons: ["scam", "other"], other: "The same project was posted from three accounts." },
};

// ── Every sale of a project ──────────────────────────────────────────────────

const HOUR_MS = 3_600_000;
const boughtWords = (s: AdminSale) => `${s.buyer.name} bought ${s.kind === "main" ? "the Main NFT" : `a ${s.name}${s.copy ? `, copy ${s.copy}` : ""}`}`;

/** The sales a row counts and no demo buyer made: sample people, at times fixed between the listing and
 *  ANCHOR (so a sale never changes its day), each the lowest copy number still free. */
function restOfSales(p: AdminProject, pi: number): AdminSale[] {
  return p.offers.flatMap((o, oi) => {
    const known = p.sales.filter((s) => s.kind === o.kind && s.name === o.name && s.productId === o.productId);
    const missing = Math.max(0, o.count - known.length);
    const taken = new Set(known.map((s) => s.copy));
    const times = Array.from({ length: missing }, (_, i) => o.listedAt + HOUR_MS + Math.floor(mix(pi, oi, 310 + i) * (ANCHOR_MS - o.listedAt - 2 * HOUR_MS))).sort((a, b) => a - b);
    let serial = 0;
    return times.map((at, i) => {
      do serial += 1;
      while (taken.has(`#${serial}`));
      const no = Math.floor(mix(pi, oi, 330 + i) * 1200);
      const who = samplePersonOf(no);
      return {
        id: `${p.id}:${oi}:${i + 1}`,
        buyer: { id: `person-${no}`, name: who.name, initials: who.initials, color: "var(--color-teal-600)", email: who.email, userId: null, note: null },
        buyerNo: no,
        kind: o.kind,
        name: o.name,
        copy: o.kind === "main" ? null : `#${serial}`,
        price: o.price,
        at,
        productId: o.productId,
      };
    });
  });
}

let FULL: readonly AdminProject[] | null = null;
/** The projects with every sale their Marketplace rows count, and those sales in their NFT activity. */
function fullProjects(): readonly AdminProject[] {
  return (FULL ??= BASES.map((p, pi) => {
    const sales = [...p.sales, ...restOfSales(p, pi)].sort((a, b) => b.at - a.at);
    return { ...p, sales, events: [...p.events, ...sales.map((s) => ({ key: `sold:${s.id}`, title: boughtWords(s), at: s.at }))].sort((a, b) => b.at - a.at) };
  }));
}

/** A project as it stood at the end of `today`: only what had been sold by then. */
function asOf(p: AdminProject, today: DayKey): AdminProject {
  if (today >= ANCHOR) return p;
  const sales = p.sales.filter((s) => dayKey(s.at) <= today);
  const offers = p.offers
    .filter((o) => dayKey(o.listedAt) <= today)
    .map((o) => {
      const count = sales.filter((s) => s.kind === o.kind && s.name === o.name && s.productId === o.productId).length;
      return { ...o, count, sold: o.kind === "main" ? (count ? "Sold" : null) : soldWords(count, o.of) };
    });
  const mainGone = p.sales.some((s) => s.kind === "main") && !sales.some((s) => s.kind === "main");
  return {
    ...p,
    sales,
    offers,
    events: p.events.filter((e) => dayKey(e.at) <= today),
    mint: mainGone && offers.some((o) => o.kind === "main") ? "lazy" : p.mint,
    holder: mainGone && p.holder ? { person: p.creator, pct: 100 } : p.holder,
  };
}

function standing(r: Restriction | null | undefined, today: DayKey): { status: ProjectStatus; until: DayKey } | null {
  if (!r || r.on > today) return null;
  const until = addDays(r.on, RESTRICT_DAYS);
  return { status: until <= today ? "removed" : "restricted", until };
}

function finish(p: AdminProject, store: AdminProjectsStore, today: DayKey): AdminProject {
  const own = Object.prototype.hasOwnProperty.call(store.restrictions, p.id) ? store.restrictions[p.id] : SAMPLE_RESTRICTIONS[p.id];
  const s = standing(own, today);
  const productRestrictions: AdminProject["productRestrictions"] = {};
  for (const prod of p.products) {
    const r = store.restrictions[productKey(p.id, prod.id)] ?? null;
    const ps = standing(r, today);
    if (r && ps) productRestrictions[prod.id] = { ...r, until: ps.until, status: ps.status };
  }
  return { ...p, status: s?.status ?? "active", restriction: own && s ? { ...own, until: s.until } : null, productRestrictions };
}

/** Every project made by `today`, newest first, with what the admin did applied. */
export function projectsOf(store: AdminProjectsStore, today: DayKey): AdminProject[] {
  return fullProjects()
    .filter((p) => p.createdOn <= today)
    .map((p) => finish(asOf(p, today), store, today))
    .sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id));
}

export const projectOf = (rows: readonly AdminProject[], id: string): AdminProject | null => rows.find((p) => p.id === id) ?? null;
export const productOf = (p: AdminProject, id: string): AdminProduct | null => p.products.find((x) => x.id === id) ?? null;

// ── Finding projects ─────────────────────────────────────────────────────────

export type ProjectFilters = { q: string; type: ProjectType | "all"; activity: string; range: { from: DayKey; to: DayKey } | null };
export const NO_PROJECT_FILTERS: ProjectFilters = { q: "", type: "all", activity: "all", range: null };

/** By the project's name, its products' names or its creator; then the menus and the days. */
export function filterProjects(rows: readonly AdminProject[], f: ProjectFilters): AdminProject[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter(
    (p) =>
      (!q || [p.title, p.creator.name, ...p.products.map((x) => x.name)].some((w) => w.toLowerCase().includes(q))) &&
      (f.type === "all" || p.type === f.type) &&
      (f.activity === "all" || p.activity.id === f.activity) &&
      (!f.range || (p.createdOn >= f.range.from && p.createdOn <= f.range.to)),
  );
}

export const isFiltered = (f: ProjectFilters) => f.q.trim() !== "" || f.type !== "all" || f.activity !== "all" || f.range !== null;

// ── What the admin can do ────────────────────────────────────────────────────

export type ProjectAction = "details" | "restrict" | "lift";

/** Active: restrict it. Restricted (in its week): lift it. Removed: there is nothing left but to read it. */
export function actionsOf(status: ProjectStatus): ProjectAction[] {
  if (status === "active") return ["details", "restrict"];
  if (status === "restricted") return ["details", "lift"];
  return ["details"];
}

/** Restrict from today. Needs a reason; Other needs its words. */
export function restrictFor(reasons: readonly RestrictReason[], other: string, today: DayKey): Restriction | null {
  if (!reasons.length) return null;
  const words = other.trim().slice(0, OTHER_REASON_MAX);
  if (reasons.includes("other") && !words) return null;
  return { on: today, reasons: [...reasons], other: reasons.includes("other") ? words : "" };
}

/** The reasons in words: Other's own words without the full stop they may end on. */
export function reasonsWords(reasons: readonly RestrictReason[], other: string): string[] {
  return reasons.map((r) => (r === "other" && other.trim() ? other.trim().replace(/[.\s]+$/, "") : RESTRICT_REASON_WORD[r]));
}

/** Under the status: the day a restricted one is removed ("Removal on …"), or a removed one was ("On …",
 *  read after the Removed badge). */
export function statusNoteOf(status: ProjectStatus, until: DayKey | null): string | null {
  if (!until) return null;
  if (status === "restricted") return `Removal on ${dayWords(until)}`;
  if (status === "removed") return `On ${dayWords(until)}`;
  return null;
}

/** A product's own offers and the whole project's copies, which hold it too. */
export function offersFor(p: AdminProject, productId: string): AdminOffer[] {
  return p.offers.filter((o) => o.kind !== "main" && (o.productId === null || o.productId === productId));
}

/** Who bought a copy that holds this product: a copy of it, or of the whole project. */
export function salesFor(p: AdminProject, productId: string): AdminSale[] {
  return p.sales.filter((s) => s.kind !== "main" && (s.productId === null || s.productId === productId));
}

/** "Created 14 Jun 2025". */
export const createdWords = (p: Pick<AdminProject, "createdOn">) => dayWords(p.createdOn);

/** Days between two days, for "Restricted 2 days ago". */
export const daysBetween = (from: DayKey, to: DayKey) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
