// Tokens › Private Sale: IDZ sold outside the ICO, to one person at an agreed price (Figma Super Admin V2 ›
// Private Sale 186:34709).
//
// Prototype only. A private sale is typed in by the admin (Input Private Sale: who, their wallet, how many
// IDZ, what they paid in which coin, the signed agreement). Its tokens are released to the wallet by the
// admin (Approve Token), all at once or in parts: Remaining is what is still to release, and the sale is
// Approved once nothing remains. Every token comes from the Private Sale share of the supply.
// Every investor on Investor › Contact who bought IDZ beside their shares is here with their own numbers and
// discount, as that page has them now (one edited, added or deleted there changes here; a sale whose tokens
// went out stays, for at least what went out). The samples also have eight buyers of larger amounts.
// A release goes out on IDEEZA's network of the day: Mumbai until 2 Jun 2025, Base Sepolia since.
//
// Relative imports only (node:test loads this).

import { addDays, type DayKey } from "../blog/date-range";
import { mix, personOf } from "./income";
import { EMPTY_CONTACTS, sampleRecordsOf, type ContactRecord, type InvestorContactsStore } from "./investor-contacts";
import { addressOf, allocationOf, IDZ_PRICE, momentOn, txOf, USD_RATES } from "./tokens";

/** The coins a private sale is paid in (Value): Bitcoin, Ethereum, Tether and USD Coin. */
export const SALE_COINS: readonly { symbol: string; name: string }[] = [
  { symbol: "BTC", name: "Bitcoin" },
  { symbol: "ETH", name: "Ethereum" },
  { symbol: "USDT", name: "Tether" },
  { symbol: "USDC", name: "USD Coin" },
];
export const coinNameOf = (symbol: string) => SALE_COINS.find((c) => c.symbol === symbol)?.name ?? symbol;

export type Release = { id: string; amount: number; tx: string; at: number; /** The network it was sent on. */ networkId?: string };
/** The network IDEEZA sends IDZ on, on a day: Base Sepolia and its coin came on 2 Jun 2025. */
export const sendNetworkOn = (day: DayKey) => (day < "2025-06-02" ? "mumbai" : "base-sepolia");
export type SaleFile = { name: string; size: number; type: string; dataUrl: string | null };

export type PrivateSale = {
  id: string;
  name: string;
  email: string;
  phone: string;
  wallet: string;
  /** Token Amount: the IDZ agreed. */
  tokens: number;
  /** Value: what they paid, in which coin. */
  coin: string;
  paid: number;
  /** The signed agreement (Attachment). */
  file: SaleFile | null;
  releases: Release[];
  /** The investor on Investor › Contact this sale belongs to, if any. */
  investorId: string | null;
  createdAt: number;
  sample: boolean;
  /** Edited on this page: its own numbers stand, whatever Investor › Contact says after. */
  edited?: boolean;
};

export const PRIVATE_ALLOCATION = allocationOf("private");

const sampleFile = (name: string, seed: string): SaleFile => ({ name, size: 180_000 + Math.floor(mix(seed.length, 3) * 240_000), type: "application/pdf", dataUrl: null });

/** What an investor's record on Investor › Contact says of their IDZ. */
function factsOf(r: ContactRecord): Pick<PrivateSale, "name" | "email" | "phone" | "tokens" | "coin" | "paid"> {
  const tokens = r.crypto?.tokens ?? 0;
  return { name: r.name, email: r.email, phone: r.phone, tokens, coin: "USDT", paid: Math.round(tokens * IDZ_PRICE * (1 - (r.crypto?.discount ?? 0) / 100) * 100) / 100 };
}

function investorSale(r: ContactRecord, today: DayKey, sample: boolean): PrivateSale {
  const on = r.holders.reduce((d, h) => (h.on < d ? h.on : d), r.holders[0]?.on ?? today);
  const releaseOn = addDays(on, 30);
  const id = `ps-${r.id}`;
  return {
    id,
    ...factsOf(r),
    wallet: addressOf(`investor:${r.id}`),
    file: sampleFile("IDZ token purchase agreement.pdf", id),
    // A sample's was released a month later; one added since waits for the admin.
    releases:
      sample && releaseOn <= today
        ? [{ id: `${id}-r1`, amount: r.crypto!.tokens, tx: txOf(`${id}:r1`), at: momentOn(releaseOn, 11), networkId: sendNetworkOn(releaseOn) }]
        : [],
    investorId: r.id,
    createdAt: momentOn(on, 15),
    sample,
  };
}

/** The investors' IDZ, bought on the day their money came in. */
function investorSales(today: DayKey, contacts: InvestorContactsStore): PrivateSale[] {
  const gone = new Set(contacts.deleted);
  const out: PrivateSale[] = [];
  const samples = sampleRecordsOf(today);
  for (const r of samples) {
    const now = gone.has(r.id) ? null : (contacts.edited[r.id] ?? r);
    const x = r.crypto ? investorSale(r, today, true) : now?.crypto ? investorSale(now, today, false) : null;
    if (!x) continue;
    if (now?.crypto) out.push(withFacts(x, now));
    else if (x.releases.length) out.push({ ...x, tokens: releasedOf(x) });
  }
  for (const r of contacts.added) if (r.crypto && !gone.has(r.id)) out.push(investorSale(r, today, false));
  return out;
}
/** A sale with its investor's numbers, never fewer tokens than already went out. */
function withFacts(x: PrivateSale, r: ContactRecord): PrivateSale {
  const f = factsOf(r);
  return { ...x, ...f, tokens: Math.max(f.tokens, releasedOf(x)) };
}

/** Eight larger private buyers (sample people), paid in different coins; some still being released. */
const BUYERS: readonly { person: number; on: DayKey; tokens: number; coin: string; off: number; releasedParts: number; parts: number }[] = [
  { person: 81_001, on: "2025-02-10", tokens: 2_000_000, coin: "USDT", off: 30, releasedParts: 4, parts: 4 },
  { person: 81_002, on: "2025-03-18", tokens: 750_000, coin: "ETH", off: 25, releasedParts: 3, parts: 3 },
  { person: 81_003, on: "2025-07-05", tokens: 1_200_000, coin: "BTC", off: 25, releasedParts: 4, parts: 4 },
  { person: 81_004, on: "2025-11-21", tokens: 500_000, coin: "USDC", off: 20, releasedParts: 2, parts: 4 },
  { person: 81_005, on: "2026-03-02", tokens: 300_000, coin: "ETH", off: 20, releasedParts: 1, parts: 3 },
  { person: 81_006, on: "2026-08-14", tokens: 1_000_000, coin: "USDT", off: 20, releasedParts: 1, parts: 4 },
  { person: 81_007, on: "2026-11-27", tokens: 250_000, coin: "USDC", off: 15, releasedParts: 0, parts: 2 },
  { person: 81_008, on: "2026-12-16", tokens: 400_000, coin: "BTC", off: 15, releasedParts: 0, parts: 4 },
];

function buyerSales(today: DayKey): PrivateSale[] {
  return BUYERS.filter((b) => b.on <= today).map((b) => {
    const p = personOf(b.person);
    const id = `ps-${b.person}`;
    const usd = b.tokens * IDZ_PRICE * (1 - b.off / 100);
    const rate = USD_RATES[b.coin] ?? 1;
    const paid = Math.round((usd / rate) * (rate > 100 ? 1e6 : 100)) / (rate > 100 ? 1e6 : 100);
    const part = Math.floor(b.tokens / b.parts);
    const releases: Release[] = [];
    for (let i = 0; i < b.releasedParts; i++) {
      const on = addDays(b.on, 30 + i * 90);
      if (on > today) break;
      releases.push({ id: `${id}-r${i + 1}`, amount: i === b.parts - 1 ? b.tokens - part * i : part, tx: txOf(`${id}:r${i + 1}`), at: momentOn(on, 11), networkId: sendNetworkOn(on) });
    }
    return {
      id,
      name: p.name,
      email: p.email,
      phone: phoneOfPerson(b.person, p.countryCode),
      wallet: addressOf(`person:${b.person}`),
      tokens: b.tokens,
      coin: b.coin,
      paid,
      file: sampleFile("Private sale agreement.pdf", id),
      releases,
      investorId: null,
      createdAt: momentOn(b.on, 14),
      sample: true,
    };
  });
}

const CALLING: Record<string, string> = { BD: "+880", US: "+1", GB: "+44", DE: "+49", IN: "+91", AE: "+971", SG: "+65", AU: "+61", CA: "+1", FR: "+33", JP: "+81", NL: "+31", SE: "+46", BR: "+55", NG: "+234", KE: "+254" };
/** A sample phone number that rings nowhere: the country's code, then 555 and four digits. */
function phoneOfPerson(person: number, country: string): string {
  return `${CALLING[country] ?? "+1"} 555 ${String(1000 + Math.floor(mix(person, 41) * 8999))}`;
}

export const sampleSalesOf = (today: DayKey, contacts: InvestorContactsStore = EMPTY_CONTACTS): PrivateSale[] => [...investorSales(today, contacts), ...buyerSales(today)];

// ── The admin's record ─────────────────────────────────────────────────────────

export type SaleStore = { v: 1; saved: Record<string, PrivateSale>; deleted: string[] };
export const SALE_KEY = "ideeza:admin:tokens:private-sale";
export const EMPTY_SALES: SaleStore = { v: 1, saved: {}, deleted: [] };

const isStr = (x: unknown): x is string => typeof x === "string";
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const isDict = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

function fileIn(x: unknown): SaleFile | null {
  return isDict(x) && isStr(x.name) && isNum(x.size) && isStr(x.type) && (x.dataUrl === null || isStr(x.dataUrl)) ? (x as SaleFile) : null;
}
function saleIn(x: unknown): PrivateSale | null {
  if (!isDict(x)) return null;
  const ok =
    isStr(x.id) && isStr(x.name) && isStr(x.email) && isStr(x.phone) && isStr(x.wallet) && isNum(x.tokens) && isStr(x.coin) && isNum(x.paid) &&
    Array.isArray(x.releases) && (x.investorId === null || isStr(x.investorId)) && isNum(x.createdAt);
  if (!ok) return null;
  const releases = (x.releases as unknown[]).filter((r): r is Release => isDict(r) && isStr(r.id) && isNum(r.amount) && r.amount > 0 && isStr(r.tx) && isNum(r.at));
  return { ...(x as PrivateSale), file: fileIn(x.file), releases, sample: x.sample === true };
}

export function saleStoreOf(raw: unknown): SaleStore {
  if (!isDict(raw) || raw.v !== 1) return EMPTY_SALES;
  const saved: Record<string, PrivateSale> = {};
  if (isDict(raw.saved)) for (const [k, v] of Object.entries(raw.saved)) {
    const s = saleIn(v);
    if (s && s.id === k) saved[k] = s;
  }
  return { v: 1, saved, deleted: Array.isArray(raw.deleted) ? raw.deleted.filter(isStr) : [] };
}

/** Every private sale, newest first. */
export function salesOf(s: SaleStore, today: DayKey, contacts: InvestorContactsStore = EMPTY_CONTACTS): PrivateSale[] {
  const gone = new Set(s.deleted);
  const samples = sampleSalesOf(today, contacts);
  const rows = samples
    .filter((x) => !gone.has(x.id))
    .map((x) => {
      const kept = s.saved[x.id];
      if (!kept) return x;
      // Tokens approved here keep the investor's own numbers in step with Investor › Contact.
      if (!x.investorId || kept.edited) return kept;
      return { ...kept, name: x.name, email: x.email, phone: x.phone, coin: x.coin, paid: x.paid, tokens: Math.max(x.tokens, releasedOf(kept)) };
    });
  // One that left Investor › Contact stays only while tokens went out to it.
  const added = Object.values(s.saved).filter((x) => !samples.some((y) => y.id === x.id) && !gone.has(x.id) && (!x.investorId || x.edited || releasedOf(x) > 0));
  return [...rows, ...added].sort((a, b) => b.createdAt - a.createdAt);
}

export const releasedOf = (x: PrivateSale) => x.releases.reduce((n, r) => n + r.amount, 0);
export const remainingOf = (x: PrivateSale) => x.tokens - releasedOf(x);
export type SaleStatus = "pending" | "approved";
export const saleStatusOf = (x: PrivateSale): SaleStatus => (remainingOf(x) === 0 ? "approved" : "pending");
export const SALE_STATUS_WORD: Record<SaleStatus, string> = { pending: "Pending", approved: "Approved" };
/** What they paid, in dollars at the demo rates. */
export const usdPaidOf = (x: PrivateSale) => x.paid * (USD_RATES[x.coin] ?? 0);

/** Available Token: the Private Sale share of the supply not yet promised to a sale. */
export function availableOf(rows: readonly PrivateSale[], editingId: string | null = null): number {
  return PRIVATE_ALLOCATION - rows.filter((x) => x.id !== editingId).reduce((n, x) => n + x.tokens, 0);
}

export const withSale = (s: SaleStore, x: PrivateSale): SaleStore => ({ ...s, saved: { ...s.saved, [x.id]: x } });
export const withoutSale = (s: SaleStore, id: string): SaleStore => ({ ...s, deleted: [...new Set([...s.deleted, id])] });
/** Where Approve sends from now: the network IDEEZA's private sales release on. */
export const RELEASE_NETWORK = "base-sepolia";
export const releasedSale = (x: PrivateSale, amount: number, now: number): PrivateSale => ({
  ...x,
  releases: [...x.releases, { id: `${x.id}-r${x.releases.length + 1}-${now}`, amount, tx: txOf(`${x.id}:release:${now}`), at: now, networkId: RELEASE_NETWORK }],
});

// ── The Input Private Sale form ─────────────────────────────────────────────────

export type SaleDraft = { name: string; email: string; phone: string; wallet: string; tokens: string; coin: string; paid: string; file: SaleFile | null };
export const EMPTY_SALE_DRAFT: SaleDraft = { name: "", email: "", phone: "", wallet: "", tokens: "", coin: "", paid: "", file: null };
export type SaleProblems = Partial<Record<keyof SaleDraft, string>>;
export const SALE_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"] as const;
export const SALE_FILE_MAX = 10 * 1024 * 1024;

export const draftOfSale = (x: PrivateSale): SaleDraft => ({ name: x.name, email: x.email, phone: x.phone, wallet: x.wallet, tokens: String(x.tokens), coin: x.coin, paid: String(x.paid), file: x.file });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function saleProblemsOf(d: SaleDraft, rows: readonly PrivateSale[], editing: PrivateSale | null): SaleProblems {
  const e: SaleProblems = {};
  if (!d.name.trim()) e.name = "Type the buyer's name.";
  else if (d.name.trim().length > 80) e.name = "Up to 80 letters.";
  if (!d.email.trim()) e.email = "Type their email address.";
  else if (!EMAIL_RE.test(d.email.trim())) e.email = "An email address like name@example.com.";
  const phone = d.phone.replace(/[\s-]/g, "");
  if (!phone) e.phone = "Type their phone number.";
  else if (!/^\+?\d{7,15}$/.test(phone)) e.phone = "A phone number with the country code, like +880 1712 345678.";
  if (!d.wallet.trim()) e.wallet = "Type the wallet the tokens go to.";
  else if (!/^0x[0-9a-fA-F]{40}$/.test(d.wallet.trim())) e.wallet = "A wallet address: 0x and 40 letters or numbers.";
  const t = d.tokens.replace(/,/g, "").trim();
  if (!t) e.tokens = "Type how many IDZ they bought.";
  else if (!/^\d+$/.test(t) || Number(t) <= 0) e.tokens = "A whole number of tokens above 0.";
  else {
    const room = availableOf(rows, editing?.id ?? null);
    if (Number(t) > room) e.tokens = `The Private Sale share has ${room.toLocaleString("en-US")} left.`;
    else if (editing && Number(t) < releasedOf(editing)) e.tokens = `${releasedOf(editing).toLocaleString("en-US")} are released already. Type that or more.`;
  }
  if (!d.coin) e.coin = "Pick the coin they paid in.";
  const p = d.paid.replace(/,/g, "").trim();
  if (!p) e.paid = "Type what they paid.";
  else if (!/^\d+(\.\d{1,8})?$/.test(p) || Number(p) <= 0) e.paid = "An amount above 0.";
  if (!d.file) e.file = "Attach the signed agreement.";
  return e;
}

export function saleOfDraft(d: SaleDraft, prev: PrivateSale | null, now: number): PrivateSale {
  return {
    id: prev?.id ?? `ps-${Math.floor(now / 1000).toString(36)}`,
    name: d.name.trim(),
    email: d.email.trim(),
    phone: d.phone.trim(),
    wallet: d.wallet.trim(),
    tokens: Number(d.tokens.replace(/,/g, "").trim()),
    coin: d.coin,
    paid: Number(d.paid.replace(/,/g, "").trim()),
    file: d.file,
    releases: prev?.releases ?? [],
    investorId: prev?.investorId ?? null,
    createdAt: prev?.createdAt ?? now,
    sample: prev?.sample ?? false,
    ...(prev?.investorId ? { edited: true } : {}),
  };
}

/** Why a sale can't be deleted, or null: tokens already went to its wallet. */
export const saleDeleteHoldOf = (x: PrivateSale): string | null => (releasedOf(x) > 0 ? "Tokens were released to this wallet. A sale with releases stays on the list." : null);
