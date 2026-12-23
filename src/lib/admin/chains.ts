// Super Admin › Blockchain Network › Blockchain Network and Collections (Figma Super Admin V2 ›
// "Blockchaine Netowrk" 2373:17826 and "Collection" 2362:11528).
//
// Prototype only: the networks and collections the Super Admin runs, kept in this browser
// (ideeza:admin:networks, ideeza:admin:collections) on top of the samples below. Nothing reaches the
// creator side, which mints on its two test networks whatever this page says.
//   • The networks are the ones the Figma's own dropdowns offer (Collections' Blockchain Mint, a
//     Campaign's Blockchain Network): Base Sepolia (Testnet) and Amoy Testnet (Polygon) — where the
//     creator side mints today, both Active, with the creator side's chain ids, coins and IDZ contract —
//     and Sepolia, Mumbai Testnet (Polygon), Polygon and Ethereum, Inactive (not used yet; Mumbai is
//     retired). Chain ids are the chains' real ones (the Figma's "#7483" were colour codes).
//   • ERC-20 tokens are the coins a listing may ask for on that network (brief/types.ts
//     TOKENS_BY_NETWORK) with demo contract addresses; the IDEEZA token is IDZ (wallet/idz.ts).
//   • Addresses are made from the name (demoHex), the creator side's way: never a real contract.
//   • Collections: the creator side's own (IDEEZA Creators for every Innovations sample, My IDEEZA
//     Collection for the demo account's, the wallet's test collections), IDEEZA's Part and Component
//     collections, and the six Presell collections a Campaign sells from (the Figma's names).
//
// Relative imports only (node:test loads this).

import { dayKey, type DayKey } from "../blog/date-range";
import type { Network } from "../brief/types";
import { demoHex } from "../wallet/demo-wallet";
import { ledgerOf } from "./market-ledger";
import { EMPTY_PROJECTS, projectsOf } from "./projects";

export const NETWORKS_KEY = "ideeza:admin:networks";
export const COLLECTIONS_KEY = "ideeza:admin:collections";

const addressOf = (seed: string) => `0x${demoHex(`ideeza:admin-demo:${seed}`, 40)}`;
/** "0xCa…bfAD"-style short form: the first six and the last four. */
export const shortAddress = (a: string) => (a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a);
const at = (d: DayKey, hour = 10) => new Date(`${d}T${String(hour).padStart(2, "0")}:00:00`).getTime();

// ── Networks ─────────────────────────────────────────────────────────────────

export type NetworkStatus = "active" | "inactive";
export const NETWORK_STATUSES: readonly NetworkStatus[] = ["active", "inactive"];
export const NETWORK_STATUS_WORD: Record<NetworkStatus, string> = { active: "Active", inactive: "Inactive" };

export type Erc20 = { id: string; name: string; symbol: string; address: string };

export type ChainNetwork = {
  id: string;
  /** Block chain network Name / Chain Name. */
  name: string;
  /** The native coin. */
  symbol: string;
  chainId: number;
  erc721: string;
  erc721Market: string;
  explorer: { name: string; url: string };
  /** Public NFT Price, in the native coin ("0.1"). */
  publicNftPrice: string;
  slug: string;
  /** Active Chain Name. */
  activeChain: string;
  tokens: Erc20[];
  exclusiveGroup: boolean;
  status: NetworkStatus;
  createdAt: number;
  /** The creator side's own network when it is one of the two it mints on. */
  creatorNetwork: Network | null;
  sample: boolean;
  /** When the admin had it Inactive: [from, until], the last one open (null) while it is. */
  offs?: OffTime[];
};
/** A time something was held: from, and until when (null = still). */
export type OffTime = [number, number | null];
export const inOffTime = (offs: readonly OffTime[] | undefined, at: number) => !!offs?.some(([from, to]) => at >= from && (to === null || at < to));

const tokensFor = (net: string, list: readonly [string, string][]): Erc20[] =>
  list.map(([name, symbol]) => ({ id: `${net}:${symbol}`, name, symbol, address: addressOf(`${net}:erc20:${symbol}`) }));

const STABLES: readonly [string, string][] = [
  ["Wrapped Ether", "WETH"],
  ["USD Coin", "USDC"],
  ["Tether USD", "USDT"],
];

function sampleNetwork(n: Omit<ChainNetwork, "erc721" | "erc721Market" | "sample" | "tokens"> & { tokens: readonly [string, string][] }): ChainNetwork {
  return {
    ...n,
    erc721: addressOf(`${n.id}:erc721`),
    erc721Market: addressOf(`${n.id}:erc721-marketplace`),
    tokens: tokensFor(n.id, n.tokens),
    sample: true,
  };
}

export const SAMPLE_NETWORKS: readonly ChainNetwork[] = [
  sampleNetwork({
    id: "base-sepolia",
    name: "Base Sepolia (Testnet)",
    symbol: "ETH",
    chainId: 84532,
    explorer: { name: "Basescan", url: "https://sepolia.basescan.org" },
    publicNftPrice: "0.1",
    slug: "base-sepolia",
    activeChain: "base-sepolia-testnet",
    tokens: STABLES,
    exclusiveGroup: true,
    status: "active",
    createdAt: at("2025-06-02"),
    creatorNetwork: "baseSepolia",
  }),
  sampleNetwork({
    id: "amoy",
    name: "Amoy Testnet (Polygon)",
    symbol: "MATIC",
    chainId: 80002,
    explorer: { name: "Polygonscan Amoy", url: "https://amoy.polygonscan.com" },
    publicNftPrice: "2",
    slug: "polygon-amoy",
    activeChain: "polygon-amoy-testnet",
    tokens: STABLES,
    exclusiveGroup: true,
    status: "active",
    createdAt: at("2025-06-02", 11),
    creatorNetwork: "mumbai",
  }),
  sampleNetwork({
    id: "sepolia",
    name: "Sepolia",
    symbol: "ETH",
    chainId: 11155111,
    explorer: { name: "Etherscan Sepolia", url: "https://sepolia.etherscan.io" },
    publicNftPrice: "0.1",
    slug: "sepolia",
    activeChain: "ethereum-sepolia-testnet",
    tokens: STABLES,
    exclusiveGroup: false,
    status: "inactive",
    createdAt: at("2025-08-18"),
    creatorNetwork: null,
  }),
  sampleNetwork({
    id: "mumbai",
    name: "Mumbai Testnet (Polygon)",
    symbol: "MATIC",
    chainId: 80001,
    explorer: { name: "Polygonscan Mumbai", url: "https://mumbai.polygonscan.com" },
    publicNftPrice: "2",
    slug: "polygon-mumbai",
    activeChain: "polygon-mumbai-testnet",
    tokens: STABLES,
    exclusiveGroup: false,
    status: "inactive",
    createdAt: at("2024-12-16"),
    creatorNetwork: null,
  }),
  sampleNetwork({
    id: "polygon",
    name: "Polygon",
    symbol: "MATIC",
    chainId: 137,
    explorer: { name: "Polygonscan", url: "https://polygonscan.com" },
    publicNftPrice: "2",
    slug: "polygon",
    activeChain: "polygon-mainnet",
    tokens: STABLES,
    exclusiveGroup: false,
    status: "inactive",
    createdAt: at("2025-10-01"),
    creatorNetwork: null,
  }),
  sampleNetwork({
    id: "ethereum",
    name: "Ethereum",
    symbol: "ETH",
    chainId: 1,
    explorer: { name: "Etherscan", url: "https://etherscan.io" },
    publicNftPrice: "0.05",
    slug: "ethereum",
    activeChain: "ethereum-mainnet",
    tokens: STABLES,
    exclusiveGroup: false,
    status: "inactive",
    createdAt: at("2025-10-01", 11),
    creatorNetwork: null,
  }),
];

/** IDEEZA's own token on a network (the details page's "IDEEZA Token" table and its popup). */
export type IdeezaToken = { id: string; name: string; symbol: string; description: string; contract: string; link: string };
/** IDEEZA's coins on a network: the $IDZ Token page's own rows there (tokens.ts coinsOf), none where it has no
 *  coin. */
export function ideezaTokensOf(
  n: ChainNetwork,
  coins: readonly { id: string; name: string; symbol: string; description: string; networkId: string; contract: string }[],
): IdeezaToken[] {
  return coins
    .filter((c) => c.networkId === n.id)
    .map((c) => ({ id: c.id, name: c.name, symbol: c.symbol, description: c.description, contract: c.contract, link: `${n.explorer.url.replace(/\/+$/, "")}/token/${c.contract}` }));
}

export type NetworksStore = { v: 1; saved: Record<string, ChainNetwork>; deleted: string[] };
export const EMPTY_NETWORKS: NetworksStore = { v: 1, saved: {}, deleted: [] };

const isStr = (x: unknown): x is string => typeof x === "string";
function networkOk(x: unknown): x is ChainNetwork {
  if (!x || typeof x !== "object") return false;
  const n = x as ChainNetwork;
  return isStr(n.id) && isStr(n.name) && isStr(n.symbol) && typeof n.chainId === "number" && Array.isArray(n.tokens) && (n.status === "active" || n.status === "inactive");
}
export function networksStoreOf(raw: unknown): NetworksStore {
  if (!raw || typeof raw !== "object") return EMPTY_NETWORKS;
  const r = raw as Partial<NetworksStore>;
  const saved: Record<string, ChainNetwork> = {};
  if (r.saved && typeof r.saved === "object") for (const [k, v] of Object.entries(r.saved)) if (networkOk(v)) saved[k] = v;
  return { v: 1, saved, deleted: Array.isArray(r.deleted) ? r.deleted.filter(isStr) : [] };
}

/** Every network: the samples as the admin left them, then the ones added, newest first. */
export function networksOf(s: NetworksStore): ChainNetwork[] {
  const gone = new Set(s.deleted);
  const samples = SAMPLE_NETWORKS.filter((n) => !gone.has(n.id)).map((n) => s.saved[n.id] ?? n);
  const added = Object.values(s.saved)
    .filter((n) => !SAMPLE_NETWORKS.some((x) => x.id === n.id) && !gone.has(n.id))
    .sort((a, b) => b.createdAt - a.createdAt);
  return [...added, ...samples];
}
export const networkById = (rows: readonly ChainNetwork[], id: string) => rows.find((n) => n.id === id) ?? null;
export const withNetwork = (s: NetworksStore, n: ChainNetwork): NetworksStore => ({ ...s, saved: { ...s.saved, [n.id]: n } });
export const withoutNetwork = (s: NetworksStore, id: string): NetworksStore => {
  const saved = { ...s.saved };
  delete saved[id];
  return { ...s, saved, deleted: SAMPLE_NETWORKS.some((n) => n.id === id) ? [...s.deleted, id] : s.deleted };
};
/** Make a network Active or Inactive from `now` on. */
export function withNetworkStatus(s: NetworksStore, n: ChainNetwork, status: NetworkStatus, now: number = Date.now()): NetworksStore {
  if (status === n.status) return withNetwork(s, n);
  const past = (n.offs ?? []).map(([from, to]): OffTime => [from, to ?? now]);
  return withNetwork(s, { ...n, status, offs: status === "inactive" ? [...past, [now, null]] : past });
}
/** The one reason anything that acts on a network is held: it is Inactive (or gone); null when it can act. */
export function networkHoldOf(rows: readonly ChainNetwork[], id: string): string | null {
  const n = networkById(rows, id);
  if (!n) return "Its blockchain isn't on Blockchain Network any more.";
  return n.status === "active" ? null : `${n.name} is inactive on Blockchain Network.`;
}
/** Each network's held times, for what runs on it (an ICO campaign stops selling while its network is off). */
export const offTimesOf = (rows: readonly ChainNetwork[]): Record<string, OffTime[]> =>
  Object.fromEntries(rows.filter((n) => n.offs?.length).map((n) => [n.id, n.offs as OffTime[]]));

// ── The network form (Create / Edit) ─────────────────────────────────────────

export type TokenDraft = { id: string; name: string; symbol: string; address: string };
export type NetworkDraft = {
  name: string;
  symbol: string;
  chainId: string;
  erc721: string;
  erc721Market: string;
  explorerName: string;
  explorerUrl: string;
  publicNftPrice: string;
  slug: string;
  activeChain: string;
  tokens: TokenDraft[];
  exclusiveGroup: boolean;
};
export type NetworkField = Exclude<keyof NetworkDraft, "tokens" | "exclusiveGroup">;
export const blankToken = (n: number): TokenDraft => ({ id: `t${n}`, name: "", symbol: "", address: "" });
export const EMPTY_NETWORK_DRAFT: NetworkDraft = {
  name: "",
  symbol: "",
  chainId: "",
  erc721: "",
  erc721Market: "",
  explorerName: "",
  explorerUrl: "",
  publicNftPrice: "",
  slug: "",
  activeChain: "",
  tokens: [blankToken(1)],
  exclusiveGroup: false,
};
export function draftOfNetwork(n: ChainNetwork): NetworkDraft {
  return {
    name: n.name,
    symbol: n.symbol,
    chainId: String(n.chainId),
    erc721: n.erc721,
    erc721Market: n.erc721Market,
    explorerName: n.explorer.name,
    explorerUrl: n.explorer.url,
    publicNftPrice: n.publicNftPrice,
    slug: n.slug,
    activeChain: n.activeChain,
    tokens: n.tokens.map((t) => ({ ...t })),
    exclusiveGroup: n.exclusiveGroup,
  };
}

export const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type NetworkProblems = Partial<Record<NetworkField, string>> & { tokens?: Record<string, Partial<Record<"name" | "symbol" | "address", string>>> };

/** What stops the network from being saved, field by field (nothing = it can be). `rows` are the
 *  other networks (a chain id and a slug are each one network's). */
export function networkProblemsOf(d: NetworkDraft, rows: readonly ChainNetwork[], editingId: string | null): NetworkProblems {
  const p: NetworkProblems = {};
  const others = rows.filter((n) => n.id !== editingId);
  if (!d.name.trim()) p.name = "Type the network's name.";
  else if (others.some((n) => n.name.trim().toLowerCase() === d.name.trim().toLowerCase())) p.name = "A network has this name already.";
  if (!d.symbol.trim()) p.symbol = "Type its coin's symbol, like ETH.";
  else if (!/^[A-Za-z0-9$]{1,10}$/.test(d.symbol.trim())) p.symbol = "Up to 10 letters or numbers, no spaces.";
  const id = d.chainId.trim().replace(/^#/, "");
  if (!id) p.chainId = "Type the chain id, like 84532.";
  else if (!/^\d{1,12}$/.test(id) || Number(id) < 1) p.chainId = "A chain id is a whole number, like 84532.";
  else if (others.some((n) => n.chainId === Number(id))) p.chainId = "Another network has this chain id.";
  if (!ADDRESS_RE.test(d.erc721.trim())) p.erc721 = "A contract address: 0x and 40 letters or numbers.";
  if (!ADDRESS_RE.test(d.erc721Market.trim())) p.erc721Market = "A contract address: 0x and 40 letters or numbers.";
  if (!d.explorerName.trim()) p.explorerName = "Type the block explorer's name.";
  if (!/^https:\/\/[^\s/]+\.[^\s]+$/.test(d.explorerUrl.trim())) p.explorerUrl = "A web address that starts with https://";
  const price = Number(d.publicNftPrice.trim());
  if (!d.publicNftPrice.trim() || !/^\d+(\.\d{1,6})?$/.test(d.publicNftPrice.trim()) || !(price > 0)) p.publicNftPrice = "A price above 0, like 0.1.";
  const slug = d.slug.trim();
  if (!slug) p.slug = "Type a slug, like base-sepolia.";
  else if (!SLUG_RE.test(slug)) p.slug = "Small letters, numbers and dashes only.";
  else if (others.some((n) => n.slug === slug)) p.slug = "Another network has this slug.";
  if (!d.activeChain.trim()) p.activeChain = "Type the active chain's name.";
  const tokens: NonNullable<NetworkProblems["tokens"]> = {};
  const symbols = new Set<string>();
  for (const t of d.tokens) {
    const tp: Partial<Record<"name" | "symbol" | "address", string>> = {};
    if (!t.name.trim()) tp.name = "Type the token's name.";
    const sym = t.symbol.trim().toUpperCase();
    if (!sym) tp.symbol = "Type its symbol.";
    else if (symbols.has(sym)) tp.symbol = "Two tokens have this symbol.";
    symbols.add(sym);
    if (!ADDRESS_RE.test(t.address.trim())) tp.address = "0x and 40 letters or numbers.";
    if (Object.keys(tp).length) tokens[t.id] = tp;
  }
  if (Object.keys(tokens).length) p.tokens = tokens;
  return p;
}
export const hasProblems = (p: NetworkProblems) => Object.keys(p).length > 0;

/** The network a filled form makes (a new one, or `prev` changed). */
export function networkOfDraft(d: NetworkDraft, prev: ChainNetwork | null, now: number): ChainNetwork {
  const slug = d.slug.trim();
  const id = prev?.id ?? `net-${slug}-${now.toString(36)}`;
  return {
    id,
    name: d.name.trim(),
    symbol: d.symbol.trim().toUpperCase(),
    chainId: Number(d.chainId.trim().replace(/^#/, "")),
    erc721: d.erc721.trim(),
    erc721Market: d.erc721Market.trim(),
    explorer: { name: d.explorerName.trim(), url: d.explorerUrl.trim().replace(/\/+$/, "") },
    publicNftPrice: d.publicNftPrice.trim(),
    slug,
    activeChain: d.activeChain.trim(),
    tokens: d.tokens.map((t) => ({ id: t.id.includes(":") ? t.id : `${id}:${t.symbol.trim().toUpperCase()}`, name: t.name.trim(), symbol: t.symbol.trim().toUpperCase(), address: t.address.trim() })),
    exclusiveGroup: d.exclusiveGroup,
    status: prev?.status ?? "active",
    createdAt: prev?.createdAt ?? now,
    creatorNetwork: prev?.creatorNetwork ?? null,
    sample: prev?.sample ?? false,
    ...(prev?.offs ? { offs: prev.offs } : {}),
  };
}

// ── Collections ──────────────────────────────────────────────────────────────

export type CollectionType = "project" | "part" | "component" | "presell";
export const COLLECTION_TYPES: readonly CollectionType[] = ["project", "part", "component", "presell"];
export const COLLECTION_TYPE_WORD: Record<CollectionType, string> = { project: "Project", part: "Part", component: "Component", presell: "Presell" };

export type AdminCollection = {
  id: string;
  name: string;
  networkId: string;
  type: CollectionType;
  description: string;
  /** Pictures: the samples' are files of the site; an added one's are pictures the admin chose. */
  images: string[];
  address: string;
  createdAt: number;
  sample: boolean;
};

function sampleCollection(c: Omit<AdminCollection, "address" | "sample" | "createdAt"> & { on: DayKey }): AdminCollection {
  const { on, ...rest } = c;
  return { ...rest, address: addressOf(`collection:${c.id}`), createdAt: at(on), sample: true };
}

/** The names every Presell collection keeps (Campaign reads them). */
export const SAMPLE_COLLECTIONS: readonly AdminCollection[] = [
  sampleCollection({
    id: "ideeza-creators",
    name: "IDEEZA Creators",
    networkId: "base-sepolia",
    type: "project",
    description: "Every project the creators shared on Innovations and minted: their Main NFTs and their Physical and Virtual copies.",
    images: ["/innovations/hexapod-walking-robot.png", "/innovations/e-ink-smartwatch.png"],
    on: "2025-06-03",
  }),
  sampleCollection({
    id: "my-ideeza-collection",
    name: "My IDEEZA Collection",
    networkId: "base-sepolia",
    type: "project",
    description: "The collection a new account mints into until it makes its own.",
    images: ["/images/browse-project/smart-plant.png"],
    on: "2025-06-03",
  }),
  sampleCollection({
    id: "test-collection-v2",
    name: "Test Collection for V2",
    networkId: "base-sepolia",
    type: "project",
    description: "A test collection for the second version of minting.",
    images: [],
    on: "2025-09-12",
  }),
  sampleCollection({
    id: "test-base-sepolia-18-01",
    name: "Test Base Sepolia Collection 18-01 001",
    networkId: "base-sepolia",
    type: "project",
    description: "A test collection on Base Sepolia.",
    images: [],
    on: "2026-01-18",
  }),
  sampleCollection({ id: "test-collection-amoy", name: "Test Collection", networkId: "amoy", type: "project", description: "A test collection on Amoy.", images: [], on: "2025-07-02" }),
  sampleCollection({
    id: "new-version-amoy",
    name: "New Version Collection",
    networkId: "amoy",
    type: "project",
    description: "A test collection for the new minting flow on Amoy.",
    images: [],
    on: "2026-02-20",
  }),
  sampleCollection({
    id: "premium-parts",
    name: "IDEEZA Premium Parts",
    networkId: "base-sepolia",
    type: "part",
    description: "Parts IDEEZA sells in the parts library, one NFT for each part design.",
    images: ["/innovations/65w-gan-charger-board.png"],
    on: "2025-11-04",
  }),
  sampleCollection({
    id: "agile-modules",
    name: "IDEEZA Agile Modules",
    networkId: "base-sepolia",
    type: "component",
    description: "Ready-made modules creators drop into a board, one NFT for each module design.",
    images: ["/innovations/usb-c-power-meter.png"],
    on: "2025-11-04",
  }),
  sampleCollection({
    id: "smart-watch-series",
    name: "Smart Watch Series NFTs",
    networkId: "base-sepolia",
    type: "presell",
    description: "IDEEZA's own smart watches, sold as Utility NFTs before they are made.",
    images: ["/innovations/e-ink-smartwatch.png", "/innovations/heart-rate-fitness-band.png"],
    on: "2026-03-02",
  }),
  sampleCollection({
    id: "electric-bike-v1",
    name: "Electric Bike V1 Utility NFTs",
    networkId: "base-sepolia",
    type: "presell",
    description: "The parts of IDEEZA's first electric bike, each its own Utility NFT.",
    images: ["/innovations/self-balancing-two-wheeler.png"],
    on: "2026-04-14",
  }),
  sampleCollection({
    id: "ai-home-devices",
    name: "AI Home Devices Collection",
    networkId: "amoy",
    type: "presell",
    description: "IDEEZA's smart home devices: a speaker, a hub, sensors and a thermostat.",
    images: ["/innovations/door-window-contact-sensor.png", "/innovations/desk-occupancy-tracker.jpg"],
    on: "2026-05-20",
  }),
  sampleCollection({
    id: "iot-devices",
    name: "IoT Devices Utility NFTs",
    networkId: "base-sepolia",
    type: "presell",
    description: "Field sensors and gateways for farms and buildings.",
    images: ["/innovations/soil-moisture-mesh-network.png", "/innovations/lora-weather-station.png"],
    on: "2026-06-08",
  }),
  sampleCollection({
    id: "green-energy",
    name: "Green Energy Hardware NFTs",
    networkId: "amoy",
    type: "presell",
    description: "Solar, battery and charging boards for homes.",
    images: ["/innovations/solar-mppt-controller.png", "/innovations/18650-battery-balancer.jpg"],
    on: "2026-06-30",
  }),
  sampleCollection({
    id: "robotics-kits",
    name: "Robotics Kits Utility NFTs",
    networkId: "base-sepolia",
    type: "presell",
    description: "Robot kits to build at home or in class.",
    images: ["/innovations/line-following-micro-rover.png", "/innovations/robotic-arm-with-haptics.png"],
    on: "2026-04-02",
  }),
];

export type CollectionsStore = { v: 1; saved: Record<string, AdminCollection>; deleted: string[] };
export const EMPTY_COLLECTIONS: CollectionsStore = { v: 1, saved: {}, deleted: [] };

function collectionOk(x: unknown): x is AdminCollection {
  if (!x || typeof x !== "object") return false;
  const c = x as AdminCollection;
  return isStr(c.id) && isStr(c.name) && isStr(c.networkId) && COLLECTION_TYPES.includes(c.type) && Array.isArray(c.images) && isStr(c.address);
}
export function collectionsStoreOf(raw: unknown): CollectionsStore {
  if (!raw || typeof raw !== "object") return EMPTY_COLLECTIONS;
  const r = raw as Partial<CollectionsStore>;
  const saved: Record<string, AdminCollection> = {};
  if (r.saved && typeof r.saved === "object") for (const [k, v] of Object.entries(r.saved)) if (collectionOk(v)) saved[k] = v;
  return { v: 1, saved, deleted: Array.isArray(r.deleted) ? r.deleted.filter(isStr) : [] };
}
export function collectionsOf(s: CollectionsStore): AdminCollection[] {
  const gone = new Set(s.deleted);
  const samples = SAMPLE_COLLECTIONS.filter((c) => !gone.has(c.id)).map((c) => s.saved[c.id] ?? c);
  const added = Object.values(s.saved)
    .filter((c) => !SAMPLE_COLLECTIONS.some((x) => x.id === c.id) && !gone.has(c.id))
    .sort((a, b) => b.createdAt - a.createdAt);
  return [...added, ...samples];
}
export const collectionById = (rows: readonly AdminCollection[], id: string) => rows.find((c) => c.id === id) ?? null;
export const withCollection = (s: CollectionsStore, c: AdminCollection): CollectionsStore => ({ ...s, saved: { ...s.saved, [c.id]: c } });
export const withoutCollection = (s: CollectionsStore, id: string): CollectionsStore => {
  const saved = { ...s.saved };
  delete saved[id];
  return { ...s, saved, deleted: SAMPLE_COLLECTIONS.some((c) => c.id === id) ? [...s.deleted, id] : s.deleted };
};

/** The id of the collection a sample project prints (its first name; a rename keeps the id). */
export const collectionIdOfName = (name: string) => SAMPLE_COLLECTIONS.find((c) => c.name === name)?.id ?? null;
/** The network a sample project prints, by its first name. */
const networkIdOfName = (name: string) => SAMPLE_NETWORKS.find((n) => n.name === name)?.id ?? null;

/** A project's collection and network as they are called now. */
export function chainNamesOf(
  chain: { collection: string; network: string },
  collections: readonly AdminCollection[] | null,
  networks: readonly ChainNetwork[] | null,
): { collection: string; network: string } {
  const c = collectionIdOfName(chain.collection);
  const n = networkIdOfName(chain.network);
  return {
    collection: (c && collections && collectionById(collections, c)?.name) || chain.collection,
    network: (n && networks && networkById(networks, n)?.name) || chain.network,
  };
}

/** How many of the creators' minted projects a collection holds, by the collection's id: Users › Projects &
 *  Products', and the other creators' projects on the Marketplace. */
const PROJECT_COUNTS = new Map<string, Map<string, number>>();
export function projectCountsOf(today: DayKey): Map<string, number> {
  const hit = PROJECT_COUNTS.get(today);
  if (hit) return hit;
  const counts = new Map<string, number>();
  const add = (id: string | null) => {
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  };
  for (const p of projectsOf(EMPTY_PROJECTS, today)) if (p.chain) add(collectionIdOfName(p.chain.collection));
  const seen = new Set<string>();
  for (const l of ledgerOf(today).listings) {
    const k = `${l.collectionId}|${l.id.split(":")[0]}`;
    if (l.real || !(l.minted || l.sold > 0) || seen.has(k)) continue;
    seen.add(k);
    add(l.collectionId);
  }
  if (PROJECT_COUNTS.size > 5) PROJECT_COUNTS.clear();
  PROJECT_COUNTS.set(today, counts);
  return counts;
}

/** What a collection holds: creators' minted projects, Utility Projects, campaigns. */
export type Holdings = { projects: number; utility: number; campaigns: number };
export const holdsAnything = (h: Holdings) => h.projects + h.utility + h.campaigns > 0;
export function holdingsWords(h: Holdings): string {
  const parts: string[] = [];
  if (h.projects) parts.push(`${h.projects} minted ${h.projects === 1 ? "project" : "projects"}`);
  if (h.utility) parts.push(`${h.utility} Utility ${h.utility === 1 ? "Project" : "Projects"}`);
  if (h.campaigns) parts.push(`${h.campaigns} ${h.campaigns === 1 ? "campaign" : "campaigns"}`);
  return parts.join(", ");
}

// ── The collection form (Add New / Edit) ─────────────────────────────────────

export const COLLECTION_IMAGES_MAX = 6;
export const COLLECTION_IMAGE_TYPES = ["image/jpeg", "image/png"] as const;
export const COLLECTION_DESCRIPTION_MAX = 500;
export type CollectionDraft = { name: string; networkId: string; type: CollectionType | ""; description: string; images: string[] };
export const EMPTY_COLLECTION_DRAFT: CollectionDraft = { name: "", networkId: "", type: "", description: "", images: [] };
export const draftOfCollection = (c: AdminCollection): CollectionDraft => ({ name: c.name, networkId: c.networkId, type: c.type, description: c.description, images: [...c.images] });

export type CollectionProblems = Partial<Record<"name" | "networkId" | "type" | "description", string>>;
export function collectionProblemsOf(d: CollectionDraft, rows: readonly AdminCollection[], editingId: string | null): CollectionProblems {
  const p: CollectionProblems = {};
  const name = d.name.trim();
  if (!name) p.name = "Type the collection's name.";
  else if (rows.some((c) => c.id !== editingId && c.name.trim().toLowerCase() === name.toLowerCase())) p.name = "A collection has this name already.";
  if (!d.networkId) p.networkId = "Choose the blockchain it mints on.";
  if (!d.type) p.type = "Choose the collection type.";
  if (d.description.length > COLLECTION_DESCRIPTION_MAX) p.description = `Up to ${COLLECTION_DESCRIPTION_MAX} characters.`;
  return p;
}
export function collectionOfDraft(d: CollectionDraft, prev: AdminCollection | null, now: number): AdminCollection {
  const id = prev?.id ?? `col-${now.toString(36)}`;
  return {
    id,
    name: d.name.trim(),
    networkId: d.networkId,
    type: (d.type || "project") as CollectionType,
    description: d.description.trim(),
    images: d.images.slice(0, COLLECTION_IMAGES_MAX),
    address: prev?.address ?? addressOf(`collection:${id}`),
    createdAt: prev?.createdAt ?? now,
    sample: prev?.sample ?? false,
  };
}

// ── Words ────────────────────────────────────────────────────────────────────

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2 Jun 2025", the details page's Created at. */
export function createdWords(ms: number): string {
  const d = new Date(ms);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
export const createdDayOf = (ms: number): DayKey => dayKey(ms);
/** "0.1 ETH", the Public NFT price with its coin. */
export const nftPriceWords = (n: Pick<ChainNetwork, "publicNftPrice" | "symbol">) => `${n.publicNftPrice} ${n.symbol}`;
