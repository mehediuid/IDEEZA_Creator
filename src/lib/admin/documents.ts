// Service Provider › Documents (Figma Super Admin V2 › Ducuments, 2065:73222).
//
// What IDEEZA sent to its service providers, freelancers and manufacturers: one row for each sending,
// with who it went to (name and email), the provider's type, its owner (the Super Admin or an Admin),
// its files and the day. The admin sends new documents from the page: name, email, type, owner, files.
//
// Prototype only: the sends are samples made of the creator side's own sample people — the ten
// freelancers (their own emails), the eight manufacturers (their contact's email) and four former ones. Each got IDEEZA's
// agreement pack when they joined, everyone got the November terms update on one day, and some got
// more (a factory audit, tax forms, a shipping guide). A sample file has a name and a size but nothing
// in it, so it can't be opened. What the admin sends is kept in this browser (ideeza:admin:documents)
// with its files, which open. Days are worked out against one fixed day, never the clock, so the page
// reads the same on every visit.
//
// Fixed from the Figma (owner 2026-12-17 "documents"; the decisions are in HANDOFF):
// - The Creator filter and the Owner column are one thing: the filter is named Owner, as the column
//   and the send dialog's field are (in IDEEZA a creator is someone who makes products).
// - The send dialog's type menu has no "All" (a send goes to one provider), and each field's empty
//   words say what it is (the Figma's type field said "Select owner", the email "Enter name here").
// - A send carries at least one file (its dialog is for uploading documents), so the Attachment column
//   counts them ("3 files") instead of the Figma's Yes / No.
// - The dialog's button reads "Send documents" (the Figma's "Add Now"): it sends, as its title says.
// - Each row is its own provider and day (the Figma repeated PCBix LLC, Nick Rough and one email).
//
// Relative imports only (node:test loads this).

import { addDays, dateOf, dayKey, type DayKey, type DayRange } from "../blog/date-range";
import { FREELANCERS } from "../freelance/people";
import { MANUFACTURERS } from "../manufacturing/manufacturers";
import { unit } from "./dashboard-data";
import { FORMER_WORKERS, joinedOnOf, recordStartOf } from "./provider-work";
import { SAMPLE_ANCHOR } from "./sample-day";
import { emailOf } from "./words";

export { joinedOnOf };

export { momentWords } from "./reports";

// ── Words ────────────────────────────────────────────────────────────────────

export type ProviderKind = "freelancer" | "manufacturer";
/** The Figma's Service provider type menu order. */
export const KINDS: readonly ProviderKind[] = ["freelancer", "manufacturer"];
export const KIND_WORD: Record<ProviderKind, string> = { freelancer: "Freelancer", manufacturer: "Manufacturer" };

export type Owner = "super" | "admin";
/** The Figma's Owner menu order. */
export const OWNERS: readonly Owner[] = ["super", "admin"];
export const OWNER_WORD: Record<Owner, string> = { super: "Super Admin", admin: "Admin" };

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** "1.2 MB", "48 KB", "620 B". */
export function sizeWords(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1).replace(/\.0$/, "")} MB`;
  if (bytes >= 1_000) return `${Math.round(bytes / 1_000)} KB`;
  return `${bytes} B`;
}

/** "PDF", "JPG" — a file's kind. */
export function extOf(name: string): string {
  const ext = name.includes(".") ? (name.split(".").pop() ?? "") : "";
  return ext.toUpperCase() || "FILE";
}

// ── A send ───────────────────────────────────────────────────────────────────

/** A file of a send. `url` holds what this browser kept of it (a picture shrunk, a small file whole);
 *  a sample file, or one too big for this browser, has none and can't be opened. */
export type DocFile = { name: string; size: number; type: string; url?: string };

/** What the admin sent, as kept in this browser. `K` is who it went to: a service provider's type here,
 *  an investor's on Investor › Documents (investor-documents.ts), which shares these rules. */
export type SentRecord<K extends string = ProviderKind> = {
  id: string;
  name: string;
  email: string;
  kind: K;
  owner: Owner;
  files: DocFile[];
  /** When it was sent (ms). */
  at: number;
};

export type DocumentSend<K extends string = ProviderKind> = SentRecord<K> & {
  day: DayKey;
  initials: string;
  /** The avatar colour, a DS token: the provider's own when it is one of the sample people. */
  color: string;
  /** One of the panel's sample sends (its files have nothing in them). */
  sample: boolean;
};

export type AdminDocumentsStore<K extends string = ProviderKind> = { v: 1; sent: SentRecord<K>[] };
export const EMPTY_DOCUMENTS: AdminDocumentsStore<never> = { v: 1, sent: [] };
export const STORE_KEY = "ideeza:admin:documents";

const isFile = (f: unknown): f is DocFile =>
  !!f && typeof f === "object" && typeof (f as DocFile).name === "string" && typeof (f as DocFile).size === "number" && typeof (f as DocFile).type === "string";

/** What this browser holds, or nothing when it holds something else. `kinds`: the types a send can go to. */
export function storeOf<K extends string = ProviderKind>(raw: unknown, kinds: readonly K[] = KINDS as unknown as readonly K[]): AdminDocumentsStore<K> {
  if (!raw || typeof raw !== "object" || (raw as { v?: unknown }).v !== 1) return EMPTY_DOCUMENTS;
  const list = (raw as { sent?: unknown }).sent;
  const sent = Array.isArray(list)
    ? list.filter(
        (s): s is SentRecord<K> =>
          !!s &&
          typeof s.id === "string" &&
          typeof s.name === "string" &&
          typeof s.email === "string" &&
          kinds.includes(s.kind) &&
          OWNERS.includes(s.owner) &&
          typeof s.at === "number" &&
          Array.isArray(s.files) &&
          s.files.every(isFile),
      )
    : [];
  return { v: 1, sent };
}

// ── The sample providers ─────────────────────────────────────────────────────

export type SampleProvider = { id: string; name: string; email: string; kind: ProviderKind; initials: string; color: string };

/** The creator side's sample freelancers and manufacturers, as the send dialog knows them, and the four
 *  former ones on Service Providers (they got their papers while they worked here). */
export const SAMPLE_PROVIDERS: readonly SampleProvider[] = [
  ...FREELANCERS.map((f) => ({ id: f.id, name: f.name, email: f.email, kind: "freelancer" as const, initials: f.initials, color: f.tone })),
  ...MANUFACTURERS.map((m) => ({ id: m.id, name: m.name, email: emailOf(m.contact), kind: "manufacturer" as const, initials: m.initials, color: m.tone })),
  ...FORMER_WORKERS.map((x) => ({ id: x.id, name: x.name, email: emailOf(x.contact ?? x.name), kind: x.kind, initials: initialsOf(x.name), color: x.tone })),
];

/** The sample provider with this email, if one has it. */
export const providerByEmail = (email: string): SampleProvider | null => {
  const e = email.trim().toLowerCase();
  return (e && SAMPLE_PROVIDERS.find((p) => p.email === e)) || null;
};

// ── The sample sends ─────────────────────────────────────────────────────────

/** The day the samples count back from (the panel's other samples use it too). */
const ANCHOR = SAMPLE_ANCHOR;
/** Everyone got the updated terms on one day. */
const TERMS_DAY: DayKey = "2026-11-20";

const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const JPG = "image/jpeg";
const TYPE_OF: Record<string, string> = { pdf: PDF, docx: DOCX, xlsx: XLSX, jpg: JPG, png: "image/png" };

/** `owner` null: either, by the provider. `own`: made for this one provider (a factory's audit), so
 *  its size is its own; every other document went to many as the same file, with one size. */
type Pack = { files: readonly string[]; owner: Owner | null; own?: boolean };

const ONBOARDING: Record<ProviderKind, Pack> = {
  freelancer: { files: ["IDEEZA Freelancer Agreement.pdf", "Non-disclosure agreement.pdf", "Payment and milestone guide.pdf"], owner: "admin" },
  manufacturer: { files: ["IDEEZA Manufacturer Agreement.pdf", "Quality and inspection checklist.pdf", "Packaging and labelling guide.pdf"], owner: "admin" },
};

const TERMS: Record<ProviderKind, Pack> = {
  freelancer: { files: ["Updated freelancer terms, November 2026.pdf"], owner: "super" },
  manufacturer: { files: ["Updated manufacturer terms, November 2026.pdf"], owner: "super" },
};

/** What some providers got besides before the terms update (one of its kind's, or none). */
const EXTRAS: Record<ProviderKind, readonly Pack[]> = {
  freelancer: [
    { files: ["Tax form W-8BEN.pdf"], owner: null },
    { files: ["Code of conduct.pdf", "How disputes are decided.pdf"], owner: null },
    { files: ["Hourly contracts and the work diary.pdf"], owner: null },
  ],
  manufacturer: [
    { files: ["Factory audit report.pdf", "Factory audit photos.jpg"], owner: null, own: true },
    { files: ["Payment terms 2026.pdf"], owner: null },
    { files: ["Shipping and customs guide.pdf", "HS codes for electronics.xlsx"], owner: null },
    { files: ["Supplier onboarding form.docx"], owner: null },
  ],
};

/** And after it, near the year's end (one of its kind's, or none). */
const LATE: Record<ProviderKind, readonly Pack[]> = {
  freelancer: [
    { files: ["Holiday payout schedule, December 2026.pdf"], owner: null },
    { files: ["Tax form W-8BEN.pdf"], owner: null },
  ],
  manufacturer: [
    { files: ["Payment terms 2027.pdf"], owner: null },
    { files: ["Holiday shipping cut-off dates.pdf"], owner: null },
    { files: ["Factory audit report.pdf", "Factory audit photos.jpg"], owner: null, own: true },
  ],
};

/** A sample file's size, by its kind: a picture is bigger than a short PDF. */
export function sampleFileOf(name: string, seed: string): DocFile {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const u = unit(`${seed}:${name}`);
  const size = ext === "jpg" || ext === "png" ? Math.round(1_400_000 + u * 2_600_000) : ext === "xlsx" ? Math.round(36_000 + u * 180_000) : Math.round(90_000 + u * 1_800_000);
  return { name, size, type: TYPE_OF[ext] ?? "application/octet-stream" };
}

/** A working hour on a day (9:00 to 17:45), as ms. */
export function atOn(day: DayKey, seed: string): number {
  const minutes = 9 * 60 + Math.floor(unit(`${seed}:time`) * 36) * 15;
  return dateOf(day).getTime() + minutes * 60_000;
}

const daysBetween = (a: DayKey, b: DayKey) => Math.round((dateOf(b).getTime() - dateOf(a).getTime()) / 86_400_000);

/** Every sample send, oldest first. */
function sampleSends(): DocumentSend[] {
  const out: Omit<DocumentSend, "id">[] = [];
  for (const p of SAMPLE_PROVIDERS) {
    // `bulk`: one send to everyone at one moment (the terms update).
    const send = (pack: Pack, day: DayKey, seed: string, bulk = false) => {
      const owner = pack.owner ?? (unit(`${p.id}:${seed}:owner`) < 0.5 ? "super" : "admin");
      const at = atOn(day, bulk ? seed : `${p.id}:${seed}`);
      out.push({
        name: p.name,
        email: p.email,
        kind: p.kind,
        owner,
        files: pack.files.map((f) => sampleFileOf(f, pack.own ? `${p.id}:${seed}` : "shared")),
        at,
        day,
        initials: p.initials,
        color: p.color,
        sample: true,
      });
    };
    // The agreement pack when they joined (those who were here before launch: in its first days).
    const joined = recordStartOf(p.id);
    const last = FORMER_WORKERS.find((x) => x.id === p.id)?.until ?? ANCHOR;
    send(ONBOARDING[p.kind], joined, "onboarding");
    send(TERMS[p.kind], TERMS_DAY, "terms", true);
    // One more before the terms update for some, one after it for some.
    const more = (packs: readonly Pack[], chance: number, from: DayKey, to: DayKey, seed: string) => {
      if (unit(`${p.id}:${seed}`) >= chance) return;
      const pack = packs[Math.floor(unit(`${p.id}:${seed}:pack`) * packs.length)];
      if (out.some((o) => o.email === p.email && o.files[0].name === pack.files[0])) return;
      send(pack, addDays(from, Math.floor(unit(`${p.id}:${seed}:day`) * (daysBetween(from, to) + 1))), seed);
    };
    more(EXTRAS[p.kind], 0.65, addDays(joined, 14), addDays(TERMS_DAY, -1), "extra");
    more(LATE[p.kind], 0.5, addDays(TERMS_DAY, 1), last, "late");
  }
  out.sort((a, b) => a.at - b.at);
  return out.map((s, i) => ({ ...s, id: `doc-${1001 + i}` }));
}

let samples: DocumentSend[] | null = null;
const SAMPLES = () => (samples ??= sampleSends());

// ── The page's rows ──────────────────────────────────────────────────────────

/** "NR" from "Nick Rough", "PC" from "PrecisionCircuit Co.". */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter((w) => /[a-z]/i.test(w));
  return ((words[0]?.[0] ?? "") + (words[1]?.[0] ?? "")).toUpperCase() || "?";
}

/** The avatar colour of someone the panel has no colour for. */
export const ADMIN_COLOR = "var(--color-violet-600)";

/** Every send, newest first: the samples and what the admin sent in this browser. */
export function sendsOf(store: AdminDocumentsStore): DocumentSend[] {
  const mine = store.sent.map((s): DocumentSend => {
    const p = providerByEmail(s.email);
    return { ...s, day: dayKey(s.at), initials: p?.initials ?? initialsOf(s.name), color: p?.color ?? ADMIN_COLOR, sample: false };
  });
  return [...SAMPLES(), ...mine].sort((a, b) => b.at - a.at);
}

export const sendOf = <K extends string>(rows: readonly DocumentSend<K>[], id: string) => rows.find((s) => s.id === id) ?? null;

/** The next send's id, after every one on the page. */
export function nextIdOf<K extends string>(rows: readonly DocumentSend<K>[], prefix = "doc"): string {
  const top = rows.reduce((n, s) => Math.max(n, Number(s.id.replace(/\D/g, "")) || 0), 1000);
  return `${prefix}-${top + 1}`;
}

// ── Search and filters ───────────────────────────────────────────────────────

export type DocFilters<K extends string = ProviderKind> = { q: string; kind: K | "all"; owner: Owner | "all"; range: DayRange | null };
export const NO_DOC_FILTERS: DocFilters<never> = { q: "", kind: "all", owner: "all", range: null };
export const isFiltered = <K extends string>(f: DocFilters<K>) => !!f.q.trim() || f.kind !== "all" || f.owner !== "all" || !!f.range;

/** By the provider's name or email, then the type, the owner and the days. */
export function filterSends<K extends string>(rows: readonly DocumentSend<K>[], f: DocFilters<K>): DocumentSend<K>[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter(
    (s) =>
      (!q || s.name.toLowerCase().includes(q) || s.email.includes(q)) &&
      (f.kind === "all" || s.kind === f.kind) &&
      (f.owner === "all" || s.owner === f.owner) &&
      (!f.range || (s.day >= f.range.from && s.day <= f.range.to)),
  );
}

// ── Sending ──────────────────────────────────────────────────────────────────

export const NAME_MAX = 80;
export const EMAIL_MAX = 254;
/** Files one send can carry. */
export const FILES_MAX = 10;
/** What a document can be. */
export const FILE_TYPES: readonly string[] = ["pdf", "docx", "xlsx", "jpg", "png"];
/** Bigger than this, a file isn't sent (a real mailbox refuses it too). */
export const FILE_BYTES_MAX = 25_000_000;

export type SendForm<K extends string = ProviderKind> = { name: string; email: string; kind: K | null; owner: Owner | null; files: DocFile[] };
export const EMPTY_SEND: SendForm<never> = { name: "", email: "", kind: null, owner: null, files: [] };

/** The form for sending more to someone who already got documents. */
export const sendFormFor = <K extends string>(s: Pick<DocumentSend<K>, "name" | "email" | "kind">): SendForm<K> => ({ ...EMPTY_SEND, name: s.name, email: s.email, kind: s.kind });

export type SendErrors = Partial<Record<"name" | "email" | "kind" | "owner" | "files", string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Why a file can't be added, or null. */
export function fileProblem(f: Pick<DocFile, "name" | "size">): string | null {
  const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
  if (!FILE_TYPES.includes(ext === "jpeg" ? "jpg" : ext)) return `${f.name}: only ${FILE_TYPES.join(", ")} files.`;
  if (f.size > FILE_BYTES_MAX) return `${f.name} is over 25 MB.`;
  return null;
}

/** What stops the send, field by field. */
export function sendErrors<K extends string>(f: SendForm<K>): SendErrors {
  const e: SendErrors = {};
  if (!f.name.trim()) e.name = "Type their name.";
  const email = f.email.trim().toLowerCase();
  if (!email) e.email = "Type their email.";
  else if (!EMAIL.test(email)) e.email = "Type the whole email, like name@example.com.";
  if (!f.kind) e.kind = "Pick their type.";
  if (!f.owner) e.owner = "Pick the owner.";
  if (f.files.length === 0) e.files = "Add at least one document.";
  else if (f.files.length > FILES_MAX) e.files = `Up to ${FILES_MAX} files.`;
  else {
    const bad = f.files.map(fileProblem).find(Boolean);
    if (bad) e.files = bad;
  }
  return e;
}

/** The record a valid form keeps, or null. */
export function sentOf<K extends string>(f: SendForm<K>, id: string, at: number): SentRecord<K> | null {
  if (!f.kind || !f.owner || Object.keys(sendErrors(f)).length) return null;
  return {
    id,
    name: f.name.trim().slice(0, NAME_MAX),
    email: f.email.trim().toLowerCase().slice(0, EMAIL_MAX),
    kind: f.kind,
    owner: f.owner,
    files: f.files.map((x) => ({ name: x.name, size: x.size, type: x.type, ...(x.url ? { url: x.url } : null) })),
    at,
  };
}

/** "3 files", the Attachment column. */
export const filesWords = (s: { files: readonly DocFile[] }) => plural(s.files.length, "file");
