// Investor › Contact (Figma Super Admin V2 › Updated Contact, 14618:48630).
//
// The contact list of IDEEZA's investors: each one's general details (type, email, phone, country, city,
// who found them and the fee paid), their investment split between its holders (each holder's ID number,
// address, round, type of share, amount, shares and ownership), an IDZ token investment beside it, and
// their documents. The admin adds investors, edits them and deletes them.
//
// Prototype only. The samples are the same people as Investor › Analytics (investors-data.ts
// INVESTOR_SEEDS): each invested once, on their day, a part of that day's money at the open round's
// price, and that one investment is split between their holders here, so a contact's shares, amount and
// ownership are Analytics' figures for them. Two of them sold every share later (Closed). Holders, phones,
// cities, finders, tokens and files are sample details (example.com emails, numbers that ring nowhere);
// a sample file has a name and a size but nothing in it. What the admin adds, changes and deletes is kept
// in this browser (ideeza:admin:investors) over the samples.
//
// Fixed from the Figma (owner 2026-12-18; the decisions are in HANDOFF):
// - The investors are sample people, never the Figma's real venture firms (Sequoia Capital, Accel and
//   the rest), and each one is on the list once (it listed Sequoia Capital twice).
// - Rounds are IDEEZA's own: Pre-seed, Seed and Series A have run; Series B and the IPO haven't opened,
//   so nobody holds them (the Figma's rows held Series C and "Series A & B").
// - Shares and ownership are worked out from the amount and the round's price, never typed (the
//   Figma's fields asked for both, so a row could say 200 shares for $18.5M and 14.40% of the company);
//   an ownership is a real part of every share issued, so a sample investor holds a small one.
// - A holder's investment has its day (the Figma's details showed "Investment Round Date" that its form
//   never asked for), which must fall inside the round.
// - Investor type has no "All" (an investor is one type); City is typed (the Figma's city list held bank
//   names); the type-of-share field says "Pick the type of share" (it said "Select Investment Round").
//
// Relative imports only (node:test loads this).

import { addDays, dayKey, type DayKey } from "../blog/date-range";
import { countryNameOf } from "../account/countries";
import { unit } from "./dashboard-data";
import { FILES_MAX, fileProblem, plural, type DocFile } from "./documents";
import {
  INVESTOR_SEEDS,
  INVESTOR_TONES,
  INVESTOR_TYPES,
  ROUNDS,
  SAMPLE_BOOK,
  investorInitialsOf,
  ownershipOf,
  roundStateOf,
  seedColorOf,
  seedInvestmentOf,
  type InvestorBook,
  type InvestorMove,
  type InvestorType,
  type RecentInvestor,
  type Round,
  type RoundId,
} from "./investors-data";
import { emailOf } from "./user-management";

export { FILE_TYPES, FILES_MAX, plural, sizeWords, extOf, type DocFile } from "./documents";
export { ownershipWords, INVESTOR_TYPES, type InvestorBook, type InvestorType, type RoundId } from "./investors-data";

// ── Words ────────────────────────────────────────────────────────────────────

export type ShareType = "preferred" | "common";
/** The Figma's Type of Share order. */
export const SHARE_TYPES: readonly ShareType[] = ["preferred", "common"];
export const SHARE_WORD: Record<ShareType, string> = { preferred: "Preferred", common: "Common" };

export const roundOf = (id: RoundId): Round => ROUNDS.find((r) => r.id === id) ?? ROUNDS[0];
export const roundName = (id: RoundId) => roundOf(id).name;

/** The rounds someone can hold: every one that has opened by today (Series B and the IPO haven't). */
export const roundsOpenedBy = (today: DayKey): Round[] => ROUNDS.filter((r) => roundStateOf(r, today) !== "later");

/** The round field's options: every round, the ones not opened yet greyed with why. */
export function roundOptionsOf(today: DayKey): { value: RoundId; label: string; sub?: string; disabled?: boolean }[] {
  return ROUNDS.map((r) => {
    const state = roundStateOf(r, today);
    if (state === "later") return { value: r.id, label: r.name, sub: "Hasn't opened yet", disabled: true };
    return { value: r.id, label: r.name, sub: `${priceWords(r.price)} a share \u00b7 ${state === "open" ? "open now" : "closed"}` };
  });
}

const COUNT = new Intl.NumberFormat("en-US");
export const countWords = (n: number) => COUNT.format(n);
/** "$18,500" — whole dollars. */
export const moneyWords = (n: number) => `$${COUNT.format(Math.round(n))}`;
/** "$0.40", "$2.50" a share. */
export const priceWords = (n: number) => `$${n.toFixed(2)}`;

export function dayWords(k: DayKey): string {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// ── A contact ────────────────────────────────────────────────────────────────

/** Who holds a part of an investor's shares, and the investment behind it. */
export type Holder = {
  name: string;
  address: string;
  /** Passport or national ID number. */
  idNumber: string;
  round: RoundId;
  shareType: ShareType;
  /** Whole dollars. */
  amount: number;
  /** The day the money came in, inside the round. */
  on: DayKey;
};

/** IDZ tokens bought beside the shares, at a discount in percent. */
export type CryptoInvestment = { tokens: number; discount: number };

/** One investor as kept: a sample, a sample the admin changed, or one the admin added. */
export type ContactRecord = {
  id: string;
  name: string;
  type: InvestorType;
  email: string;
  phone: string;
  /** ISO 3166 alpha-2. */
  country: string;
  city: string;
  finderName: string;
  /** Dollars paid to whoever found them; null when nobody did. */
  finderFee: number | null;
  holders: Holder[];
  crypto: CryptoInvestment | null;
  files: DocFile[];
  /** IDEEZA has checked their identity documents. */
  verified: boolean;
  /** The day they sold their last share: Closed. */
  closedOn: DayKey | null;
};

/** A holder's part, worked out. */
export type Holding = Holder & { shares: number; ownership: number; price: number };

export type InvestorContact = ContactRecord & {
  sample: boolean;
  /** The admin changed this sample. */
  edited: boolean;
  initials: string;
  /** The avatar colour, a DS token: a sample's own on every page. */
  color: string;
  holdings: Holding[];
  shares: number;
  amount: number;
  /** In percent of every share issued by today; 0 once Closed. */
  ownership: number;
  /** Their rounds and types of share, in the rounds' and the Figma's order. */
  rounds: RoundId[];
  shareTypes: ShareType[];
  status: "Active" | "Closed";
  /** Their first investment's day. */
  joinedOn: DayKey;
};

/** Shares a holder's amount buys at its round's price (a part share is never issued). */
export const sharesOf = (amount: number, round: RoundId) => Math.floor(amount / roundOf(round).price);

/** A record with its figures worked out against today. */
export function contactOf(r: ContactRecord, today: DayKey, flags: { sample: boolean; edited: boolean; color?: string }, book: InvestorBook = SAMPLE_BOOK): InvestorContact {
  const closed = !!r.closedOn && r.closedOn <= today;
  const holdings: Holding[] = r.holders.map((h) => {
    const shares = sharesOf(h.amount, h.round);
    return { ...h, shares, price: roundOf(h.round).price, ownership: closed ? 0 : ownershipOf(shares, today, book) };
  });
  const shares = holdings.reduce((a, h) => a + h.shares, 0);
  return {
    ...r,
    sample: flags.sample,
    edited: flags.edited,
    initials: investorInitialsOf(r.name),
    color: flags.color ?? INVESTOR_TONES[Math.floor(unit(`${r.id}:tone`) * INVESTOR_TONES.length)],
    holdings,
    shares,
    amount: holdings.reduce((a, h) => a + h.amount, 0),
    ownership: closed ? 0 : ownershipOf(shares, today, book),
    rounds: ROUNDS.map((x) => x.id).filter((id) => r.holders.some((h) => h.round === id)),
    shareTypes: SHARE_TYPES.filter((t) => r.holders.some((h) => h.shareType === t)),
    status: closed ? "Closed" : "Active",
    joinedOn: r.holders.reduce<DayKey>((a, h) => (h.on < a ? h.on : a), r.holders[0]?.on ?? today),
  };
}

// ── The samples ──────────────────────────────────────────────────────────────

/** Where each sample lives, and the people who hold their shares with them (`part`: the first holder's
 *  share of the investment), who found them and the fee, and any IDZ tokens they bought. */
type Detail = {
  city: string;
  partner?: { name: string; part: number; share?: ShareType };
  finder?: { name: string; fee: number };
  crypto?: CryptoInvestment;
};

const DETAILS: Record<string, Detail> = {
  "inv-amir-shalev": { city: "Tel Aviv" },
  "inv-hannah-moore": { city: "Austin", finder: { name: "Ethan Clarke", fee: 150 } },
  "inv-rafiq-islam": { city: "Dhaka" },
  "inv-chloe-nguyen": { city: "Melbourne", partner: { name: "Minh Nguyen", part: 0.6 }, crypto: { tokens: 5000, discount: 15 } },
  "inv-arjun-mehta": { city: "Bengaluru", finder: { name: "Priyanka Rao", fee: 120 } },
  "inv-sofia-lindqvist": { city: "Stockholm", partner: { name: "Erik Holm", part: 0.5 } },
  "inv-omar-farouk": { city: "Dubai", partner: { name: "Layla Farouk", part: 0.7, share: "common" }, crypto: { tokens: 10000, discount: 20 } },
  "inv-grace-okafor": { city: "Lagos" },
  "inv-daniel-wright": { city: "London" },
  "inv-yuki-tanabe": { city: "Tokyo", partner: { name: "Kenji Mori", part: 0.55 } },
  "inv-ayesha-khan": { city: "Lahore" },
  "inv-lucas-becker": { city: "Munich", crypto: { tokens: 2500, discount: 10 } },
  "inv-mei-lin-tan": { city: "Singapore", partner: { name: "Daniel Lim", part: 0.5 } },
  "inv-ethan-clarke": { city: "Toronto" },
  "inv-nadia-rahman": { city: "Chattogram", finder: { name: "Rafiq Islam", fee: 150 }, crypto: { tokens: 1000, discount: 20 } },
  "inv-olivia-harris": { city: "Sydney", finder: { name: "Ethan Clarke", fee: 100 } },
  "inv-faisal-alsaud": { city: "Riyadh", partner: { name: "Khalid Al-Rashid", part: 0.6 } },
  "inv-priyanka-rao": { city: "Mumbai" },
  "inv-james-carter": { city: "San Francisco", partner: { name: "Rachel Stein", part: 0.6 } },
  "inv-tanvir-hossain": { city: "Sylhet", finder: { name: "Rafiq Islam", fee: 100 } },
  "inv-emma-de-vries": { city: "Amsterdam" },
  "inv-noah-kim": { city: "Seoul" },
  "inv-lily-chen": { city: "New York", partner: { name: "Marcus Webb", part: 0.5 } },
};

/** Country calling codes of the sample investors' countries. */
const DIAL: Record<string, string> = {
  US: "+1", CA: "+1", AU: "+61", BD: "+880", IN: "+91", PK: "+92", GB: "+44", SG: "+65", AE: "+971", DE: "+49",
  JP: "+81", MY: "+60", SA: "+966", NL: "+31", CH: "+41", IL: "+972", FR: "+33", SE: "+46", KR: "+82", QA: "+974",
  NG: "+234", KE: "+254", ZA: "+27", BR: "+55", IE: "+353",
};

/** n digits from a seed, never all the same. */
const digits = (seed: string, n: number) =>
  Array.from({ length: n }, (_, i) => String(Math.floor(unit(`${seed}:${i}`) * 10))).join("");

/** A sample phone number: the country's code, then a 555 exchange where the plan has one (ringing nowhere). */
function phoneOf(id: string, country: string): string {
  const dial = DIAL[country] ?? "+1";
  return dial === "+1" ? `+1 555 ${digits(id, 3)} ${digits(`${id}:b`, 4)}` : `${dial} ${digits(id, 3)} ${digits(`${id}:b`, 3)} ${digits(`${id}:c`, 4)}`;
}

/** A sample ID number: a Bangladeshi national ID's ten digits, else a passport number. */
function idNumberOf(seed: string, country: string): string {
  if (country === "BD") return `NID ${digits(seed, 10)}`;
  const letter = String.fromCharCode(65 + Math.floor(unit(`${seed}:letter`) * 26));
  return `Passport ${letter}${digits(seed, 8)}`;
}

/** A sample file's size, by its kind: a scan is bigger than a short agreement. */
function sampleFile(name: string, seed: string): DocFile {
  const u = unit(`${seed}:${name}`);
  const scan = /scan/i.test(name);
  return { name, size: Math.round(scan ? 900_000 + u * 1_600_000 : 120_000 + u * 420_000), type: "application/pdf" };
}

/** Funds and family offices hold preferred shares; a private investor or an agent, common. */
const shareTypeFor = (t: InvestorType): ShareType => (t === "Venture capital" || t === "Family office" ? "preferred" : "common");

/** The verified ones: everyone but those who joined in the last week (their documents are being checked). */
const verifiedOn = (on: DayKey, today: DayKey) => on <= addDays(today, -7);

/** Every sample contact as kept, against today: their one investment split between their holders. */
export function sampleRecordsOf(today: DayKey): ContactRecord[] {
  return INVESTOR_SEEDS.filter((s) => s.on <= today).map((s) => {
    const d = DETAILS[s.id] ?? { city: "" };
    const { round, invested } = seedInvestmentOf(s, today);
    const roundId = (round ?? ROUNDS[0]).id;
    const place = `${d.city}, ${countryNameOf(s.country)}`;
    const share = shareTypeFor(s.type);
    const holder = (name: string, amount: number, shareType: ShareType): Holder => ({
      name,
      address: place,
      idNumber: idNumberOf(`${s.id}:${name}`, s.country),
      round: roundId,
      shareType,
      amount,
      on: s.on,
    });
    let holders: Holder[];
    if (d.partner) {
      // Whole fifties for the first, the rest for the second: the two add up to the investment.
      const first = Math.min(invested - 50, Math.max(50, Math.floor((invested * d.partner.part) / 50) * 50));
      holders = first > 0 && invested - first > 0 ? [holder(s.name, first, share), holder(d.partner.name, invested - first, d.partner.share ?? share)] : [holder(s.name, invested, share)];
    } else holders = [holder(s.name, invested, share)];
    const idName = s.country === "BD" ? "NID scan.pdf" : "Passport scan.pdf";
    return {
      id: s.id,
      name: s.name,
      type: s.type,
      email: emailOf(s.name),
      phone: phoneOf(s.id, s.country),
      country: s.country,
      city: d.city,
      finderName: d.finder?.name ?? "",
      finderFee: d.finder?.fee ?? null,
      holders,
      crypto: d.crypto ?? null,
      files: [
        sampleFile(idName, s.id),
        sampleFile("Share purchase agreement.pdf", s.id),
        ...(d.crypto ? [sampleFile("IDZ token purchase agreement.pdf", s.id)] : []),
      ],
      verified: verifiedOn(s.on, today),
      closedOn: s.closedOn && s.closedOn <= today ? s.closedOn : null,
    };
  });
}

// ── What this browser keeps ──────────────────────────────────────────────────

export type InvestorContactsStore = {
  v: 1;
  /** Investors the admin added. */
  added: ContactRecord[];
  /** Samples the admin changed, whole, by id. */
  edited: Record<string, ContactRecord>;
  /** Contacts the admin deleted (samples and added ones). */
  deleted: string[];
};
export const EMPTY_CONTACTS: InvestorContactsStore = { v: 1, added: [], edited: {}, deleted: [] };
export const CONTACTS_KEY = "ideeza:admin:investors";

const isStr = (v: unknown): v is string => typeof v === "string";
const isDay = (v: unknown): v is DayKey => isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);

function isHolder(h: unknown): h is Holder {
  if (!h || typeof h !== "object") return false;
  const x = h as Holder;
  return (
    isStr(x.name) && isStr(x.address) && isStr(x.idNumber) && ROUNDS.some((r) => r.id === x.round) && SHARE_TYPES.includes(x.shareType) && typeof x.amount === "number" && x.amount > 0 && isDay(x.on)
  );
}

function isRecord(r: unknown): r is ContactRecord {
  if (!r || typeof r !== "object") return false;
  const x = r as ContactRecord;
  return (
    isStr(x.id) &&
    isStr(x.name) &&
    (INVESTOR_TYPES as readonly string[]).includes(x.type) &&
    isStr(x.email) &&
    isStr(x.phone) &&
    isStr(x.country) &&
    isStr(x.city) &&
    isStr(x.finderName) &&
    (x.finderFee === null || typeof x.finderFee === "number") &&
    Array.isArray(x.holders) &&
    x.holders.length > 0 &&
    x.holders.every(isHolder) &&
    (x.crypto === null || (!!x.crypto && typeof x.crypto.tokens === "number" && typeof x.crypto.discount === "number")) &&
    Array.isArray(x.files) &&
    typeof x.verified === "boolean" &&
    (x.closedOn === null || isDay(x.closedOn))
  );
}

/** What this browser holds, or nothing when it holds something else. */
export function contactsStoreOf(raw: unknown): InvestorContactsStore {
  if (!raw || typeof raw !== "object" || (raw as { v?: unknown }).v !== 1) return EMPTY_CONTACTS;
  const o = raw as Partial<InvestorContactsStore>;
  const edited: Record<string, ContactRecord> = {};
  if (o.edited && typeof o.edited === "object") for (const [k, v] of Object.entries(o.edited)) if (isRecord(v) && v.id === k) edited[k] = v;
  return {
    v: 1,
    added: Array.isArray(o.added) ? o.added.filter(isRecord) : [],
    edited,
    deleted: Array.isArray(o.deleted) ? o.deleted.filter(isStr) : [],
  };
}

const joinedOf = (r: ContactRecord, today: DayKey) => r.holders.reduce<DayKey>((a, h) => (h.on < a ? h.on : a), r.holders[0]?.on ?? today);

/** What the list says beyond the samples: each added investor's money, shares and place among the
 *  investors, a deleted sample's taken off, a changed one's both. */
function changesOf(store: InvestorContactsStore, today: DayKey): Omit<InvestorBook, "rows"> {
  const gone = new Set(store.deleted);
  const moves: InvestorMove[] = [];
  const people: InvestorBook["people"][number][] = [];
  const count = (r: ContactRecord, sign: 1 | -1) => {
    people.push({ joinedOn: joinedOf(r, today), closed: !!r.closedOn && r.closedOn <= today, count: sign });
    for (const h of r.holders) moves.push({ day: h.on, amount: sign * h.amount, shares: sign * sharesOf(h.amount, h.round), type: r.type });
  };
  for (const r of sampleRecordsOf(today)) {
    if (gone.has(r.id)) count(r, -1);
    else if (store.edited[r.id]) {
      count(r, -1);
      count(store.edited[r.id], 1);
    }
  }
  for (const r of store.added) if (!gone.has(r.id)) count(r, 1);
  return { moves, people };
}

const books = new WeakMap<InvestorContactsStore, { today: DayKey; book: InvestorBook }>();
/** The list as Investor › Analytics, the Dashboard and the books count it. */
export function investorBookOf(store: InvestorContactsStore, today: DayKey): InvestorBook {
  const hit = books.get(store);
  if (hit?.today === today) return hit.book;
  const rows = contactsOf(store, today).map(
    (c): RecentInvestor => ({
      id: c.id,
      name: c.name,
      initials: c.initials,
      color: c.color,
      type: c.type,
      country: c.country,
      round: c.rounds.map(roundName).join(", "),
      joinedOn: c.joinedOn,
      invested: c.amount,
      shares: c.shares,
      ownership: c.ownership,
      status: c.status,
      closedOn: c.closedOn,
    }),
  );
  const book = { ...changesOf(store, today), rows };
  books.set(store, { today, book });
  return book;
}

/** Every contact on the list, newest investment first: the samples with the admin's changes, then what
 *  the admin added; deleted ones left out. */
export function contactsOf(store: InvestorContactsStore, today: DayKey): InvestorContact[] {
  const gone = new Set(store.deleted);
  const book: InvestorBook = { ...changesOf(store, today), rows: null };
  const samples = sampleRecordsOf(today)
    .filter((r) => !gone.has(r.id))
    .map((r) => contactOf(store.edited[r.id] ?? r, today, { sample: true, edited: !!store.edited[r.id], color: seedColorOf(r.id) }, book));
  const added = store.added.filter((r) => !gone.has(r.id)).map((r) => contactOf(r, today, { sample: false, edited: false }, book));
  return [...samples, ...added].sort((a, b) => (a.joinedOn < b.joinedOn ? 1 : a.joinedOn > b.joinedOn ? -1 : a.name.localeCompare(b.name)));
}

export const contactById = (rows: readonly InvestorContact[], id: string) => rows.find((c) => c.id === id) ?? null;

/** The next added contact's id. */
export function nextContactId(store: InvestorContactsStore): string {
  const top = store.added.reduce((n, r) => Math.max(n, Number(r.id.replace(/\D/g, "")) || 0), 1000);
  return `inv-new-${top + 1}`;
}

/** The store with a record saved: a sample's change, an added one's change, or a new one. */
export function withSaved(store: InvestorContactsStore, r: ContactRecord, sampleIds: ReadonlySet<string>): InvestorContactsStore {
  if (sampleIds.has(r.id)) return { ...store, edited: { ...store.edited, [r.id]: r } };
  const i = store.added.findIndex((x) => x.id === r.id);
  return { ...store, added: i < 0 ? [...store.added, r] : store.added.map((x, j) => (j === i ? r : x)) };
}

export const withDeleted = (store: InvestorContactsStore, id: string): InvestorContactsStore =>
  store.deleted.includes(id) ? store : { ...store, deleted: [...store.deleted, id] };
export const withRestored = (store: InvestorContactsStore, id: string): InvestorContactsStore => ({ ...store, deleted: store.deleted.filter((d) => d !== id) });

// ── Search and filters ───────────────────────────────────────────────────────

export type ContactFilters = { q: string; round: RoundId | "all"; share: ShareType | "all" };
export const NO_CONTACT_FILTERS: ContactFilters = { q: "", round: "all", share: "all" };
export const isContactFiltered = (f: ContactFilters) => !!f.q.trim() || f.round !== "all" || f.share !== "all";

/** By the investor's or a holder's name, their city or email; then a round and a type of share they hold. */
export function filterContacts(rows: readonly InvestorContact[], f: ContactFilters): InvestorContact[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter(
    (c) =>
      (!q || c.name.toLowerCase().includes(q) || c.holders.some((h) => h.name.toLowerCase().includes(q)) || c.city.toLowerCase().includes(q) || c.email.includes(q)) &&
      (f.round === "all" || c.rounds.includes(f.round)) &&
      (f.share === "all" || c.shareTypes.includes(f.share)),
  );
}

// ── The Add Investor form ────────────────────────────────────────────────────

export const NAME_MAX = 80;
export const EMAIL_MAX = 254;
export const TEXT_MAX = 120;
/** Holders one investor can have. */
export const HOLDERS_MAX = 10;
/** The least a holder invests. */
export const AMOUNT_MIN = 50;
export const DISCOUNT_MAX = 90;

export type HolderForm = { name: string; address: string; idNumber: string; round: RoundId | null; shareType: ShareType | null; amount: string; on: string };
export type ContactForm = {
  name: string;
  type: InvestorType | null;
  email: string;
  phone: string;
  country: string | null;
  city: string;
  finderName: string;
  finderFee: string;
  holders: HolderForm[];
  crypto: boolean;
  tokens: string;
  discount: string;
  files: DocFile[];
};

export const EMPTY_HOLDER: HolderForm = { name: "", address: "", idNumber: "", round: null, shareType: null, amount: "", on: "" };
export const EMPTY_CONTACT_FORM: ContactForm = {
  name: "",
  type: null,
  email: "",
  phone: "",
  country: null,
  city: "",
  finderName: "",
  finderFee: "",
  holders: [EMPTY_HOLDER],
  crypto: false,
  tokens: "",
  discount: "",
  files: [],
};

/** A new holder for "Add another": the open round and today, which the admin can change. */
export function nextHolderForm(today: DayKey): HolderForm {
  const open = roundsOpenedBy(today).find((r) => roundStateOf(r, today) === "open");
  return { ...EMPTY_HOLDER, round: open?.id ?? null, on: open ? today : "" };
}

/** The form for changing a contact. */
export function formOf(c: ContactRecord): ContactForm {
  return {
    name: c.name,
    type: c.type,
    email: c.email,
    phone: c.phone,
    country: c.country,
    city: c.city,
    finderName: c.finderName,
    finderFee: c.finderFee === null ? "" : String(c.finderFee),
    holders: c.holders.map((h) => ({ name: h.name, address: h.address, idNumber: h.idNumber, round: h.round, shareType: h.shareType, amount: String(h.amount), on: h.on })),
    crypto: !!c.crypto,
    tokens: c.crypto ? String(c.crypto.tokens) : "",
    discount: c.crypto ? String(c.crypto.discount) : "",
    files: c.files,
  };
}

/** "18,500" or "$18,500.00" read as dollars; null when it isn't a number. */
export function numberOf(raw: string): number | null {
  const t = raw.replace(/[$,\s]/g, "");
  if (!t || !/^\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type HolderErrors = Partial<Record<keyof HolderForm, string>>;
export type ContactErrors = Partial<Record<Exclude<keyof ContactForm, "holders">, string>> & { holders?: HolderErrors[] };

/** Every share issued once the form is saved: the list's, with this investor's holders as typed. */
export function draftBookOf(store: InvestorContactsStore, id: string | null, f: ContactForm, today: DayKey): InvestorBook {
  const { moves, people } = changesOf(id ? withDeleted(store, id) : store, today);
  const typed = f.holders.flatMap((h): InvestorMove[] => {
    const amount = numberOf(h.amount);
    return h.round && amount !== null && amount >= AMOUNT_MIN && f.type ? [{ day: today, amount, shares: sharesOf(amount, h.round), type: f.type }] : [];
  });
  return { moves: [...moves, ...typed], people, rows: null };
}

/** What a holder's investment buys, while its round and amount make sense (`book`: draftBookOf). */
export function holderFigures(h: HolderForm, today: DayKey, book: InvestorBook = SAMPLE_BOOK): { shares: number; ownership: number; price: number } | null {
  const amount = numberOf(h.amount);
  if (!h.round || amount === null || amount < AMOUNT_MIN) return null;
  const shares = sharesOf(amount, h.round);
  return { shares, ownership: ownershipOf(shares, today, book), price: roundOf(h.round).price };
}

/** Why a holder's day doesn't fit its round, or null. */
export function dayProblem(on: string, round: RoundId | null, today: DayKey): string | null {
  if (!on) return "Pick the day the money came in.";
  if (!isDay(on)) return "Pick a day from the calendar.";
  if (on > today) return "It can't be a day still to come.";
  if (!round) return null;
  const r = roundOf(round);
  const to = r.to && r.to < today ? r.to : today;
  if (!r.from || on < r.from || on > to) return `${r.name} ran from ${dayWords(r.from ?? today)} to ${r.to ? dayWords(r.to) : "today"}.`;
  return null;
}

/** What stops the form, field by field. `others`: every other contact's email (one each). */
export function contactErrors(f: ContactForm, today: DayKey, others: readonly { email: string; name: string }[]): ContactErrors {
  const e: ContactErrors = {};
  if (!f.name.trim()) e.name = "Type the investor's name.";
  if (!f.type) e.type = "Pick their investor type.";
  const email = f.email.trim().toLowerCase();
  if (!email) e.email = "Type their email.";
  else if (!EMAIL.test(email)) e.email = "Type the whole email, like name@example.com.";
  else {
    const taken = others.find((o) => o.email === email);
    if (taken) e.email = `${taken.name} already has this email.`;
  }
  if (!f.country) e.country = "Pick their country.";
  if (!f.city.trim()) e.city = "Type their city.";
  if (f.phone.trim() && !/^\+?[\d\s()-]{6,20}$/.test(f.phone.trim())) e.phone = "Type the number with its country code, like +44 20 7946 0958.";
  const fee = f.finderFee.trim() ? numberOf(f.finderFee) : null;
  if (f.finderFee.trim() && fee === null) e.finderFee = "Type the fee in dollars, like 150.";
  else if (fee !== null && !f.finderName.trim()) e.finderName = "Name who found them, or clear the fee.";
  const holders: HolderErrors[] = f.holders.map((h) => {
    const he: HolderErrors = {};
    if (!h.name.trim()) he.name = "Type the holder's name.";
    if (!h.address.trim()) he.address = "Type their address.";
    if (!h.idNumber.trim()) he.idNumber = "Type their passport or NID number.";
    if (!h.round) he.round = "Pick the round.";
    else if (roundStateOf(roundOf(h.round), today) === "later") he.round = `${roundName(h.round)} hasn't opened.`;
    if (!h.shareType) he.shareType = "Pick the type of share.";
    const amount = numberOf(h.amount);
    if (!h.amount.trim()) he.amount = "Type the amount invested.";
    else if (amount === null) he.amount = "Type the amount in dollars, like 18,500.";
    else if (amount < AMOUNT_MIN) he.amount = `At least ${moneyWords(AMOUNT_MIN)}.`;
    const day = dayProblem(h.on, h.round, today);
    if (day) he.on = day;
    return he;
  });
  if (f.holders.length === 0) e.holders = [{ name: "Add a holder." }];
  else if (holders.some((h) => Object.keys(h).length)) e.holders = holders;
  if (f.crypto) {
    const tokens = numberOf(f.tokens);
    if (!f.tokens.trim()) e.tokens = "Type how many tokens.";
    else if (tokens === null || !Number.isInteger(tokens) || tokens < 1) e.tokens = "A whole number of tokens, like 1,000.";
    const discount = f.discount.trim() ? numberOf(f.discount.replace("%", "")) : 0;
    if (discount === null || discount > DISCOUNT_MAX) e.discount = `A discount from 0 to ${DISCOUNT_MAX}%.`;
  }
  if (f.files.length > FILES_MAX) e.files = `Up to ${FILES_MAX} files.`;
  else {
    const bad = f.files.map(fileProblem).find(Boolean);
    if (bad) e.files = bad;
  }
  return e;
}

export const hasErrors = (e: ContactErrors) => Object.keys(e).length > 0;

/** The first thing that stops the form, in its order, for the held button's line. */
export function firstProblem(e: ContactErrors): string | null {
  const order: (keyof ContactErrors)[] = ["name", "type", "email", "country", "phone", "finderName", "finderFee", "city"];
  for (const k of order) if (e[k]) return e[k] as string;
  const i = e.holders?.findIndex((h) => Object.keys(h).length) ?? -1;
  if (e.holders && i >= 0) return `Holder ${i + 1}: ${Object.values(e.holders[i])[0]}`;
  return e.tokens ?? e.discount ?? e.files ?? null;
}

/** The record a valid form keeps, or null. A contact's verification and Closed day stay as they were. */
export function recordOf(f: ContactForm, id: string, today: DayKey, was: ContactRecord | null, others: readonly { email: string; name: string }[]): ContactRecord | null {
  if (!f.type || !f.country || hasErrors(contactErrors(f, today, others))) return null;
  const fee = f.finderFee.trim() ? numberOf(f.finderFee) : null;
  return {
    id,
    name: f.name.trim().slice(0, NAME_MAX),
    type: f.type,
    email: f.email.trim().toLowerCase().slice(0, EMAIL_MAX),
    phone: f.phone.trim().slice(0, 24),
    country: f.country,
    city: f.city.trim().slice(0, TEXT_MAX),
    finderName: fee === null && !f.finderName.trim() ? "" : f.finderName.trim().slice(0, NAME_MAX),
    finderFee: fee === null ? null : Math.round(fee),
    holders: f.holders.map((h) => ({
      name: h.name.trim().slice(0, NAME_MAX),
      address: h.address.trim().slice(0, TEXT_MAX),
      idNumber: h.idNumber.trim().slice(0, 40),
      round: h.round as RoundId,
      shareType: h.shareType as ShareType,
      amount: Math.round(numberOf(h.amount) ?? 0),
      on: h.on as DayKey,
    })),
    crypto: f.crypto ? { tokens: Math.round(numberOf(f.tokens) ?? 0), discount: f.discount.trim() ? (numberOf(f.discount.replace("%", "")) ?? 0) : 0 } : null,
    files: f.files.map((x) => ({ name: x.name, size: x.size, type: x.type, ...(x.url ? { url: x.url } : null) })),
    verified: was?.verified ?? false,
    closedOn: was?.closedOn ?? null,
  };
}

/** Today's day, as the store's days are kept. */
export const todayKeyOf = (ms: number): DayKey => dayKey(ms);

// ── The row's words ──────────────────────────────────────────────────────────

/** "Seed", "Seed · Series A". */
export const roundsWords = (c: Pick<InvestorContact, "rounds">) => c.rounds.map(roundName).join(" · ");
/** "Preferred", "Preferred · Common". */
export const shareTypesWords = (c: Pick<InvestorContact, "shareTypes">) => c.shareTypes.map((t) => SHARE_WORD[t]).join(" · ");
/** "2 holders". */
export const holdersWords = (c: Pick<InvestorContact, "holders">) => plural(c.holders.length, "holder");
/** "Dhaka, Bangladesh". */
export const placeWords = (c: Pick<ContactRecord, "city" | "country">) => [c.city, countryNameOf(c.country)].filter(Boolean).join(", ");
