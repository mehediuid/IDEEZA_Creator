// Send to Manufacture money and dates (plan PtdgLH9oLasNaaMdcNmaQP). Money is whole US cents
// (types.ts); the Figma writes whole dollars without ".00" ("$1,000") and the rest with two
// decimals ("$1,248.45"), and a credit with a true minus sign ("−$80").
// Pure, no imports.

export const MINUTE_MS = 60 * 1000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

/** "$1,248.45", "$1,000", "−$80". */
export function usd(cents: number): string {
  const neg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const whole = Math.floor(abs / 100);
  const rest = abs % 100;
  const body = `$${whole.toLocaleString("en-US")}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`;
  return neg ? `−${body}` : body;
}

/** Always two decimals: "$18.30", "$0.00", "−$80.00". For Charge Details and price lines. */
export function usd2(cents: number): string {
  const neg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const body = `$${Math.floor(abs / 100).toLocaleString("en-US")}.${String(abs % 100).padStart(2, "0")}`;
  return neg ? `−${body}` : body;
}

/** A summary line with its sign: "+$100", "−$80", "$28" (no sign for a plain charge). */
export function signedUsd(cents: number, plus = false): string {
  if (cents < 0) return usd(cents);
  return plus ? `+${usd(cents)}` : usd(cents);
}

/** Dollars typed in a field → cents; null when it isn't a positive amount with at most 2 decimals. */
export function centsOf(typed: string): number | null {
  const t = typed.trim().replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(t)) return null;
  const n = Math.round(Number(t) * 100);
  return n > 0 ? n : null;
}

/** Cents back to what a field shows: 150000 → "1500", 4250 → "42.50", 0 → "". */
export function typedOf(cents: number): string {
  if (!cents) return "";
  return cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100);
}

/** "22 Oct 2026". */
export const dateText = (ms: number): string =>
  new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** "22 Oct 2026, 3:32 AM". */
export function dateTimeText(ms: number): string {
  const d = new Date(ms);
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
  return `${dateText(ms)}, ${time}`;
}

/** "Jun 20" (the order header's chips). */
export const dayMonth = (ms: number): string => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** "14 Dec - 30 Dec" (a request's Timeline). */
export const rangeText = (from: number, to: number): string => {
  const f = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return `${f(from)} - ${f(to)}`;
};

/** Start of the local day. */
export function dayStart(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** `ms` + n local days (DST-safe). */
export function addDays(ms: number, n: number): number {
  const d = new Date(ms);
  d.setDate(d.getDate() + n);
  return d.getTime();
}

/** Whole days left until `ms` (0 once it has passed). */
export const daysLeft = (ms: number, now: number): number => Math.max(0, Math.ceil((ms - now) / DAY_MS));

/** "5 pcs", "1 pc". */
export const pcs = (n: number): string => `${n.toLocaleString("en-US")} ${n === 1 ? "pc" : "pcs"}`;

/** "1.2 MB", "48 KB", "620 B". */
export function sizeText(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1).replace(/\.0$/, "")} MB`;
  if (bytes >= 1_000) return `${Math.round(bytes / 1_000)} KB`;
  return `${bytes} B`;
}
