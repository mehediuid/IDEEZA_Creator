// Super Admin › Finance › Withdraw Request (Figma Super Admin V2 › "Withdraw Request", 15521:114282): every
// withdrawal a creator asked for, where it stands, and the admin's moves on it.
//
// Prototype only, worked out from the calendar day like the rest of Finance, so the page reads the same on
// every visit and agrees with the other pages:
//   • A day's requests are Finance Analytics' own (finance-data.ts payoutsOn): as many asked for, the same
//     few cancelled, the ones asked for in the last three days still on their way, the rest sent three days
//     after they were asked for (the day the books pay the payout providers' fees on them). Of the ones on
//     their way, today's still wait for the admin (Requested), the two days before are being sent (In
//     Progress).
//   • A request is a creator's withdrawal as Get paid makes it (lib/account/payout.ts): US dollars, paid in
//     USDT or IDZ to a crypto wallet on one of the test networks, its reference "WD…" the Transaction ID.
//     Get paid has no bank account, so the Figma's bank fields are the wallet's and the creator's own.
//   • The person is a creator who sold on the marketplace in the days before (Income Sources' marketplace
//     rows, income.ts): the sale's seller (personOf). The amount comes out of what they hold: their sales
//     after the fee up to the day before, less what they withdrew already, all of it or a part. A cancelled
//     request leaves their balance as it was.
// The admin's moves (In Progress, Complete, Cancelled with a reason) are kept in this browser
// (ideeza:admin:withdrawals); Finance Analytics' payout counts follow them. Nothing reaches the creator side.
//
// Relative imports only (node:test loads this).

import { addDays, dateOf, type DayKey, type DayRange } from "../blog/date-range";
import { NETWORKS, type Network } from "../brief/types";
import { payoutCoinAmount, withdrawalReference, type PayoutToken } from "../account/payout";
import { formatAmount } from "../wallet/money";
import { LAUNCH } from "./dashboard-data";
import { PAYOUT_SENT_AFTER, payoutsOn, type Payouts } from "./finance-data";
import { dayNoOf, mix, personOf, rowsOn, type Person } from "./income";
import { csvOf, pdfOf, xlsxOf, type Cell, type PdfColumn, type PdfRow } from "./table-export";

export const WITHDRAW_KEY = "ideeza:admin:withdrawals";

export type WithdrawStatus = "requested" | "in-progress" | "complete" | "cancelled";
export const WITHDRAW_STATUSES: readonly WithdrawStatus[] = ["requested", "in-progress", "complete", "cancelled"];
/** The Figma's words, Cancelled added (Finance Analytics counts it). */
export const WITHDRAW_STATUS_WORD: Record<WithdrawStatus, string> = {
  requested: "Requested",
  "in-progress": "In Progress",
  complete: "Complete",
  cancelled: "Cancelled",
};

/** Why IDEEZA cancelled a withdrawal: the creator's money goes back to their balance. */
export type CancelReason = "wallet" | "identity" | "twice" | "other";
export const CANCEL_REASONS: readonly CancelReason[] = ["wallet", "identity", "twice", "other"];
export const CANCEL_REASON_WORD: Record<CancelReason, string> = {
  wallet: "The wallet can't receive this token on this network",
  identity: "The name doesn't match the verified identity",
  twice: "The same withdrawal was asked for twice",
  other: "Other",
};
export const CANCEL_OTHER_MAX = 200;

export type Withdraw = {
  /** "WD7K2M9QX4LP", the creator's reference (Get paid's) and the Transaction ID. */
  id: string;
  day: DayKey;
  /** When it was asked for. */
  at: number;
  person: number;
  /** US dollars, in cents. */
  cents: number;
  token: PayoutToken;
  network: Network;
  wallet: { label: string; address: string };
  /** Where the sample has it today, before the admin's moves. */
  status: WithdrawStatus;
  /** In Progress since (the admin began sending it). */
  startedAt: number | null;
  /** Sent (Complete). */
  sentAt: number | null;
  cancel: { at: number; reason: CancelReason; other: string } | null;
};

// ── A day's requests ─────────────────────────────────────────────────────────

const HOUR = 3600000;
const WALLET_LABELS = ["Crypto wallet", "Main wallet", "Payout wallet", "Savings wallet"] as const;
const pick = <T>(list: readonly T[], u: number): T => list[Math.min(list.length - 1, Math.floor(u * list.length))];
const hex = (seed: number, n: number) => Array.from({ length: n }, (_, i) => Math.floor(mix(seed, 401, i) * 16).toString(16)).join("");

/** A creator's own wallet and the token they're paid in: the same person, the same wallet, every time. */
function walletOf(person: number): { token: PayoutToken; network: Network; label: string; address: string } {
  return {
    token: mix(person, 301) < 0.75 ? "USDT" : "IDZ",
    network: mix(person, 302) < 0.85 ? "baseSepolia" : "mumbai",
    label: pick(WALLET_LABELS, mix(person, 303)),
    address: `0x${hex(person, 40)}`,
  };
}

/** A moment on a day between `fromHour` and `toHour`. On today (`now`) it is spread over the whole hours
 *  gone by, so nothing is later than now and the times stay put until the next hour starts (in the
 *  day's first hour, up to a minute ago). */
function momentOn(d: DayKey, u: number, fromHour = 0, toHour = 24, now = Number.POSITIVE_INFINITY): number {
  const start = dateOf(d).getTime();
  const lo = start + fromHour * HOUR;
  const lastHour = start + Math.floor((now - start) / HOUR) * HOUR;
  const hi = Math.min(start + toHour * HOUR, lastHour > lo ? lastHour : now - 60000);
  if (hi <= lo) return Math.max(start, hi);
  return lo + Math.floor(u * (hi - lo));
}

type Ask = { person: number; cents: number };
/** Every request's creator and amount, day by day from launch, and what each creator still holds after the
 *  last day worked out. A day never depends on a later one, so it stays put as today moves. */
const LEDGER: { days: Map<DayKey, Ask[]>; next: DayKey; held: Map<number, number> } = { days: new Map(), next: LAUNCH, held: new Map() };
/** The least a creator withdraws. */
const LEAST = 1000;

const cancelledOf = (t: number, n: number, cancelled: number) =>
  // Which of the day's requests were cancelled: the same ones on every visit.
  new Set(Array.from({ length: n }, (_, j) => j).sort((a, b) => mix(t, a, 210) - mix(t, b, 210)).slice(0, cancelled));

function asksOn(d: DayKey, today: DayKey): Ask[] {
  const { days, held } = LEDGER;
  for (; LEDGER.next <= d; LEDGER.next = addDays(LEDGER.next, 1)) {
    const day = LEDGER.next;
    const t = dayNoOf(day);
    // What yesterday's sales left their sellers with.
    for (const s of rowsOn("marketplace", addDays(day, -1), today)) if (s.earning > 0) held.set(s.seller, (held.get(s.seller) ?? 0) + s.amount - s.fee);
    const { requested, cancelled } = payoutsOn(day, today);
    const off = cancelledOf(t, requested, cancelled);
    const out: Ask[] = [];
    const asked = new Set<number>();
    const can = (person: number) => !asked.has(person) && (held.get(person) ?? 0) >= LEAST;
    for (let j = 0; j < requested; j++) {
      // The seller of a sale one to twenty days before who still has money to take out.
      let person: number | null = null;
      for (let k = 0; k < 12 && person === null; k++) {
        const sales = rowsOn("marketplace", addDays(day, -1 - Math.floor(mix(t, j, 202 + k * 100) * 20)), today);
        const sale = sales.length ? sales[Math.floor(mix(t, j, 203 + k * 100) * sales.length)] : null;
        if (sale && can(sale.seller)) person = sale.seller;
      }
      // Else whoever holds the most.
      if (person === null) for (const [p, cents] of held) if (can(p) && (person === null || cents > (held.get(person) ?? 0))) person = p;
      if (person === null) break;
      const balance = held.get(person) ?? 0;
      const part = mix(t, j, 206) < 0.6 ? 1 : 0.4 + 0.5 * mix(t, j, 205);
      const cents = Math.max(LEAST, Math.floor((balance * part) / 100) * 100);
      asked.add(person);
      if (!off.has(j)) held.set(person, balance - cents);
      out.push({ person, cents });
    }
    days.set(day, out);
  }
  return days.get(d) ?? [];
}

const DAY_CACHE = new Map<string, Withdraw[]>();

/** The withdrawals asked for on a day, newest first. */
export function withdrawalsOn(d: DayKey, today: DayKey): Withdraw[] {
  if (d < LAUNCH || d > today) return [];
  const key = `${today}|${d}`;
  const hit = DAY_CACHE.get(key);
  if (hit) return hit;
  const counts = payoutsOn(d, today);
  const asks = asksOn(d, today);
  const n = counts.requested;
  const t = dayNoOf(d);
  const now = Date.now();
  const cancelled = cancelledOf(t, n, counts.cancelled);
  const waiting = d === today;
  const onTheWay = d > addDays(today, -PAYOUT_SENT_AFTER);
  const out: Withdraw[] = [];
  for (let j = 0; j < n; j++) {
    const { person, cents } = asks[j] ?? { person: 0, cents: LEAST };
    const w = walletOf(person);
    const at = momentOn(d, mix(t, j, 207), 0, 24, waiting ? now : Number.POSITIVE_INFINITY);
    const bytes = Uint8Array.from({ length: 10 }, (_, i) => Math.floor(mix(t, j, 220 + i) * 256));
    const base = { id: withdrawalReference(bytes), day: d, at, person, cents, token: w.token, network: w.network, wallet: { label: w.label, address: w.address } };
    if (cancelled.has(j)) {
      // Two to twenty-two hours later, not past the last whole hour (so it stays put, as `momentOn`).
      const cAt = Math.max(at + 60000, Math.min(at + Math.floor((2 + mix(t, j, 208) * 20) * HOUR), Math.floor(now / HOUR) * HOUR));
      const u = mix(t, j, 209);
      // Most are a wallet that can't take the token; a few a name that doesn't match, or the same one twice.
      const reason: CancelReason = u < 0.55 ? "wallet" : u < 0.8 ? "identity" : "twice";
      out.push({ ...base, status: "cancelled", startedAt: null, sentAt: null, cancel: { at: cAt, reason, other: "" } });
    } else if (waiting) {
      out.push({ ...base, status: "requested", startedAt: null, sentAt: null, cancel: null });
    } else if (onTheWay) {
      const started = Math.max(at + 60000, momentOn(addDays(d, 1), mix(t, j, 211), 9, 12, now));
      out.push({ ...base, status: "in-progress", startedAt: started, sentAt: null, cancel: null });
    } else {
      const started = momentOn(addDays(d, 1), mix(t, j, 211), 9, 12, Number.POSITIVE_INFINITY);
      const sent = momentOn(addDays(d, PAYOUT_SENT_AFTER), mix(t, j, 212), 10, 17, Number.POSITIVE_INFINITY);
      out.push({ ...base, status: "complete", startedAt: started, sentAt: sent, cancel: null });
    }
  }
  out.sort((a, b) => b.at - a.at);
  if (DAY_CACHE.size > 2000) DAY_CACHE.clear();
  DAY_CACHE.set(key, out);
  return out;
}

/** The withdrawals asked for in a range (cut at launch and today), newest first. */
export function withdrawalsIn(r: DayRange, today: DayKey): Withdraw[] {
  const from = r.from < LAUNCH ? LAUNCH : r.from;
  const to = r.to > today ? today : r.to;
  const out: Withdraw[] = [];
  for (let d = to; d >= from; d = addDays(d, -1)) out.push(...withdrawalsOn(d, today));
  return out;
}

const BY_ID = new Map<string, Withdraw>();
/** One withdrawal by its Transaction ID (any day since launch), or null. */
export function withdrawalById(id: string, today: DayKey): Withdraw | null {
  if (!/^WD[A-Z0-9]{10}$/.test(id)) return null;
  const hit = BY_ID.get(`${today}|${id}`);
  if (hit) return hit;
  for (let d = today; d >= LAUNCH; d = addDays(d, -1)) {
    const w = withdrawalsOn(d, today).find((x) => x.id === id);
    if (w) {
      if (BY_ID.size > 500) BY_ID.clear();
      BY_ID.set(`${today}|${id}`, w);
      return w;
    }
  }
  return null;
}

// ── The admin's record ───────────────────────────────────────────────────────

/** A status the admin set: from what, when, and, for a cancel, why. `day` is the request's (for Finance's counts). */
/** The admin's last move on a withdrawal: from its sample status to `to`, at `at`; `started` keeps when it
 *  went In Progress (an earlier move, or the sample's) once it's sent or cancelled. */
export type Move = { day: DayKey; from: WithdrawStatus; to: WithdrawStatus; at: number; started?: number; reason?: CancelReason; other?: string };
export type WithdrawStore = { v: 1; moves: Record<string, Move> };
export const EMPTY_WITHDRAW_STORE: WithdrawStore = { v: 1, moves: {} };

const isDict = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const isStatus = (v: unknown): v is WithdrawStatus => typeof v === "string" && (WITHDRAW_STATUSES as readonly string[]).includes(v);
const isDay = (v: unknown): v is DayKey => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** The record as this browser kept it; anything it can't read is left out. */
export function withdrawStoreOf(raw: unknown): WithdrawStore {
  if (!isDict(raw) || !isDict(raw.moves)) return EMPTY_WITHDRAW_STORE;
  const moves: Record<string, Move> = {};
  for (const [id, m] of Object.entries(raw.moves)) {
    if (!/^WD[A-Z0-9]{10}$/.test(id) || !isDict(m) || !isDay(m.day) || !isStatus(m.from) || !isStatus(m.to)) continue;
    if (typeof m.at !== "number" || !Number.isFinite(m.at)) continue;
    const move: Move = { day: m.day, from: m.from, to: m.to, at: m.at };
    if (m.to !== "in-progress" && typeof m.started === "number" && Number.isFinite(m.started)) move.started = m.started;
    if (m.to === "cancelled") {
      move.reason = (CANCEL_REASONS as readonly unknown[]).includes(m.reason) ? (m.reason as CancelReason) : "other";
      move.other = typeof m.other === "string" ? m.other.slice(0, CANCEL_OTHER_MAX) : "";
    }
    moves[id] = move;
  }
  return { v: 1, moves };
}

/** A withdrawal as the page shows it: the sample with the admin's move on it. */
export type ShownWithdraw = Withdraw & { moved: Move | null };

export function shownOf(w: Withdraw, s: WithdrawStore): ShownWithdraw {
  const m = s.moves[w.id];
  if (!m) return { ...w, moved: null };
  return {
    ...w,
    moved: m,
    status: m.to,
    startedAt: m.to === "in-progress" ? m.at : m.to === "complete" ? (m.started ?? w.startedAt ?? m.at) : (m.started ?? w.startedAt),
    sentAt: m.to === "complete" ? m.at : null,
    cancel: m.to === "cancelled" ? { at: m.at, reason: m.reason ?? "other", other: m.other ?? "" } : null,
  };
}

/** Where a withdrawal can go next: Requested → In Progress, Complete or Cancelled; In Progress → Complete
 *  or Cancelled. Complete (sent) and Cancelled (the money went back) are the end. */
export const NEXT_STATUSES: Record<WithdrawStatus, readonly WithdrawStatus[]> = {
  requested: ["in-progress", "complete", "cancelled"],
  "in-progress": ["complete", "cancelled"],
  complete: [],
  cancelled: [],
};

/** Why a move isn't open, or null. */
export function moveHeldOf(w: ShownWithdraw, to: WithdrawStatus): string | null {
  if (w.status === to) return `It's ${WITHDRAW_STATUS_WORD[to]} already.`;
  if (w.status === "complete") return `Sent on ${dayWords(w.sentAt)}: a sent withdrawal can't change.`;
  if (w.status === "cancelled") return `Cancelled on ${dayWords(w.cancel?.at ?? null)}: the money went back to their balance.`;
  if (!NEXT_STATUSES[w.status].includes(to)) return `It's being sent already, so it can't go back to ${WITHDRAW_STATUS_WORD[to]}.`;
  return null;
}

/** The record with a withdrawal moved (a cancel names why; "other" with its words). */
export function withMove(s: WithdrawStore, w: ShownWithdraw, to: WithdrawStatus, at: number, reason?: CancelReason, other = ""): WithdrawStore {
  const sample = w.moved ? w.moved.from : w.status;
  const move: Move = { day: w.day, from: sample, to, at };
  if (to !== "in-progress" && w.startedAt) move.started = w.startedAt;
  if (to === "cancelled") {
    move.reason = reason ?? "other";
    move.other = (move.reason === "other" ? other.trim() : "").slice(0, CANCEL_OTHER_MAX);
  }
  return { v: 1, moves: { ...s.moves, [w.id]: move } };
}

/** Why a cancel can't be sent yet, or null. */
export function cancelProblemOf(reason: CancelReason | null, other: string): string | null {
  if (!reason) return "Pick why it's cancelled.";
  if (reason === "other" && !other.trim()) return "Say why it's cancelled.";
  if (other.length > CANCEL_OTHER_MAX) return `Keep it to ${CANCEL_OTHER_MAX} characters.`;
  return null;
}

/** Finance Analytics' payout counts with the admin's moves on the requests asked for in `r`. */
export function payoutsWithMoves(p: Payouts, s: WithdrawStore, r: DayRange): Payouts {
  const out = { ...p };
  const bucket = (x: WithdrawStatus): "cancelled" | "inProgress" | "complete" => (x === "cancelled" ? "cancelled" : x === "complete" ? "complete" : "inProgress");
  for (const m of Object.values(s.moves)) {
    if (m.day < r.from || m.day > r.to) continue;
    const a = bucket(m.from);
    const b = bucket(m.to);
    if (a === b) continue;
    out[a] = Math.max(0, out[a] - 1);
    out[b] += 1;
  }
  return out;
}

// ── Words ────────────────────────────────────────────────────────────────────

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number) => String(n).padStart(2, "0");
/** "12-Jan-2025", the Figma's date. */
export function dayWords(at: number | null): string {
  if (at === null) return "";
  const d = new Date(at);
  return `${pad(d.getDate())}-${MONTHS[d.getMonth()]}-${d.getFullYear()}`;
}
/** "12:12:30 AM". */
export const clockWords = (at: number) => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" });
/** "12-Jan-2025 | 12:12:30 AM", the Figma's Date & Time. */
export const dateTimeWords = (at: number) => `${dayWords(at)} | ${clockWords(at)}`;

const CENTS = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** "$300.00". */
export const usdWords = (cents: number) => `$${CENTS.format(cents / 100)}`;
/** What reaches the wallet: "300.00 USDT", "≈ 12,000.00 IDZ" (Get paid's own words). */
export function paidInWords(w: Pick<Withdraw, "cents" | "token">): string {
  const usd = (w.cents / 100).toFixed(2);
  const amount = formatAmount(payoutCoinAmount(usd, w.token), w.token);
  return w.token === "IDZ" ? `≈ ${amount}` : amount;
}
export const networkWords = (n: Network) => NETWORKS.find((x) => x.value === n)?.label ?? n;
/** "0x7a3f •••• •••• 9c21": a wallet address with its middle hidden (the Figma's masked details). */
export const maskedAddress = (a: string) => `${a.slice(0, 6)} •••• •••• ${a.slice(-4)}`;
/** "USDT · Base Sepolia (Testnet)": the list's Method. */
export const methodWords = (w: Pick<Withdraw, "token" | "network">) => `${w.token} · ${networkWords(w.network)}`;
export const cancelWords = (c: NonNullable<Withdraw["cancel"]>) => (c.reason === "other" && c.other ? c.other : CANCEL_REASON_WORD[c.reason]);

/** The first and last name a person's name gives (the Figma's First Name · Last Name). */
export function namePartsOf(p: Person): { first: string; last: string } {
  const [first, ...rest] = p.name.split(" ");
  return { first, last: rest.join(" ") };
}

/** The line under a status in the list: when it was sent, when it began, or why it was cancelled. */
export function statusLineOf(w: ShownWithdraw): string | null {
  if (w.status === "complete" && w.sentAt) return `Sent ${dayWords(w.sentAt)}`;
  if (w.status === "in-progress" && w.startedAt) return `Since ${dayWords(w.startedAt)}`;
  if (w.status === "cancelled" && w.cancel) return `On ${dayWords(w.cancel.at)}`;
  return null;
}

// ── Lists, counts and files ──────────────────────────────────────────────────

export type WithdrawFilters = { q: string; status: WithdrawStatus | "all" };
export const NO_WITHDRAW_FILTERS: WithdrawFilters = { q: "", status: "all" };

/** The rows a search and the Status filter keep: the creator's name or email, or the Transaction ID. */
export function filterWithdrawals(rows: readonly ShownWithdraw[], f: WithdrawFilters): ShownWithdraw[] {
  const words = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((w) => {
    if (f.status !== "all" && w.status !== f.status) return false;
    if (!words.length) return true;
    const p = personOf(w.person);
    const hay = `${p.name} ${p.email} ${w.id}`.toLowerCase();
    return words.every((x) => hay.includes(x));
  });
}

export type WithdrawCounts = Record<WithdrawStatus, number> & { total: number; cents: number; sentCents: number };
/** How many stand where, the dollars asked for (cancelled ones left out) and the dollars sent. */
export function countsOf(rows: readonly ShownWithdraw[]): WithdrawCounts {
  const c: WithdrawCounts = { requested: 0, "in-progress": 0, complete: 0, cancelled: 0, total: rows.length, cents: 0, sentCents: 0 };
  for (const w of rows) {
    c[w.status] += 1;
    if (w.status !== "cancelled") c.cents += w.cents;
    if (w.status === "complete") c.sentCents += w.cents;
  }
  return c;
}

export type ExportKind = "pdf" | "csv" | "xlsx";

const HEAD = [
  "Name",
  "First Name",
  "Last Name",
  "Email",
  "Transaction ID",
  "Method",
  "Network",
  "Wallet Name",
  "Wallet Address",
  "Token",
  "Amount (USD)",
  "Paid In",
  "Date & Time",
  "Status",
  "Address",
  "City",
  "Post Code",
  "Country",
] as const;

function cellsOf(w: ShownWithdraw, kind: ExportKind): Cell[] {
  const p = personOf(w.person);
  const { first, last } = namePartsOf(p);
  return [
    p.name,
    first,
    last,
    p.email,
    w.id,
    "Crypto wallet",
    networkWords(w.network),
    w.wallet.label,
    w.wallet.address,
    w.token,
    kind === "pdf" ? usdWords(w.cents) : w.cents / 100,
    paidInWords(w),
    dateTimeWords(w.at),
    w.status === "cancelled" && w.cancel ? `Cancelled: ${cancelWords(w.cancel)}` : WITHDRAW_STATUS_WORD[w.status],
    p.address,
    p.city ?? "",
    p.postalCode,
    p.country,
  ];
}

/** "ideeza-withdraw-requests-2026-12-20.csv". */
export const exportNameOf = (today: DayKey, kind: ExportKind) => `ideeza-withdraw-requests-${today}.${kind}`;

/** The Figma's "Payment Details" file of the rows shown: every column in a CSV or XLSX (the full wallet
 *  address, to pay from); the PDF keeps the columns a page holds. `period` is its line under the title. */
export function exportFileOf(rows: readonly ShownWithdraw[], kind: ExportKind, period: string, now: Date): Uint8Array {
  if (kind === "csv") return new TextEncoder().encode("\uFEFF" + csvOf([["Payment Details"], [period], [...HEAD], ...rows.map((w) => cellsOf(w, kind))]));
  if (kind === "xlsx") return xlsxOf([[...HEAD], ...rows.map((w) => cellsOf(w, kind))], "Payment Details", now);
  // Widths in points: the landscape page holds 770 with 6 between columns; the full wallet address fits.
  const cols: PdfColumn[] = [
    ["Name", 100],
    ["Transaction ID", 70],
    ["Method", 130],
    ["Wallet Address", 190],
    ["Amount", 60, true],
    ["Date & Time", 110],
    ["Status", 60],
  ];
  const body: PdfRow[] = rows.map((w) => ({
    cells: [personOf(w.person).name, w.id, methodWords(w), w.wallet.address, usdWords(w.cents), dateTimeWords(w.at), WITHDRAW_STATUS_WORD[w.status]],
  }));
  return pdfOf(cols, body, `Payment Details · ${period}`, "No withdrawal requests in this period.");
}

/** One request's Payment Details as a PDF: every fact, the full wallet address included. */
export function requestPdfOf(w: ShownWithdraw): Uint8Array {
  const p = personOf(w.person);
  const { first, last } = namePartsOf(p);
  const rows: [string, string][] = [
    ["Name", p.name],
    ["Email", p.email],
    ["Transaction ID", w.id],
    ["Requested Amount", usdWords(w.cents)],
    ["Paid In", paidInWords(w)],
    ["Status", WITHDRAW_STATUS_WORD[w.status]],
    ["Requested on", dateTimeWords(w.at)],
    ...(w.startedAt ? ([["In Progress since", dateTimeWords(w.startedAt)]] as [string, string][]) : []),
    ...(w.sentAt ? ([["Sent on", dateTimeWords(w.sentAt)]] as [string, string][]) : []),
    ...(w.cancel ? ([["Cancelled", `${dateTimeWords(w.cancel.at)}: ${cancelWords(w.cancel)}`]] as [string, string][]) : []),
    ["Method", "Crypto wallet"],
    ["Wallet Name", w.wallet.label],
    ["Network", networkWords(w.network)],
    ["Wallet Address", w.wallet.address],
    ["First Name", first],
    ["Last Name", last],
    ["Address", p.address],
    ["City", p.city ?? ""],
    ["Post Code", p.postalCode],
    ["Country", p.country],
  ];
  return pdfOf([["Detail", 130], ["Value", 600]], rows.map(([k, v]) => ({ cells: [k, v] })), `Payment Details · ${w.id}`, "");
}

/** "ideeza-withdrawal-WD7K2M9QX4LP.pdf". */
export const requestFileNameOf = (w: Pick<Withdraw, "id">) => `ideeza-withdrawal-${w.id}.pdf`;
