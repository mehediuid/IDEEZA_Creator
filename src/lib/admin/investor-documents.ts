// Investor › Documents (Figma Super Admin V2 › Investor › Documents, 2188:74209).
//
// What IDEEZA sent to its investors: one row for each sending, with who it went to (name and email), the
// investor's type, its owner (the Super Admin or an Admin), its files and the day. The admin sends new
// documents from the page. It is Service Provider › Documents for investors: the same rules, fields and
// checks (documents.ts), with the investor's type where that page has the provider's.
//
// Prototype only: the sends are samples made of Investor › Contact's own investors (investor-contacts.ts,
// the same people as Investor › Analytics). Each got their investment papers on the day they invested
// (the share purchase agreement and certificate, and the IDZ token agreement when they bought tokens),
// everyone who held shares then got the annual report for 2025 and the quarterly report for Q3 2026, and
// the two who sold every share got the transfer's confirmation. A sample file has a name and a size but
// nothing in it. What the admin sends is kept in this browser (ideeza:admin:investor-documents).
//
// Fixed from the Figma (owner 2026-12-18; the decisions are in HANDOFF): as on Service Provider ›
// Documents — the Creator filter is the Owner, as the column is; the Attachment column counts the files
// (every send carries one); the send dialog's first field is the investor's name (it said "Service
// provider Name"), its type menu has no "All", and its button reads "Send documents" (it said "Add Now").
// Each row is its own investor and day (the Figma repeated PCBix LLC and Nick Rough).
//
// Relative imports only (node:test loads this).

import { addDays, dayKey, type DayKey } from "../blog/date-range";
import {
  ADMIN_COLOR,
  atOn,
  initialsOf,
  sampleFileOf,
  storeOf,
  type AdminDocumentsStore,
  type DocumentSend,
  type Owner,
  type SendForm,
} from "./documents";
import { sampleRecordsOf, type ContactRecord, type InvestorContact } from "./investor-contacts";
import { INVESTOR_TYPES, seedColorOf, type InvestorType } from "./investors-data";
import { unit } from "./dashboard-data";

export { INVESTOR_TYPES, type InvestorType } from "./investors-data";

export const INVESTOR_DOCS_KEY = "ideeza:admin:investor-documents";
export type InvestorSend = DocumentSend<InvestorType>;
export type InvestorDocsStore = AdminDocumentsStore<InvestorType>;
export type InvestorSendForm = SendForm<InvestorType>;

/** What this browser holds, or nothing when it holds something else. */
export const investorDocsStoreOf = (raw: unknown): InvestorDocsStore => storeOf<InvestorType>(raw, INVESTOR_TYPES);

/** Everyone held shares on these days and got the report. */
const ANNUAL_REPORT_DAY: DayKey = "2026-01-20";
const Q3_REPORT_DAY: DayKey = "2026-10-20";

/** A document sent to many is one file, with one size; papers made for one investor have their own. */
type Pack = { files: readonly string[]; owner: Owner; own?: boolean };

const INVESTMENT: Pack = { files: ["Share purchase agreement.pdf", "Share certificate.pdf"], owner: "admin", own: true };
const TOKENS: Pack = { files: ["IDZ token purchase agreement.pdf"], owner: "admin", own: true };
const ANNUAL: Pack = { files: ["IDEEZA annual report 2025.pdf", "Financial statements 2025.xlsx"], owner: "super" };
const QUARTER: Pack = { files: ["Investor update, Q3 2026.pdf"], owner: "super" };
const TRANSFER: Pack = { files: ["Share transfer confirmation.pdf"], owner: "admin", own: true };

/** Every sample send against today, oldest first. An investor renamed on Investor › Contact reads as they are
 *  there now; one deleted there keeps what was sent to them. */
export function investorSampleSends(today: DayKey, people: readonly Pick<ContactRecord, "id" | "name" | "email" | "type">[] = []): InvestorSend[] {
  const now = new Map(people.map((p) => [p.id, p] as const));
  const out: Omit<InvestorSend, "id">[] = [];
  for (const r of sampleRecordsOf(today)) {
    const color = seedColorOf(r.id);
    const who = now.get(r.id) ?? r;
    const joined = r.holders.reduce<DayKey>((a, h) => (h.on < a ? h.on : a), r.holders[0].on);
    const send = (pack: Pack, day: DayKey, seed: string, bulk = false) => {
      if (day > today) return;
      out.push({
        name: who.name,
        email: who.email,
        kind: who.type,
        owner: pack.owner,
        files: pack.files.map((f) => sampleFileOf(f, pack.own ? `${r.id}:${seed}` : "investors")),
        at: atOn(day, bulk ? seed : `${r.id}:${seed}`),
        day,
        initials: initialsOf(who.name),
        color,
        sample: true,
      });
    };
    // The papers a day or two after the money came in.
    const papers = addDays(joined, 1 + Math.floor(unit(`${r.id}:papers`) * 2));
    send(INVESTMENT, papers, "investment");
    if (r.crypto) send(TOKENS, papers, "tokens");
    // The reports to everyone who held shares on the day.
    const held = (day: DayKey) => joined < day && (!r.closedOn || r.closedOn > day);
    if (held(ANNUAL_REPORT_DAY)) send(ANNUAL, ANNUAL_REPORT_DAY, "annual", true);
    if (held(Q3_REPORT_DAY)) send(QUARTER, Q3_REPORT_DAY, "q3", true);
    if (r.closedOn) send(TRANSFER, addDays(r.closedOn, 2), "transfer");
  }
  out.sort((a, b) => a.at - b.at);
  return out.map((s, i) => ({ ...s, id: `idoc-${1001 + i}` }));
}

/** Every send, newest first: the samples and what the admin sent in this browser. `people`: the contact
 *  list, so a send to someone on it wears their colour. */
export function investorSendsOf(store: InvestorDocsStore, today: DayKey, people: readonly Pick<InvestorContact, "id" | "name" | "type" | "email" | "initials" | "color">[] = []): InvestorSend[] {
  const mine = store.sent.map((s): InvestorSend => {
    const p = people.find((c) => c.email === s.email);
    return { ...s, day: dayKey(s.at), initials: p?.initials ?? initialsOf(s.name), color: p?.color ?? ADMIN_COLOR, sample: false };
  });
  return [...investorSampleSends(today, people), ...mine].sort((a, b) => b.at - a.at);
}

/** The investor on the contact list with this email, if one has it: the send dialog fills their name and type. */
export function investorByEmail(people: readonly Pick<ContactRecord, "email" | "name" | "type">[], email: string): { name: string; kind: InvestorType } | null {
  const e = email.trim().toLowerCase();
  const p = e ? people.find((c) => c.email === e) : undefined;
  return p ? { name: p.name, kind: p.type } : null;
}
