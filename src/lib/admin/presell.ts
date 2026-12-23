// Super Admin › Products › Utility Project and Campaign (Figma Super Admin V2 › "Utility project"
// 13402:114495 and "Presell campagin" 12873:224691).
//
// Prototype only, kept in this browser (ideeza:admin:utility-projects, ideeza:admin:campaigns) on top of
// the samples below. Nothing reaches the creator side.
//   • A Utility Project is one of IDEEZA's own projects, made by the Super Admin and sold as a Utility
//     NFT (an NFT that gives its holder something). It sits in a Presell collection (Blockchain Network ›
//     Collections), so it is minted on that collection's network.
//   • A Presell Campaign sells a Presell collection as a drop: one NFT for each Utility Project in it
//     (the Figma's "Number of NFTs to be sold"), at one price, up to a number a wallet may claim, between
//     two dates. Buyers see a placeholder NFT (name, description, picture) until the admin presses
//     Reveal; each NFT can carry a place in the exclusive group and an IDEEZA subscription offer.
//   • Where a campaign stands comes from its dates: Scheduled before it starts, Ongoing until it ends,
//     then Expired until it is revealed (Completed); Canceled when the admin cancels it.
//   • Its Purchase NFT list is every NFT of the drop by token id: the ones claimed (bought) with their
//     buyer, transaction and time — Not Revealed until the reveal, then Claimed — and the rest Not Claimed.
//
// Relative imports only (node:test loads this).

import { addDays, dayKey, type DayKey } from "../blog/date-range";
import { demoHex } from "../wallet/demo-wallet";
import { collectionById, inOffTime, type AdminCollection, type ChainNetwork, type OffTime } from "./chains";
import { mix, personOf, type Person } from "./income";

export const UTILITY_KEY = "ideeza:admin:utility-projects";
export const CAMPAIGNS_KEY = "ideeza:admin:campaigns";

const DAY = 86400000;
const startOf = (d: DayKey) => new Date(`${d}T00:00:00`).getTime();
const endOf = (d: DayKey) => new Date(`${d}T23:59:00`).getTime();
const isStr = (x: unknown): x is string => typeof x === "string";

// ── Utility Projects ─────────────────────────────────────────────────────────

export type UtilityProject = {
  id: string;
  name: string;
  description: string;
  /** Its pictures, the card's slideshow (the first is the cover). */
  images: string[];
  /** Its products' names ("2 Products"). */
  products: string[];
  collectionId: string;
  createdAt: number;
  sample: boolean;
};

type Seed = [name: string, products: readonly string[], image: string];
const SEEDS: Record<string, readonly Seed[]> = {
  "smart-watch-series": [
    ["Pulse Watch S1", ["Watch body", "Charging dock"], "/innovations/e-ink-smartwatch.png"],
    ["Pulse Watch S1 Sport", ["Watch body", "Sport strap"], "/innovations/heart-rate-fitness-band.png"],
    ["Pulse Watch S2", ["Watch body", "Charging dock"], "/innovations/e-ink-smartwatch.png"],
    ["Pulse Watch S2 Pro", ["Watch body", "Charging dock", "Chest strap"], "/innovations/heart-rate-fitness-band.png"],
    ["Pulse Kids Watch", ["Watch body"], "/innovations/e-ink-smartwatch.png"],
  ],
  "electric-bike-v1": [
    ["Volt Bike V1 Motor Hub", ["Hub motor", "Motor driver"], "/innovations/self-balancing-two-wheeler.png"],
    ["Volt Bike V1 Battery Pack", ["Battery pack", "Battery balancer"], "/innovations/18650-battery-balancer.jpg"],
    ["Volt Bike V1 Controller", ["Controller board"], "/innovations/solar-mppt-controller.png"],
    ["Volt Bike V1 Display", ["Handlebar display", "Thumb throttle"], "/innovations/usb-c-power-meter.png"],
    ["Volt Bike V1 Charger", ["Charger board"], "/innovations/65w-gan-charger-board.png"],
  ],
  "ai-home-devices": [
    ["Aura Smart Speaker", ["Speaker", "Wall mount"], "/innovations/portable-contact-mic-mixer.png"],
    ["Aura Room Hub", ["Hub"], "/innovations/desk-occupancy-tracker.jpg"],
    ["Aura Door Sensor", ["Door sensor", "Magnet"], "/innovations/door-window-contact-sensor.png"],
    ["Aura Air Monitor", ["Air monitor"], "/innovations/air-quality-room-sensor.png"],
    ["Aura Thermostat", ["Thermostat", "Room sensor"], "/innovations/greenhouse-climate-node.jpg"],
    ["Aura Wireless Charger", ["Charge pad"], "/innovations/wireless-qi-charge-pad.jpg"],
  ],
  "iot-devices": [
    ["Field Node Soil Probe", ["Soil probe", "Solar lid"], "/innovations/soil-moisture-mesh-network.png"],
    ["Field Node Weather Mast", ["Weather station", "Indoor display"], "/innovations/lora-weather-station.png"],
    ["Field Node Gateway", ["Gateway"], "/innovations/smart-plant-watering-hub.png"],
    ["Field Node Climate Node", ["Climate node", "Vent opener"], "/innovations/greenhouse-climate-node.jpg"],
  ],
  "green-energy": [
    ["Sun Charge Controller 20A", ["Charge controller"], "/innovations/solar-mppt-controller.png"],
    ["Home Battery Monitor", ["Battery monitor", "Current sensor"], "/innovations/18650-battery-balancer.jpg"],
    ["Micro Inverter 300W", ["Inverter board"], "/innovations/65w-gan-charger-board.png"],
    ["Jump Pack Mini", ["Jump pack"], "/innovations/supercapacitor-jump-pack.jpg"],
    ["EV Charger Board", ["Charger board", "Cable holder"], "/innovations/usb-c-power-meter.png"],
  ],
  "robotics-kits": [
    ["Rover Kit R1", ["Rover", "Remote"], "/innovations/line-following-micro-rover.png"],
    ["Arm Kit A1", ["Robot arm", "Gripper"], "/innovations/robotic-arm-with-haptics.png"],
    ["Hexapod Kit H1", ["Hexapod", "Handheld remote"], "/innovations/hexapod-walking-robot.png"],
    ["Gripper Kit G1", ["Gripper", "Finger set"], "/innovations/cable-driven-gripper.jpg"],
    ["Drone Kit D1", ["Drone", "Ground beacon"], "/innovations/swarm-beacon-drone.png"],
  ],
};
const COLLECTION_DAY: Record<string, DayKey> = {
  "smart-watch-series": "2026-03-04",
  "electric-bike-v1": "2026-04-16",
  "ai-home-devices": "2026-05-22",
  "iot-devices": "2026-06-10",
  "green-energy": "2026-07-02",
  "robotics-kits": "2026-04-04",
};

/** The images used as each card's second and third slide: the same project from the other pictures. */
function slidesOf(cover: string, seedNo: number): string[] {
  const all = Object.values(SEEDS).flat().map((s) => s[2]);
  const pool = [...new Set(all)].filter((x) => x !== cover);
  const a = pool[Math.floor(mix(seedNo, 501) * pool.length)]!;
  const b = pool[Math.floor(mix(seedNo, 502) * pool.length)]!;
  return [cover, ...new Set([a, b].filter((x) => x !== cover))];
}

export const SAMPLE_UTILITY: readonly UtilityProject[] = Object.entries(SEEDS).flatMap(([collectionId, seeds], ci) =>
  seeds.map(([name, products, image], i) => ({
    id: `up-${collectionId}-${i + 1}`,
    name,
    description: `${name} is one of IDEEZA's own products, sold as a Utility NFT: whoever holds it gets the benefits of its campaign.`,
    images: slidesOf(image, ci * 10 + i),
    products: [...products],
    collectionId,
    createdAt: startOf(addDays(COLLECTION_DAY[collectionId]!, i * 2)) + 10 * 3600000,
    sample: true,
  })),
);

export type UtilityStore = { v: 1; saved: Record<string, UtilityProject>; deleted: string[] };
export const EMPTY_UTILITY: UtilityStore = { v: 1, saved: {}, deleted: [] };
function utilityOk(x: unknown): x is UtilityProject {
  if (!x || typeof x !== "object") return false;
  const u = x as UtilityProject;
  return isStr(u.id) && isStr(u.name) && Array.isArray(u.images) && Array.isArray(u.products) && isStr(u.collectionId);
}
export function utilityStoreOf(raw: unknown): UtilityStore {
  if (!raw || typeof raw !== "object") return EMPTY_UTILITY;
  const r = raw as Partial<UtilityStore>;
  const saved: Record<string, UtilityProject> = {};
  if (r.saved && typeof r.saved === "object") for (const [k, v] of Object.entries(r.saved)) if (utilityOk(v)) saved[k] = v;
  return { v: 1, saved, deleted: Array.isArray(r.deleted) ? r.deleted.filter(isStr) : [] };
}
/** Every Utility Project, newest first. */
export function utilityOf(s: UtilityStore): UtilityProject[] {
  const gone = new Set(s.deleted);
  const samples = SAMPLE_UTILITY.filter((u) => !gone.has(u.id)).map((u) => s.saved[u.id] ?? u);
  const added = Object.values(s.saved).filter((u) => !SAMPLE_UTILITY.some((x) => x.id === u.id) && !gone.has(u.id));
  return [...added, ...samples].sort((a, b) => b.createdAt - a.createdAt);
}
export const withUtility = (s: UtilityStore, u: UtilityProject): UtilityStore => ({ ...s, saved: { ...s.saved, [u.id]: u } });
export const withoutUtility = (s: UtilityStore, id: string): UtilityStore => {
  const saved = { ...s.saved };
  delete saved[id];
  return { ...s, saved, deleted: SAMPLE_UTILITY.some((u) => u.id === id) ? [...s.deleted, id] : s.deleted };
};
export const productsWords = (n: number) => `${n} ${n === 1 ? "Product" : "Products"}`;
export function filterUtility(rows: readonly UtilityProject[], q: string): UtilityProject[] {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [...rows];
  return rows.filter((u) => words.every((w) => `${u.name} ${u.products.join(" ")}`.toLowerCase().includes(w)));
}

// The Create / Edit Project form (the Figma has the button and the menu row, not the form: the fields a
// Utility Project needs, in the panel's drawer).
export const UTILITY_IMAGES_MAX = 5;
export const UTILITY_PRODUCTS_MAX = 10;
export const UTILITY_NAME_MAX = 80;
export const UTILITY_DESCRIPTION_MAX = 1000;
export type UtilityDraft = { name: string; description: string; images: string[]; products: string[]; collectionId: string };
export const EMPTY_UTILITY_DRAFT: UtilityDraft = { name: "", description: "", images: [], products: [""], collectionId: "" };
export const draftOfUtility = (u: UtilityProject): UtilityDraft => ({ name: u.name, description: u.description, images: [...u.images], products: [...u.products], collectionId: u.collectionId });
export type UtilityProblems = Partial<Record<"name" | "description" | "images" | "products" | "collectionId", string>>;
export function utilityProblemsOf(d: UtilityDraft, rows: readonly UtilityProject[], editingId: string | null, inCampaign: boolean): UtilityProblems {
  const p: UtilityProblems = {};
  const name = d.name.trim();
  if (!name) p.name = "Type the project's name.";
  else if (name.length > UTILITY_NAME_MAX) p.name = `Up to ${UTILITY_NAME_MAX} characters.`;
  else if (rows.some((u) => u.id !== editingId && u.name.trim().toLowerCase() === name.toLowerCase())) p.name = "A Utility Project has this name already.";
  if (d.description.length > UTILITY_DESCRIPTION_MAX) p.description = `Up to ${UTILITY_DESCRIPTION_MAX} characters.`;
  if (!d.images.length) p.images = "Add at least one picture.";
  const products = d.products.map((x) => x.trim()).filter(Boolean);
  if (!products.length) p.products = "Name at least one product.";
  if (!d.collectionId) p.collectionId = "Choose the Presell collection it is sold in.";
  else if (inCampaign) p.collectionId = "Its collection is in a campaign now; keep it there until the campaign ends.";
  return p;
}
export function utilityOfDraft(d: UtilityDraft, prev: UtilityProject | null, now: number): UtilityProject {
  return {
    id: prev?.id ?? `up-${now.toString(36)}`,
    name: d.name.trim(),
    description: d.description.trim(),
    images: d.images.slice(0, UTILITY_IMAGES_MAX),
    products: d.products.map((x) => x.trim()).filter(Boolean).slice(0, UTILITY_PRODUCTS_MAX),
    collectionId: d.collectionId,
    createdAt: prev?.createdAt ?? now,
    sample: prev?.sample ?? false,
  };
}

// ── Campaigns ────────────────────────────────────────────────────────────────

export type CampaignStatus = "scheduled" | "ongoing" | "expired" | "completed" | "canceled";
export const CAMPAIGN_STATUSES: readonly CampaignStatus[] = ["ongoing", "scheduled", "expired", "completed", "canceled"];
export const CAMPAIGN_STATUS_WORD: Record<CampaignStatus, string> = {
  scheduled: "Scheduled",
  ongoing: "Ongoing",
  expired: "Expired",
  completed: "Completed",
  canceled: "Canceled",
};

export type SubscriptionOffer = { kind: "none" } | { kind: "free"; months: number } | { kind: "discount"; pct: number; months: number };
export const OFFER_KINDS = ["none", "free", "discount"] as const;
export const OFFER_WORD: Record<SubscriptionOffer["kind"], string> = {
  none: "No Subscription Offer",
  free: "Free Subscription Offer",
  discount: "Discounted Subscription Offer",
};
export const OFFER_MONTHS = [1, 2, 3, 6, 12] as const;
export const monthsWords = (n: number) => `${n} ${n === 1 ? "Month" : "Months"}`;

export type Purchase = { tokenId: number; buyer: number; tx: string; at: number };

export type Campaign = {
  id: string;
  name: string;
  networkId: string;
  collectionId: string;
  /** Number of NFTs to be sold: the collection's Utility Projects when it was made. */
  nftCount: number;
  maxPerWallet: number;
  /** One NFT's price ("0.05") and its token ("ETH"). */
  price: string;
  token: string;
  startDay: DayKey;
  endDay: DayKey;
  description: string;
  placeholder: { name: string; description: string; image: string | null };
  exclusiveGroup: boolean;
  offer: SubscriptionOffer;
  createdAt: number;
  canceledAt: number | null;
  revealedAt: number | null;
  /** Every NFT claimed, by token id (a sample's are worked out from its dates, an added one has none). */
  purchases: Purchase[];
  sample: boolean;
  /** When its network was Inactive on Blockchain Network, when nothing is claimed (read from there, never
   *  kept here). */
  networkOffs?: OffTime[];
};

export const startAtOf = (c: Pick<Campaign, "startDay">) => startOf(c.startDay);
export const endAtOf = (c: Pick<Campaign, "endDay">) => endOf(c.endDay);

/** Where a campaign stands at `now`. */
export function campaignStatusOf(c: Campaign, now: number): CampaignStatus {
  if (c.canceledAt !== null) return "canceled";
  if (c.revealedAt !== null) return "completed";
  if (now < startAtOf(c)) return "scheduled";
  if (now <= endAtOf(c)) return "ongoing";
  return "expired";
}

/** The claims a campaign has at `now` (a sample's later claims haven't happened yet). */
export const claimsAt = (c: Campaign, now: number) => c.purchases.filter((p) => p.at <= now && !inOffTime(c.networkOffs, p.at) && (c.canceledAt === null || p.at <= c.canceledAt));

const txOf = (seed: string) => `0x${demoHex(`ideeza:admin-demo:tx:${seed}`, 64)}`;

/** A sample's claims: spread from its start to its end, up to `share` of its NFTs, one or two a wallet. */
function claimsFor(id: string, nftCount: number, startDay: DayKey, endDay: DayKey, share: number, maxPerWallet: number, salt: number): Purchase[] {
  const n = Math.min(nftCount, Math.round(nftCount * share));
  const from = startOf(startDay);
  const span = endOf(endDay) - from;
  const out: Purchase[] = [];
  let buyer = 7000 + Math.floor(mix(salt, 601) * 30000);
  let held = 0;
  for (let i = 0; i < n; i++) {
    if (held >= maxPerWallet || mix(salt, 602, i) < 0.7) {
      buyer = 7000 + Math.floor(mix(salt, 603, i) * 30000);
      held = 0;
    }
    held += 1;
    out.push({ tokenId: 1001 + i, buyer, tx: txOf(`${id}:${i}`), at: from + Math.floor(((i + 0.3 + mix(salt, 604, i) * 0.6) / Math.max(n, 1)) * span * 0.9) });
  }
  return out;
}

const countIn = (collectionId: string) => SAMPLE_UTILITY.filter((u) => u.collectionId === collectionId).length;

type SampleSpec = Omit<Campaign, "nftCount" | "purchases" | "sample" | "createdAt"> & { share: number; salt: number };
function sampleCampaign(s: SampleSpec): Campaign {
  const { share, salt, ...rest } = s;
  const nftCount = countIn(s.collectionId);
  return {
    ...rest,
    nftCount,
    createdAt: startOf(addDays(s.startDay, -7)) + 11 * 3600000,
    purchases: claimsFor(s.id, nftCount, s.startDay, s.endDay, share, s.maxPerWallet, salt),
    sample: true,
  };
}

export const SAMPLE_CAMPAIGNS: readonly Campaign[] = [
  sampleCampaign({
    id: "cmp-pulse-watch",
    name: "Pulse Watch Presell",
    networkId: "base-sepolia",
    collectionId: "smart-watch-series",
    maxPerWallet: 2,
    price: "0.05",
    token: "ETH",
    startDay: "2026-12-15",
    endDay: "2026-12-29",
    description: "The first five Pulse watches, sold before they are made. Each NFT holds one watch of the series.",
    placeholder: { name: "Pulse Watch Mystery NFT", description: "Which Pulse watch this NFT holds shows when the campaign ends.", image: "/innovations/e-ink-smartwatch.png" },
    exclusiveGroup: true,
    offer: { kind: "discount", pct: 10, months: 6 },
    canceledAt: null,
    revealedAt: null,
    share: 0.6,
    salt: 11,
  }),
  sampleCampaign({
    id: "cmp-volt-bike",
    name: "Volt Bike V1 Presell",
    networkId: "base-sepolia",
    collectionId: "electric-bike-v1",
    maxPerWallet: 1,
    price: "0.08",
    token: "ETH",
    startDay: "2027-01-05",
    endDay: "2027-01-19",
    description: "Every part of the Volt Bike V1, one NFT each, for the people who want to build it first.",
    placeholder: { name: "Volt Bike V1 Part NFT", description: "The part this NFT holds shows when the campaign ends.", image: "/innovations/self-balancing-two-wheeler.png" },
    exclusiveGroup: true,
    offer: { kind: "free", months: 1 },
    canceledAt: null,
    revealedAt: null,
    share: 0,
    salt: 12,
  }),
  sampleCampaign({
    id: "cmp-aura-home",
    name: "Aura Home Presell",
    networkId: "amoy",
    collectionId: "ai-home-devices",
    maxPerWallet: 2,
    price: "20",
    token: "MATIC",
    startDay: "2026-11-02",
    endDay: "2026-11-16",
    description: "IDEEZA's smart home devices, sold as Utility NFTs before the first batch.",
    placeholder: { name: "Aura Home NFT", description: "The device this NFT holds shows after the reveal.", image: "/innovations/door-window-contact-sensor.png" },
    exclusiveGroup: true,
    offer: { kind: "discount", pct: 15, months: 3 },
    canceledAt: null,
    revealedAt: null,
    share: 0.67,
    salt: 13,
  }),
  sampleCampaign({
    id: "cmp-field-node",
    name: "Field Node Presell",
    networkId: "base-sepolia",
    collectionId: "iot-devices",
    maxPerWallet: 1,
    price: "0.04",
    token: "ETH",
    startDay: "2026-10-01",
    endDay: "2026-10-14",
    description: "Sensors and a gateway for farms, sold to the first four buyers.",
    placeholder: { name: "Field Node NFT", description: "The device this NFT holds shows after the reveal.", image: "/innovations/soil-moisture-mesh-network.png" },
    exclusiveGroup: false,
    offer: { kind: "free", months: 3 },
    canceledAt: null,
    revealedAt: endOf("2026-10-16"),
    share: 1,
    salt: 14,
  }),
  sampleCampaign({
    id: "cmp-green-energy",
    name: "Green Energy Presell",
    networkId: "amoy",
    collectionId: "green-energy",
    maxPerWallet: 2,
    price: "25",
    token: "MATIC",
    startDay: "2026-09-10",
    endDay: "2026-09-24",
    description: "Solar and battery boards for homes, sold as Utility NFTs.",
    placeholder: { name: "Green Energy NFT", description: "The board this NFT holds shows after the reveal.", image: "/innovations/solar-mppt-controller.png" },
    exclusiveGroup: false,
    offer: { kind: "none" },
    canceledAt: startOf("2026-09-12") + 15 * 3600000,
    revealedAt: null,
    share: 0.2,
    salt: 15,
  }),
  sampleCampaign({
    id: "cmp-green-energy-2",
    name: "Green Energy Presell 2",
    networkId: "amoy",
    collectionId: "green-energy",
    maxPerWallet: 2,
    price: "22",
    token: "MATIC",
    startDay: "2026-12-27",
    endDay: "2027-01-10",
    description: "The Green Energy boards again, at a lower price, with a free month of IDEEZA.",
    placeholder: { name: "Green Energy NFT", description: "The board this NFT holds shows after the reveal.", image: "/innovations/solar-mppt-controller.png" },
    exclusiveGroup: true,
    offer: { kind: "free", months: 1 },
    canceledAt: null,
    revealedAt: null,
    share: 0,
    salt: 16,
  }),
  sampleCampaign({
    id: "cmp-robotics",
    name: "Robotics Kits Presell",
    networkId: "base-sepolia",
    collectionId: "robotics-kits",
    maxPerWallet: 1,
    price: "0.03",
    token: "ETH",
    startDay: "2026-07-01",
    endDay: "2026-07-14",
    description: "Five robot kits, one NFT each, for classrooms and makers.",
    placeholder: { name: "Robotics Kit NFT", description: "The kit this NFT holds shows after the reveal.", image: "/innovations/line-following-micro-rover.png" },
    exclusiveGroup: true,
    offer: { kind: "discount", pct: 20, months: 12 },
    canceledAt: null,
    revealedAt: endOf("2026-07-16"),
    share: 1,
    salt: 17,
  }),
];

export type CampaignsStore = { v: 1; saved: Record<string, Campaign>; deleted: string[] };
export const EMPTY_CAMPAIGNS: CampaignsStore = { v: 1, saved: {}, deleted: [] };
function campaignOk(x: unknown): x is Campaign {
  if (!x || typeof x !== "object") return false;
  const c = x as Campaign;
  return isStr(c.id) && isStr(c.name) && isStr(c.collectionId) && isStr(c.startDay) && isStr(c.endDay) && Array.isArray(c.purchases) && typeof c.nftCount === "number";
}
export function campaignsStoreOf(raw: unknown): CampaignsStore {
  if (!raw || typeof raw !== "object") return EMPTY_CAMPAIGNS;
  const r = raw as Partial<CampaignsStore>;
  const saved: Record<string, Campaign> = {};
  if (r.saved && typeof r.saved === "object") for (const [k, v] of Object.entries(r.saved)) if (campaignOk(v)) saved[k] = { ...v, networkOffs: undefined };
  return { v: 1, saved, deleted: Array.isArray(r.deleted) ? r.deleted.filter(isStr) : [] };
}
/** Every campaign, the latest start first. */
export function campaignsOf(s: CampaignsStore): Campaign[] {
  const gone = new Set(s.deleted);
  const samples = SAMPLE_CAMPAIGNS.filter((c) => !gone.has(c.id)).map((c) => s.saved[c.id] ?? c);
  const added = Object.values(s.saved).filter((c) => !SAMPLE_CAMPAIGNS.some((x) => x.id === c.id) && !gone.has(c.id));
  return [...added, ...samples].sort((a, b) => (a.startDay === b.startDay ? b.createdAt - a.createdAt : a.startDay < b.startDay ? 1 : -1));
}
export const campaignById = (rows: readonly Campaign[], id: string) => rows.find((c) => c.id === id) ?? null;
export const withCampaign = (s: CampaignsStore, c: Campaign): CampaignsStore => ({ ...s, saved: { ...s.saved, [c.id]: c } });
export const canceled = (c: Campaign, now: number): Campaign => ({ ...c, canceledAt: now });
export const revealed = (c: Campaign, now: number): Campaign => ({ ...c, revealedAt: now });

export type CampaignAction = "details" | "cancel" | "reveal";
/** The row's ⋮ menu (the Figma's per status): Cancel while Scheduled or Ongoing, Reveal once Expired. */
export function campaignActionsOf(status: CampaignStatus): CampaignAction[] {
  if (status === "scheduled" || status === "ongoing") return ["details", "cancel"];
  if (status === "expired") return ["details", "reveal"];
  return ["details"];
}

/** A campaign that is selling (Scheduled or Ongoing) holds its collection's Utility Projects. */
export function sellingCampaignOf(collectionId: string, rows: readonly Campaign[], now: number): Campaign | null {
  return rows.find((c) => c.collectionId === collectionId && ["scheduled", "ongoing"].includes(campaignStatusOf(c, now))) ?? null;
}

export function filterCampaigns(rows: readonly Campaign[], q: string, nets: readonly ChainNetwork[]): Campaign[] {
  const words = q.trim().toLowerCase().replace(/#/g, "").split(/\s+/).filter(Boolean);
  if (!words.length) return [...rows];
  return rows.filter((c) => {
    const n = nets.find((x) => x.id === c.networkId);
    const hay = `${c.name} ${n?.name ?? ""} ${n?.chainId ?? ""}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** The Purchase NFT tab: every NFT of the drop by token id. */
export type NftRow = { tokenId: number; claim: Purchase | null; state: "not-revealed" | "claimed" | "not-claimed" };
export const NFT_ROW_WORD: Record<NftRow["state"], string> = { "not-revealed": "Not Revealed", claimed: "Claimed", "not-claimed": "Not Claimed" };
export function nftRowsOf(c: Campaign, now: number): NftRow[] {
  const claims = new Map(claimsAt(c, now).map((p) => [p.tokenId, p]));
  return Array.from({ length: c.nftCount }, (_, i) => {
    const tokenId = 1001 + i;
    const claim = claims.get(tokenId) ?? null;
    return { tokenId, claim, state: !claim ? "not-claimed" : c.revealedAt !== null ? "claimed" : "not-revealed" };
  });
}
export const buyerOf = (p: Purchase): Person => personOf(p.buyer);

// ── The Create Presell Campaign form ─────────────────────────────────────────

export type CampaignDraft = {
  name: string;
  networkId: string;
  collectionId: string;
  maxPerWallet: string;
  price: string;
  token: string;
  startDay: DayKey | "";
  endDay: DayKey | "";
  description: string;
  nftName: string;
  nftDescription: string;
  nftImage: string | null;
  exclusiveGroup: boolean;
  offer: SubscriptionOffer["kind"] | "";
  pct: string;
  months: number | null;
};
export const EMPTY_CAMPAIGN_DRAFT: CampaignDraft = {
  name: "",
  networkId: "",
  collectionId: "",
  maxPerWallet: "",
  price: "",
  token: "",
  startDay: "",
  endDay: "",
  description: "",
  nftName: "",
  nftDescription: "",
  nftImage: null,
  exclusiveGroup: false,
  offer: "",
  pct: "",
  months: null,
};
export const CAMPAIGN_NAME_MAX = 80;
export const CAMPAIGN_DESCRIPTION_MAX = 1000;

/** The coins a campaign can price in on a network: its own coin, then its ERC-20 tokens ("ETH - Base
 *  Sepolia (Testnet)"). */
export const priceTokensOf = (n: ChainNetwork | null): { value: string; label: string }[] =>
  n ? [n.symbol, ...n.tokens.map((t) => t.symbol)].map((s) => ({ value: s, label: `${s} - ${n.name}` })) : [];

/** Number of NFTs to be sold: the Utility Projects in the collection. */
export const nftCountOf = (collectionId: string, utility: readonly UtilityProject[]) => utility.filter((u) => u.collectionId === collectionId).length;

export type CampaignField = "name" | "networkId" | "collectionId" | "nftCount" | "maxPerWallet" | "price" | "token" | "startDay" | "endDay" | "description" | "nftName" | "offer" | "pct" | "months";
export type CampaignProblems = Partial<Record<CampaignField, string>>;

export function campaignProblemsOf(d: CampaignDraft, ctx: { rows: readonly Campaign[]; utility: readonly UtilityProject[]; collections: readonly AdminCollection[]; today: DayKey; now: number }): CampaignProblems {
  const p: CampaignProblems = {};
  const name = d.name.trim();
  if (!name) p.name = "Type the campaign's name.";
  else if (name.length > CAMPAIGN_NAME_MAX) p.name = `Up to ${CAMPAIGN_NAME_MAX} characters.`;
  else if (ctx.rows.some((c) => c.name.trim().toLowerCase() === name.toLowerCase())) p.name = "A campaign has this name already.";
  if (!d.networkId) p.networkId = "Choose the blockchain network.";
  const n = d.collectionId ? nftCountOf(d.collectionId, ctx.utility) : null;
  if (!d.collectionId) p.collectionId = "Choose the NFT collection.";
  else {
    const col = collectionById(ctx.collections, d.collectionId);
    if (!n) p.nftCount = "This collection has no Utility Projects yet. Add them in Products › Utility Project.";
    else if (sellingCampaignOf(d.collectionId, ctx.rows, ctx.now)) p.collectionId = "Another campaign is selling this collection now.";
    else if (col && col.networkId !== d.networkId) p.collectionId = "This collection mints on another network.";
  }
  const max = Number(d.maxPerWallet.trim());
  if (!d.maxPerWallet.trim()) p.maxPerWallet = "How many one wallet may claim, like 2.";
  else if (!/^\d+$/.test(d.maxPerWallet.trim()) || max < 1) p.maxPerWallet = "A whole number, 1 or more.";
  else if (n && max > n) p.maxPerWallet = `At most ${n}, the NFTs to be sold.`;
  if (!d.price.trim()) p.price = "Type one NFT's price, like 0.05.";
  else if (!/^\d+(\.\d{1,6})?$/.test(d.price.trim()) || !(Number(d.price) > 0)) p.price = "A price above 0, up to 6 decimals.";
  if (!d.token) p.token = "Choose the token it is priced in.";
  if (!d.startDay) p.startDay = "Choose the day it starts.";
  else if (d.startDay < ctx.today) p.startDay = "It can't start before today.";
  if (!d.endDay) p.endDay = "Choose the day it ends.";
  else if (d.startDay && d.endDay < d.startDay) p.endDay = "It ends on or after the day it starts.";
  if (d.description.length > CAMPAIGN_DESCRIPTION_MAX) p.description = `Up to ${CAMPAIGN_DESCRIPTION_MAX} characters.`;
  if (!d.nftName.trim()) p.nftName = "Type the name buyers see before the reveal.";
  if (!d.offer) p.offer = "Choose a subscription offer, or No Subscription Offer.";
  if (d.offer === "discount") {
    const pct = Number(d.pct.replace("%", "").trim());
    if (!d.pct.trim()) p.pct = "Type the discount, like 10.";
    else if (!/^\d{1,3}%?$/.test(d.pct.trim()) || pct < 1 || pct > 100) p.pct = "A whole percent from 1 to 100.";
  }
  if ((d.offer === "discount" || d.offer === "free") && d.months === null) p.months = "Choose how long the offer lasts.";
  return p;
}

export function campaignOfDraft(d: CampaignDraft, utility: readonly UtilityProject[], now: number): Campaign {
  const offer: SubscriptionOffer =
    d.offer === "discount"
      ? { kind: "discount", pct: Number(d.pct.replace("%", "").trim()), months: d.months ?? 1 }
      : d.offer === "free"
        ? { kind: "free", months: d.months ?? 1 }
        : { kind: "none" };
  return {
    id: `cmp-${now.toString(36)}`,
    name: d.name.trim(),
    networkId: d.networkId,
    collectionId: d.collectionId,
    nftCount: nftCountOf(d.collectionId, utility),
    maxPerWallet: Number(d.maxPerWallet),
    price: d.price.trim(),
    token: d.token,
    startDay: d.startDay as DayKey,
    endDay: d.endDay as DayKey,
    description: d.description.trim(),
    placeholder: { name: d.nftName.trim(), description: d.nftDescription.trim(), image: d.nftImage },
    exclusiveGroup: d.exclusiveGroup,
    offer,
    createdAt: now,
    canceledAt: null,
    revealedAt: null,
    purchases: [],
    sample: false,
  };
}

// ── Words ────────────────────────────────────────────────────────────────────

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "15-Dec-2026 | 12:00 AM": the list's Starts at / Ends at (the panel's date, the Figma's time). */
export function momentWords(ms: number): string {
  const d = new Date(ms);
  const h = d.getHours() % 12 || 12;
  return `${d.getDate()}-${MONTHS[d.getMonth()]}-${d.getFullYear()} | ${String(h).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} ${d.getHours() < 12 ? "AM" : "PM"}`;
}
export const priceWords = (c: Pick<Campaign, "price" | "token">) => `${c.price} ${c.token}`;
/** The utility card's lines (the Figma's three icon rows). */
export function featureLinesOf(c: Campaign): string[] {
  const lines: string[] = [];
  if (c.exclusiveGroup) lines.push("Join Exclusive Group");
  if (c.offer.kind === "discount") lines.push(`${c.offer.pct}% Subscription offer`, `Subscription for ${monthsWords(c.offer.months)}`);
  if (c.offer.kind === "free") lines.push("Free Subscription offer", `Subscription for ${monthsWords(c.offer.months)}`);
  return lines;
}
export const todayOf = (now: number): DayKey => dayKey(now);
export const DAY_MS = DAY;
