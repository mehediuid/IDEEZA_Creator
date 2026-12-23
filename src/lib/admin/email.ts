// Email (Figma Super Admin V2 › "Email (Updated:15.10.2025)", 1050:139801): IDEEZA's support mailbox in the
// Super Admin panel — Inbox, Sent, Draft, Template, Groups and Trash, the New Message composer, replies and
// forwards.
//
// The mailbox is support@ideeza.com (the address the creator side already gives people: invoices, the phone's
// terms), so the people writing in are IDEEZA's own:
// - creators: Users › User Management's people (their emails), and the creators asking about a withdrawal
//   on Finance › Withdraw Request (that page's own request, amount and Transaction ID);
// - freelancers and manufacturers: Service Provider › Service Providers (a dispute from Dispute List, a
//   capability sent for review on Capabilities, a contract);
// - staff: Finance › Payroll's people (their @ideeza.com emails; a group of the PCB Technicians);
// - investors: Investor › Contact.
// Every sample mail is about something that really happens on the platform. A mail that names a withdrawal, a
// payslip, a report, a leave request, a payment or a dispute reads it from that page's own samples (the
// person, the number, the day), and all of them are dated back from the panel's sample day (sample-day.ts), at
// a working hour from a hash: a mail's day never moves, and it is listed once its moment has come.
//
// Sent also lists what the panel already sent by e-mail, read from those pages' own records (never copied):
// Service Provider › Documents and Investor › Documents sends (their files attached), and User Management's
// and Service Providers' invitations ("You're invited to IDEEZA"). A mail once sent doesn't change: an
// invitation keeps the Invitation template's words of its day, and stays in Sent when it is cancelled.
//
// What the admin does is kept in this browser (ideeza:admin:email, Prototype only: nothing leaves it): a mail,
// template or group the admin changed is stored whole under its id (null: deleted forever), new ones too. The
// samples stay code.
//
// Rules:
// - Delete moves a mail to Trash with its folder kept (the Trash tag says where it came from); Move to
//   Inbox / Draft / Sent puts it back; Delete Permanently asks first, and can be undone from its toast.
// - Sending lands in Sent at once; closing the composer with anything in it keeps a Draft.
// - Send needs someone to send to (an address or a group) and a subject or a message; addresses are checked;
//   a template's {Variable} left in the words holds it ("Replace {Amount} first.").
// - Groups: a sample group is made from the records as they stand, the admin's changes included (every PCB
//   Technician on Payroll today, every active manufacturer …), so "Total members" is that list's real count; once the admin edits it, it keeps the
//   members they set. A member is added by typing an address and pressing Enter; a wrong one says so.
// - Templates: IDEEZA's own (Invitation, KYC reminder, Payout sent, Document request, Investor update), each
//   with the {Variables} it needs; the composer's template menu lists the Template folder (one list).
//
// Relative imports only (node:test loads this).

import { addDays, dayKey, type DayKey } from "../blog/date-range";
import { atOn, sampleFileOf, sendsOf as providerSendsOf, plural, sizeWords, type AdminDocumentsStore, type DocFile, type DocumentSend } from "./documents";
import { investorSendsOf, type InvestorDocsStore, type InvestorSend } from "./investor-documents";
import { usersOf, type AdminUsersStore } from "./user-management";
import { providersOf, EMPTY_PROVIDERS, type AdminProvidersStore } from "./service-providers";
import { contactsOf, EMPTY_CONTACTS, type InvestorContactsStore } from "./investor-contacts";
import { staffOn } from "./staff";
import { BASE_WORLD, monthDrawOf, monthKeyOf, monthWords, shiftMonthKey, worksOn, type World } from "./payroll";
import { leaveDatesWords, leaveRequestsOf } from "./staff-leave";
import { EMPTY_REPORTS, reportsOf } from "./reports";
import { SAMPLE_ANCHOR } from "./sample-day";
import { disputesOf, EMPTY_DISPUTES } from "./disputes";
import { capabilitiesOf, EMPTY_CAPABILITIES, KIND_WORD as CAPABILITY_WORD } from "./capabilities";
import { withdrawalsOn, usdWords } from "./withdrawals";
import { personOf, rowsOn } from "./income";
import { FREELANCERS } from "../freelance/people";
import { SAMPLE_PROVIDERS } from "./documents";
import { panelDayWords } from "./words";
import { clockOf } from "./work-day";

export { plural, sizeWords };
export type MailFile = DocFile;

// ── Words ────────────────────────────────────────────────────────────────────

/** IDEEZA's support address: the mailbox this page is. */
export const SUPPORT: Party = { name: "IDEEZA Support", email: "support@ideeza.com" };

export type Box = "inbox" | "sent" | "draft";
export type Folder = Box | "template" | "groups" | "trash";
/** The rail's order (the Figma's). */
export const FOLDERS: readonly Folder[] = ["inbox", "sent", "draft", "template", "groups", "trash"];
export const FOLDER_WORD: Record<Folder, string> = { inbox: "Inbox", sent: "Sent", draft: "Draft", template: "Template", groups: "Groups", trash: "Trash" };
export const isFolder = (v: unknown): v is Folder => typeof v === "string" && (FOLDERS as readonly string[]).includes(v);

/** The panel's day form ("08-Sep-2026") and clock ("09:14 AM"). */
export const dayWords = (at: number) => panelDayWords(dayKey(at));
export function clockWords(at: number): string {
  const d = new Date(at);
  return clockOf(d.getHours() * 60 + d.getMinutes());
}
/** The reading pane's "08-Sep-2026 | 09:14 AM". */
export const momentWords = (at: number) => `${dayWords(at)} | ${clockWords(at)}`;
/** A forwarded mail's header line: "Tue, 14 Oct 2026 at 09:14 AM". */
export function headerDateWords(at: number): string {
  const d = new Date(at);
  const day = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  return `${day} at ${clockWords(at)}`;
}

/** "1 attachment", "2 attachments" (the Figma's "1 Attachments" / "2 Attchaments"). */
export const attachmentsWords = (n: number) => `${n} ${n === 1 ? "attachment" : "attachments"}`;
/** A subject, or the Figma's "(No Subject)". */
export const subjectWords = (s: string) => s.trim() || "(No Subject)";

// ── A mail ───────────────────────────────────────────────────────────────────

export type Party = { name: string; email: string };
/** A group as the mail went to it: its name and members then. */
export type GroupRef = { id: string; name: string; members: string[] };

export type Mail = {
  id: string;
  /** The folder it belongs to; in Trash it keeps this (the Trash tag) until moved back. */
  box: Box;
  /** Inbox: who wrote; Sent and Draft: IDEEZA. */
  from: Party;
  to: Party[];
  cc: string[];
  bcc: string[];
  group: GroupRef | null;
  subject: string;
  /** The message as the editor keeps it: paragraphs, bold, underline, quotes, lists, links, alignment. */
  body: string;
  files: MailFile[];
  at: number;
  /** Inbox mail only: read by the admin. */
  read: boolean;
  /** In Trash since; null: in its folder. */
  trashedAt: number | null;
  /** The template it was written from (its frame drawn round the words). */
  template: string | null;
  /** Where on the panel it was sent from, when not from here ("Service Provider › Documents"). */
  via: string | null;
  /** One of the page's samples (its files have nothing in them). */
  sample: boolean;
};

/** Where the mail is now: its folder, or Trash. */
export const placeOf = (m: Pick<Mail, "box" | "trashedAt">): Box | "trash" => (m.trashedAt !== null ? "trash" : m.box);

/** The list's Name: the sender for received mail; who it goes to for sent mail and drafts ("Draft" when
 *  nobody yet, the Figma's word for a draft with no one to send to). */
export function nameOf(m: Pick<Mail, "box" | "from" | "to" | "group">): string {
  if (m.box === "inbox") return m.group ? m.group.name : m.from.name;
  if (m.group) return m.group.name;
  if (m.to.length) return m.to.length > 1 ? `${m.to[0].name} +${m.to.length - 1}` : m.to[0].name;
  return "Draft";
}
/** The person (or group) the mail is with. */
export const counterpartOf = (m: Pick<Mail, "box" | "from" | "to">): Party | null => (m.box === "inbox" ? m.from : (m.to[0] ?? null));

// ── Text and the body ────────────────────────────────────────────────────────

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]);
/** Paragraphs from lines of plain words. */
export const paras = (...lines: string[]) => lines.map((l) => `<p>${escapeHtml(l)}</p>`).join("");

const ENTITY: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };
/** The body's words, one space between, for search and the two preview lines. */
export function textOf(html: string): string {
  return html
    .replace(/<\/(p|li|blockquote|h[1-6])>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (e) => ENTITY[e] ?? e)
    .replace(/\s+/g, " ")
    .trim();
}
export const isEmptyBody = (html: string) => textOf(html) === "";

/** The {Variables} still in the words. */
export function variablesOf(...texts: string[]): string[] {
  const out: string[] = [];
  for (const t of texts) for (const m of t.matchAll(/\{([A-Z][A-Za-z ]{0,30})\}/g)) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}
/** Each {Name} replaced, as an addressee's first name. */
export const fillVariable = (html: string, name: string, value: string) => html.split(`{${name}}`).join(escapeHtml(value));

/** "Kael" from "Kael Morrison". */
export const firstOf = (name: string) => name.trim().split(/\s+/)[0] ?? name;

// ── Addresses ────────────────────────────────────────────────────────────────

export const EMAIL_MAX = 254;
const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
export const isEmail = (s: string) => s.length <= EMAIL_MAX && EMAIL.test(s.trim());
/** The Figma's error, said for an address that isn't one. */
export const INVALID_EMAIL = "Invalid email. Please enter a valid one.";

/** A typed address checked against a list: the problem, or null when it can be added. */
export function addressProblemOf(typed: string, list: readonly string[]): string | null {
  const e = typed.trim().toLowerCase();
  if (!e) return null;
  if (!isEmail(e)) return INVALID_EMAIL;
  if (list.includes(e)) return "This address is already in the list.";
  return null;
}

/** Everyone the panel knows by address: the To field shows their name. */
export type Directory = ReadonlyMap<string, string>;

// ── Templates ────────────────────────────────────────────────────────────────

export type Template = {
  id: string;
  name: string;
  subject: string;
  body: string;
  files: MailFile[];
  /** A picture under the header (the Figma's banner). */
  banner: string | null;
  updatedAt: number;
  sample: boolean;
};

export const TEMPLATE_NAME_MAX = 60;
export const SUBJECT_MAX = 200;

/** IDEEZA's own templates (the Figma's "Investor" cards and Template 01–03 are these). */
function sampleTemplates(): Template[] {
  const at = (days: number, seed: string) => atOn(addDays(SAMPLE_ANCHOR, -days), seed);
  return [
    {
      id: "tpl-invitation",
      name: "Invitation",
      subject: "You're invited to IDEEZA",
      banner: "/og/ideeza-og.jpg",
      body: paras(
        "Hello {Name},",
        "You're invited to IDEEZA, where an idea becomes a real product: describe it, and IDEEZA draws the concept, the schematic, the board, the 3D model and the code. Sell it on the Marketplace or send it to a manufacturer.",
        "Here is a summary of your invitation:",
        "Plan: {Plan}",
        "The invitation works until: {Expiry date}",
        "Accept it from the button in this mail and sign up with this address. Looking forward to seeing what you make.",
        "Thank you from the IDEEZA family.",
        "Best regards,",
        "The IDEEZA team",
      ),
      files: [],
      updatedAt: at(120, "tpl-inv"),
      sample: true,
    },
    {
      id: "tpl-kyc",
      name: "KYC reminder",
      subject: "Verify your identity to get paid",
      banner: null,
      body: paras(
        "Hello {Name},",
        "You have money waiting on IDEEZA, but we can't send it until your identity is checked. It takes a few minutes in Settings › Get paid: a photo of your passport or national ID, and a proof of address.",
        "Please finish it within {Days left} days so your next withdrawal isn't held.",
        "Best regards,",
        "IDEEZA Support",
      ),
      files: [],
      updatedAt: at(64, "tpl-kyc"),
      sample: true,
    },
    {
      id: "tpl-payout",
      name: "Payout sent",
      subject: "Your withdrawal is on its way",
      banner: null,
      body: paras(
        "Hello {Name},",
        "We sent your withdrawal of {Amount} in {Token} on {Network}.",
        "Transaction ID: {Transaction ID}",
        "It reaches your wallet once the network confirms it, usually within a few minutes. If it hasn't arrived in a day, reply to this mail with the Transaction ID.",
        "Best regards,",
        "IDEEZA Support",
      ),
      files: [],
      updatedAt: at(40, "tpl-payout"),
      sample: true,
    },
    {
      id: "tpl-documents",
      name: "Document request",
      subject: "We need a document from you",
      banner: null,
      body: paras(
        "Hello {Name},",
        "To keep your account in good standing we need one more document from you: {Document}.",
        "Please reply to this mail with it attached by {Due date}. PDF, JPG or PNG are fine.",
        "Best regards,",
        "IDEEZA Support",
      ),
      files: [],
      updatedAt: at(33, "tpl-docs"),
      sample: true,
    },
    {
      id: "tpl-investor",
      name: "Investor update",
      subject: "IDEEZA investor update, {Quarter}",
      banner: null,
      body: paras(
        "Dear {Name},",
        "Our update for {Quarter} is attached: what we shipped, how many creators joined, revenue and what comes next.",
        "We're happy to walk you through it on a call. Reply to this mail with a time that suits you.",
        "Best regards,",
        "The IDEEZA team",
      ),
      files: [sampleFileOf("Investor update, Q3 2026.pdf", "investors")],
      updatedAt: at(63, "tpl-investor"),
      sample: true,
    },
  ];
}

// ── Groups ───────────────────────────────────────────────────────────────────

export type Group = {
  id: string;
  name: string;
  /** Addresses, lower case. */
  members: string[];
  /** How a sample group is made from the records; null once the admin edited it, or made it here. */
  source: string | null;
  updatedAt: number;
  sample: boolean;
};

export const GROUP_NAME_MAX = 60;

/** The records the groups and the addresses are made from: the samples, unless the page hands its own. */
export type PeopleSources = { providers?: AdminProvidersStore; investors?: InvestorContactsStore; payroll?: World };

/** The sample groups, made from the records on `today`. */
function sampleGroups(today: DayKey, src: PeopleSources = {}): Group[] {
  const staff = staffOn(today, src.payroll ?? BASE_WORLD).members.filter((m) => m.joined <= today && (!m.left || m.left >= today));
  const techs = (craft: "pcb" | "3d") =>
    staff.filter((m) => (m.roleType === "technician" || m.roleType === "super-technician") && m.crafts.includes(craft)).map((m) => m.email);
  const heads = staff.filter((m) => m.roleType === "admin").map((m) => m.email);
  const providers = providersOf(src.providers ?? EMPTY_PROVIDERS, today).filter((p) => p.status === "active" || p.status === "reopened");
  const investors = contactsOf(src.investors ?? EMPTY_CONTACTS, today).filter((c) => !c.closedOn);
  const at = atOn(addDays(SAMPLE_ANCHOR, -45), "groups");
  const g = (id: string, name: string, members: string[], source: string): Group => ({
    id,
    name,
    members: [...new Set(members.map((e) => e.toLowerCase()))],
    source,
    updatedAt: at,
    sample: true,
  });
  return [
    g(
      "grp-investors",
      "Investors",
      investors.map((c) => c.email),
      "Every investor holding shares on Investor › Contact",
    ),
    g(
      "grp-manufacturers",
      "Manufacturers",
      providers.filter((p) => p.kind === "manufacturer").map((p) => p.email),
      "Every active manufacturer on Service Providers",
    ),
    g(
      "grp-freelancers",
      "Freelancers",
      providers.filter((p) => p.kind === "freelancer").map((p) => p.email),
      "Every active freelancer on Service Providers",
    ),
    g("grp-pcb", "PCB Technicians", techs("pcb"), "Every PCB Technician and Super Technician on Payroll"),
    g("grp-3d", "3D Module Technicians", techs("3d"), "Every 3D Module Technician and Super Technician on Payroll"),
    g("grp-heads", "Department Heads", heads, "Every department head on Payroll"),
  ];
}

export const groupRefOf = (g: Pick<Group, "id" | "name" | "members">): GroupRef => ({ id: g.id, name: g.name, members: [...g.members] });

// ── The sample mail ──────────────────────────────────────────────────────────

const file = (name: string, seed: string) => sampleFileOf(name, seed);
const party = (name: string, email: string): Party => ({ name, email: email.toLowerCase() });

type Seed = Omit<Mail, "cc" | "bcc" | "trashedAt" | "template" | "via" | "sample" | "group" | "read"> &
  Partial<Pick<Mail, "cc" | "bcc" | "trashedAt" | "template" | "via" | "group" | "read">>;
const mail = (s: Seed): Mail => ({ cc: [], bcc: [], trashedAt: null, template: null, via: null, group: null, read: true, ...s, sample: true });

let MAIL_CACHE: Mail[] | null = null;
/** Every sample of Inbox, Draft, Trash and the admin's own sent replies, against the sample day. */
function sampleMail(): Mail[] {
  if (MAIL_CACHE) return MAIL_CACHE;
  const today = SAMPLE_ANCHOR;
  const out: Mail[] = [];
  const at = (days: number, seed: string) => atOn(addDays(today, -days), seed);
  const users = usersOf({ v: 1, changes: {}, invites: [] }, today).filter((u) => u.status === "active" || u.status === "inactive");
  const user = (i: number) => users[i % users.length];
  const providers = providersOf(EMPTY_PROVIDERS, today);
  const freelancers = providers.filter((p) => p.kind === "freelancer" && (p.status === "active" || p.status === "reopened"));
  const manufacturers = providers.filter((p) => p.kind === "manufacturer" && (p.status === "active" || p.status === "reopened"));
  const investors = contactsOf(EMPTY_CONTACTS, today).filter((c) => !c.closedOn);
  // Investor › Documents sent the Q3 update to everyone holding shares on its day.
  const heldOnQ3 = investors.filter((c) => c.holders.some((h) => h.on < "2026-10-20"));
  const staff = staffOn(today).members.filter((m) => m.joined <= today && (!m.left || m.left >= today));
  const pcbGroup = sampleGroups(today).find((g) => g.id === "grp-pcb")!;
  const staffById = new Map(staff.map((m) => [m.id, m] as const));
  const pcbTech = staff.find((m) => m.roleType === "technician" && m.crafts[0] === "pcb") ?? staff[0];
  const me = SUPPORT;

  // 1. A creator asks about a withdrawal being sent (Finance › Withdraw Request's own request).
  const wdDay = addDays(today, -1);
  const wd = withdrawalsOn(wdDay, today).find((w) => w.status === "in-progress") ?? withdrawalsOn(wdDay, today)[0];
  if (wd) {
    const p = personOf(wd.person);
    out.push(
      mail({
        id: "in-withdrawal",
        box: "inbox",
        from: party(p.name, p.email),
        to: [me],
        subject: `Where is my withdrawal ${wd.id}?`,
        body: paras(
          "Hello IDEEZA team,",
          `I asked for a withdrawal of ${usdWords(wd.cents)} in ${wd.token} yesterday and it still says it is being sent. The Transaction ID is ${wd.id}.`,
          "Could you tell me when it will reach my wallet?",
          `Thanks, ${p.name.split(" ")[0]}`,
        ),
        files: [],
        at: at(0, "in-withdrawal"),
        read: false,
      }),
    );
  }

  // 2. A creator sends the identity documents Get paid asks for.
  const kyc = users.find((u) => !u.verified) ?? user(2);
  out.push(
    mail({
      id: "in-kyc",
      box: "inbox",
      from: party(kyc.name, kyc.email),
      to: [me],
      subject: "My identity documents for Get paid",
      body: paras(
        "Hi,",
        "Settings › Get paid asked me to verify my identity before my first withdrawal. My passport and a bank statement as proof of address are attached.",
        "Please let me know if you need anything else.",
        kyc.name,
      ),
      files: [file("Passport.jpg", `kyc:${kyc.id}`), file("Proof of address.pdf", `kyc:${kyc.id}`)],
      at: at(3, "in-kyc"),
      read: false,
    }),
  );

  // 3. A creator writes about the dispute on their order (Service Provider › Dispute List).
  // One the creator opened that IDEEZA hasn't answered yet (New), the newest opened by then.
  const disputeAt = at(1, "in-dispute");
  const dispute = disputesOf(EMPTY_DISPUTES, today)
    .filter((c) => c.status === "new" && c.messages[0]?.from === "user" && c.messages[0].at < disputeAt)
    .sort((a, b) => b.messages[0].at - a.messages[0].at)[0];
  if (dispute) {
    const claim = dispute.messages[0];
    const on = dispute.contract.orderId ? `order ${dispute.contract.orderId}` : `contract ${dispute.contract.id}`;
    out.push(
      mail({
        id: "in-dispute",
        box: "inbox",
        from: party(dispute.user.name, dispute.user.email),
        to: [me],
        subject: `Dispute ${dispute.id} on ${on}`,
        body: paras(
          "Hello,",
          `I opened dispute ${dispute.id} on ${on} (${dispute.contract.title}) with ${dispute.provider.name}. The reason: ${dispute.reason}.`,
          claim.files.length
            ? "The files I added to the case are attached here too. Could someone from IDEEZA look at it soon?"
            : "Could someone from IDEEZA look at it soon?",
          `Thank you, ${dispute.user.first}`,
        ),
        files: claim.files.map((f) => ({ name: f.name, size: f.size, type: f.type })),
        at: disputeAt,
      }),
    );
  }

  // 4. A manufacturer sends a capability for review (Service Provider › Capabilities).
  const cap = capabilitiesOf(EMPTY_CAPABILITIES).find((c) => c.status === "pending");
  if (cap) {
    const sp = SAMPLE_PROVIDERS.find((p) => p.name === cap.name);
    if (sp) {
      out.push(
        mail({
          id: "in-capability",
          box: "inbox",
          from: party(cap.name, sp.email),
          to: [me],
          subject: `New capability sent for review: ${CAPABILITY_WORD[cap.kind]}`,
          body: paras(
            "Dear IDEEZA team,",
            `We have sent a new capability for review on our panel (${cap.keySpecs}). The capability sheet and our certificates are attached.`,
            "Once it is verified we can take orders for it from IDEEZA creators.",
            "Kind regards,",
            cap.name,
          ),
          files: cap.files.map((f) => file(f.name, `cap:${cap.id}`)),
          at: at(1, "in-capability"),
          read: false,
        }),
      );
    }
  }

  // 5. A freelancer sends a signed contract.
  const fl = freelancers[0];
  if (fl) {
    out.push(
      mail({
        id: "in-contract",
        box: "inbox",
        from: party(fl.name, fl.email),
        to: [me],
        subject: "Signed contract for the Smart Plant Pot firmware",
        body: paras(
          "Hi IDEEZA,",
          "The signed contract for the Smart Plant Pot firmware job is attached. I start on the first milestone on Monday.",
          `Best, ${firstOf(fl.name)}`,
        ),
        files: [file("Signed freelance contract.pdf", `contract:${fl.id}`)],
        at: at(2, "in-contract"),
      }),
    );
  }

  // 6. A reply to the admin's group mail to the PCB Technicians.
  const stackSent = atOn(addDays(today, -3), "out-stackup");
  out.push(
    mail({
      id: "out-stackup",
      box: "sent",
      from: me,
      to: [],
      group: groupRefOf(pcbGroup),
      subject: "Stack-up rules for the new 4-layer boards",
      body: paras(
        "Hello everyone,",
        "From Monday every new 4-layer board uses the same stack-up: signal, ground, power, signal, 1.6 mm, 1 oz copper outside.",
        "The design check on the PCB tab flags anything else. Please reply here if a project needs something different.",
        "Thanks,",
        "IDEEZA Support",
      ),
      files: [file("4-layer stack-up.pdf", "stackup")],
      at: stackSent,
    }),
  );
  if (pcbTech) {
    out.push(
      mail({
        id: "in-stackup",
        box: "inbox",
        from: party(pcbTech.name, pcbTech.email),
        to: [me],
        group: groupRefOf(pcbGroup),
        subject: "Re: Stack-up rules for the new 4-layer boards",
        body: paras(
          "Thanks for this.",
          "Two of the boards in my queue need controlled impedance for USB. Can we keep 4-layer with 0.2 mm prepreg for those, or should they wait for a review?",
          pcbTech.name,
        ),
        files: [],
        at: at(2, "in-stackup"),
      }),
    );
  }

  // 7. A creator applies for a job on Career.
  const applicant = user(5);
  out.push(
    mail({
      id: "in-application",
      box: "inbox",
      from: party(applicant.name, applicant.email),
      to: [me],
      subject: "Application: Electrical Engineer",
      body: paras(
        "Hello,",
        `I'd like to apply for the Electrical Engineer post on your Career page. I have built ${plural(applicant.products, "product")} on IDEEZA myself, and my CV and portfolio are attached.`,
        `Regards, ${applicant.name}`,
      ),
      files: [file("CV.pdf", `cv:${applicant.id}`), file("Portfolio.pdf", `cv:${applicant.id}`)],
      at: at(3, "in-application"),
    }),
  );

  // 8. An investor asks about the Q3 update (Investor › Documents sent it).
  const inv = heldOnQ3[0] ?? investors[0];
  if (inv) {
    out.push(
      mail({
        id: "in-investor-q3",
        box: "inbox",
        from: party(inv.name, inv.email),
        to: [me],
        subject: "Question on the Q3 2026 update",
        body: paras(
          "Hello,",
          "Thank you for the Q3 2026 investor update. Could you share how many creators published a product in the quarter, and when the Series A round closes?",
          inv.name,
        ),
        files: [],
        at: at(4, "in-investor-q3"),
      }),
    );
  }

  // 9. Staff: a payslip question (Finance › Payroll: someone whose last payslip has one day of unpaid leave).
  const slipMonth = shiftMonthKey(monthKeyOf(today), -1);
  const cutFor = BASE_WORLD.employees.find((e) => worksOn(e, today) && staffById.has(e.id) && monthDrawOf(e, slipMonth)?.unpaidLeave === 1);
  if (cutFor) {
    const m = staffById.get(cutFor.id)!;
    const month = monthWords(slipMonth).split(" ")[0];
    out.push(
      mail({
        id: "in-payslip",
        box: "inbox",
        from: party(m.name, m.email),
        to: [me],
        subject: `My ${month} payslip`,
        body: paras(
          "Hi,",
          `My ${month} payslip shows a cut for one day of unpaid leave, but I meant to take that day as casual leave. Could you check it?`,
          m.name,
        ),
        files: [],
        at: at(5, "in-payslip"),
      }),
    );
  }

  // 10. A creator on Free asks about publishing a fourth project (three is what Free publishes).
  const free = users.find((u) => u.plan === "Free" && u.status === "active" && u.id !== kyc.id && u.projects === 3);
  if (free) {
    out.push(
      mail({
        id: "in-plan",
        box: "inbox",
        from: party(free.name, free.email),
        to: [me],
        subject: "Can't publish my fourth project",
        body: paras(
          "Hello,",
          "I have three projects published and the fourth one says I need room in my plan. If I keep one of the three private, does that free a place?",
          free.name,
        ),
        files: [],
        at: at(5, "in-plan"),
      }),
    );
  }

  // 11. A freelancer about a milestone payment.
  const fl2 = freelancers[1];
  if (fl2) {
    out.push(
      mail({
        id: "in-milestone",
        box: "inbox",
        from: party(fl2.name, fl2.email),
        to: [me],
        subject: "Payment for milestone 2",
        body: paras(
          "Hi,",
          "I delivered milestone 2 eight days ago and the client hasn't approved it. My invoice is attached. When is it released from escrow?",
          firstOf(fl2.name),
        ),
        files: [file("Invoice milestone 2.pdf", `inv:${fl2.id}`)],
        at: at(6, "in-milestone"),
        read: false,
      }),
    );
  }

  // 12. A manufacturer about the holiday cut-off.
  const mf = manufacturers[0];
  if (mf) {
    out.push(
      mail({
        id: "in-holiday",
        box: "inbox",
        from: party(mf.name, mf.email),
        to: [me],
        subject: "Holiday shipping cut-off dates",
        body: paras(
          "Dear IDEEZA team,",
          "Our factory closes from 28 January to 9 February for the New Year holiday. Orders placed after 20 January ship once we reopen. Could you tell your creators?",
          "Kind regards,",
          mf.name,
        ),
        files: [file("Holiday shipping cut-off dates.pdf", `holiday:${mf.id}`)],
        at: at(7, "in-holiday"),
      }),
    );
  }

  // 13. Another investor asks for a copy of a share certificate.
  const inv2 = heldOnQ3.find((c) => c.id !== inv?.id) ?? investors.find((c) => c.id !== inv?.id);
  if (inv2) {
    out.push(
      mail({
        id: "in-certificate",
        box: "inbox",
        from: party(inv2.name, inv2.email),
        to: [me],
        subject: "Copy of my share certificate",
        body: paras("Hello,", "My accountant needs a copy of my share certificate for the tax year. Could you send it again?", inv2.name),
        files: [],
        at: at(8, "in-certificate"),
      }),
    );
  }

  // 14. A creator whose project Users › Reports took off the Newsfeed asks how to appeal, the day after.
  const taken = reportsOf(EMPTY_REPORTS, today).find(
    (c) => (c.source === "project" || c.source === "product") && c.state.removed && !c.state.appeal && dayKey(c.state.removed.at) < today,
  );
  if (taken) {
    out.push(
      mail({
        id: "in-report",
        box: "inbox",
        from: party(taken.owner.name, taken.owner.email ?? ""),
        to: [me],
        subject: `${taken.target.name} was reported by mistake`,
        body: paras(
          "Hi,",
          `My ${taken.source} ${taken.target.name} was reported and taken off the Newsfeed (${taken.id}). Every file is my own work and my build log shows when each part was made. How can I appeal?`,
          taken.owner.name,
        ),
        files: [file("Build log.pdf", `report:${taken.id}`)],
        at: atOn(addDays(dayKey(taken.state.removed!.at), 1), "in-report"),
      }),
    );
  }

  // 15. Staff: a leave request still waiting on Members Manage › Leave Request, written the day it was made.
  const leave = leaveRequestsOf(today).find((r) => r.status === "pending" && r.from > today && r.kind !== "sick" && staffById.has(r.member));
  if (leave) {
    const m = staffById.get(leave.member)!;
    const dates = leaveDatesWords(leave, panelDayWords).replace(" To ", " to ");
    out.push(
      mail({
        id: "in-leave",
        box: "inbox",
        from: party(m.name, m.email),
        to: [me],
        subject: `My leave request for ${dates}`,
        body: paras("Hello,", `I've asked for ${leave.kind === "half" ? "a half day" : `${leave.kind} leave`} on ${dates}. ${leave.reason}`, "Could you look at it when you have a moment?", m.name),
        files: [],
        at: atOn(leave.requestedOn, "in-leave"),
      }),
    );
  }

  // 16. A creator asks for a refund of a credit pack (a payment on Finance › Income Sources › AI Credits).
  const bought = rowsOn("credits", addDays(today, -12), today).find((r) => r.status === "success" && r.pack === "Power");
  const refund = bought ? personOf(bought.person) : null;
  if (bought && refund) {
    out.push(
      mail({
        id: "in-refund",
        box: "inbox",
        from: party(refund.name, refund.email),
        to: [me],
        subject: "Refund for a credit pack",
        body: paras(
          "Hello,",
          `I bought the ${bought.pack} credit pack yesterday (${bought.id}), but I meant to buy the Pro one. Could you refund it? The receipt is attached.`,
          refund.name,
        ),
        files: [file("Receipt.pdf", `refund:${bought.id}`)],
        at: at(11, "in-refund"),
      }),
    );
  }

  // 17. A manufacturer sends a quote question.
  const mf2 = manufacturers[1];
  if (mf2) {
    out.push(
      mail({
        id: "in-quote",
        box: "inbox",
        from: party(mf2.name, mf2.email),
        to: [me],
        subject: "Quote request with a missing BOM",
        body: paras(
          "Dear IDEEZA team,",
          "A quote request reached us without its parts list. Could you ask the creator to send the BOM again so we can price it?",
          mf2.name,
        ),
        files: [],
        at: at(14, "in-quote"),
      }),
    );
  }

  // 18. A freelancer updates their rate.
  const fl3 = freelancers[2];
  if (fl3) {
    out.push(
      mail({
        id: "in-rate",
        box: "inbox",
        from: party(fl3.name, fl3.email),
        to: [me],
        subject: "Updated portfolio and hourly rate",
        body: paras(
          "Hi,",
          "I've added two new projects to my portfolio and my hourly rate goes up from January. The new portfolio is attached.",
          firstOf(fl3.name),
        ),
        files: [file("Portfolio 2027.pdf", `rate:${fl3.id}`)],
        at: at(16, "in-rate"),
      }),
    );
  }

  // The admin's replies (Sent).
  if (bought && refund) {
    out.push(
      mail({
        id: "out-refund",
        box: "sent",
        from: me,
        to: [party(refund.name, refund.email)],
        subject: "Re: Refund for a credit pack",
        body: paras(
          `Hello ${firstOf(refund.name)},`,
          `Thanks for writing. Our payments team is looking at ${bought.id} and will answer you within five working days. Please don't spend the pack's credits until then.`,
          "Best regards,",
          "IDEEZA Support",
        ),
        files: [],
        at: at(10, "out-refund"),
      }),
    );
  }
  if (inv2) {
    out.push(
      mail({
        id: "out-certificate",
        box: "sent",
        from: me,
        to: [party(inv2.name, inv2.email)],
        subject: "Re: Copy of my share certificate",
        body: paras(`Dear ${firstOf(inv2.name)},`, "Your share certificate is attached.", "Best regards,", "IDEEZA Support"),
        files: [file("Share certificate.pdf", `certificate:${inv2.id}`)],
        at: atOn(addDays(today, -7), "out-certificate"),
      }),
    );
  }

  // Drafts.
  out.push(
    mail({
      id: "draft-holiday",
      box: "draft",
      from: me,
      to: [],
      group: groupRefOf(sampleGroups(today).find((g) => g.id === "grp-manufacturers")!),
      subject: "Holiday shipping cut-off dates",
      body: paras("Hello,", "Please tell us your factory's holiday closing days before 10 January, so we can tell creators when their orders ship."),
      files: [],
      at: atOn(addDays(today, -1), "draft-holiday"),
    }),
  );
  if (inv) {
    out.push(
      mail({
        id: "draft-investor",
        box: "draft",
        from: me,
        to: [party(inv.name, inv.email)],
        subject: "",
        body: paras(`Dear ${firstOf(inv.name)},`, "Thank you for your questions about the Q3 update."),
        files: [],
        at: atOn(addDays(today, -2), "draft-investor"),
      }),
    );
  }
  out.push(
    mail({
      id: "draft-journey",
      box: "draft",
      from: me,
      to: [],
      subject: "Creator journey: what changed on 15 December",
      body: paras(
        "Hello,",
        "From 15 December a product costs 100 AI credits at Medium, and the Creator journey leads a Free creator to 1,000 AI credits in five stages.",
      ),
      files: [],
      at: atOn(addDays(today, -4), "draft-journey"),
    }),
  );
  out.push(
    mail({
      id: "draft-kyc",
      box: "draft",
      from: me,
      to: [party(kyc.name, kyc.email)],
      subject: "Verify your identity to get paid",
      body: fillVariable(sampleTemplates()[1].body, "Name", firstOf(kyc.name)),
      files: [],
      template: "tpl-kyc",
      at: atOn(addDays(today, -6), "draft-kyc"),
    }),
  );
  out.push(
    mail({
      id: "draft-empty",
      box: "draft",
      from: me,
      to: [],
      subject: "",
      body: paras("Reminder: the offices are closed on 24 December."),
      files: [],
      at: atOn(addDays(today, -9), "draft-empty"),
    }),
  );

  // Trash: one of each folder.
  out.push(
    mail({
      id: "trash-kyc-twice",
      box: "inbox",
      from: party(kyc.name, kyc.email),
      to: [me],
      subject: "My identity documents for Get paid",
      body: paras("Hi,", "Sending my documents again in case the first mail didn't reach you.", kyc.name),
      files: [file("Passport.jpg", `kyc:${kyc.id}`)],
      at: at(2, "trash-kyc-twice"),
      trashedAt: at(1, "trash-kyc-twice:t"),
    }),
  );
  out.push(
    mail({
      id: "trash-draft",
      box: "draft",
      from: me,
      to: [],
      subject: "",
      body: paras("Test"),
      files: [],
      at: atOn(addDays(today, -12), "trash-draft"),
      trashedAt: atOn(addDays(today, -11), "trash-draft:t"),
    }),
  );
  if (fl3) {
    out.push(
      mail({
        id: "trash-sent",
        box: "sent",
        from: me,
        to: [party(fl3.name, fl3.email)],
        subject: "Re: Updated portfolio and hourly rate",
        body: paras(`Hi ${firstOf(fl3.name)},`, "Thanks, noted."),
        files: [],
        at: atOn(addDays(today, -15), "trash-sent"),
        trashedAt: atOn(addDays(today, -14), "trash-sent:t"),
      }),
    );
  }
  MAIL_CACHE = out;
  return out;
}

// ── Sent from the panel's other pages (read, never copied) ───────────────────

/** "IDEEZA Freelancer Agreement and 2 more documents". */
function documentsSubject(files: readonly MailFile[]): string {
  const first = files[0]?.name.replace(/\.[a-z0-9]+$/i, "") ?? "Documents";
  return files.length > 1 ? `${first} and ${plural(files.length - 1, "more document")}` : first;
}

function fromDocuments<K extends string>(s: DocumentSend<K>, page: string, idPrefix: string): Mail {
  return {
    id: `${idPrefix}${s.id}`,
    box: "sent",
    from: SUPPORT,
    to: [party(s.name, s.email)],
    cc: [],
    bcc: [],
    group: null,
    subject: documentsSubject(s.files),
    body: paras(
      `Hello ${firstOf(s.name)},`,
      `Please find attached ${s.files.length === 1 ? "a document" : `${s.files.length} documents`} from IDEEZA.`,
      "Best regards,",
      "IDEEZA",
    ),
    files: s.files.map((f) => ({ ...f })),
    at: s.at,
    read: true,
    trashedAt: null,
    template: null,
    via: page,
    sample: s.sample,
  };
}

type Invitation = { id: string; name: string; email: string; plan: string; sentOn: DayKey; ends: DayKey | null; via: string };

/** Every invitation sent, a cancelled one too: User Management's and Service Providers'. */
function invitationsOf(users: AdminUsersStore, providers: AdminProvidersStore, today: DayKey): Invitation[] {
  const sentUsers = { ...users, changes: Object.fromEntries(Object.entries(users.changes).filter(([, c]) => c.status !== "cancelled")) };
  const sentProviders = { ...providers, changes: Object.fromEntries(Object.entries(providers.changes).filter(([, c]) => c.status !== "gone")) };
  return [
    ...usersOf(sentUsers, today)
      .filter((u) => u.invite)
      .map((u) => ({ id: u.id, name: u.name, email: u.email, plan: u.plan, sentOn: u.invite!.sentOn, ends: u.invite!.ends, via: "Users › User Management" })),
    ...providersOf(sentProviders, today)
      .filter((p) => p.invite)
      .map((p) => ({
        id: `sp-${p.id}`,
        name: p.name,
        email: p.email,
        plan: p.kind === "manufacturer" ? "Manufacturer account" : "Freelancer account",
        sentOn: p.invite!.sentOn,
        ends: p.invite!.ends,
        via: "Service Provider › Service Providers",
      })),
  ];
}

const INVITATION_TEMPLATE = "tpl-invitation";
/** The Invitation template's words at a moment: its own, or the last edit made before it. */
function invitationWordsAt(store: EmailStore, at: number): InvitationWords {
  const own = sampleTemplates().find((t) => t.id === INVITATION_TEMPLATE)!;
  let words: InvitationWords = { at: own.updatedAt, subject: own.subject, body: own.body };
  for (const w of store.invitation ?? []) if (w.at <= at) words = w;
  return words;
}

function invitationMails(store: EmailStore, users: AdminUsersStore, providers: AdminProvidersStore, today: DayKey): Mail[] {
  return invitationsOf(users, providers, today).map((u) => {
    const at = atOn(u.sentOn, `invite:${u.id}`);
    const words = invitationWordsAt(store, at);
    const fill = (text: string) =>
      fillVariable(fillVariable(fillVariable(text, "Name", firstOf(u.name)), "Plan", u.plan), "Expiry date", u.ends ? panelDayWords(u.ends) : "it doesn't run out");
    return {
      id: `invite-${u.id}`,
      box: "sent" as const,
      from: SUPPORT,
      to: [party(u.name, u.email)],
      cc: [],
      bcc: [],
      group: null,
      subject: fill(words.subject),
      body: fill(words.body),
      files: [],
      at,
      read: true,
      trashedAt: null,
      template: INVITATION_TEMPLATE,
      via: u.via,
      sample: true,
    };
  });
}

// ── The store ────────────────────────────────────────────────────────────────

export const EMAIL_KEY = "ideeza:admin:email";
/** What the admin did: every mail, template and group changed or made here, whole (null: deleted forever). */
export type EmailStore = {
  v: 1;
  mails: Record<string, Mail | null>;
  templates: Record<string, Template | null>;
  groups: Record<string, Group | null>;
  /** Each edit of the Invitation template, oldest first: an invitation keeps the words of its day. */
  invitation?: InvitationWords[];
};
export type InvitationWords = { at: number; subject: string; body: string };
export const EMPTY_EMAIL: EmailStore = { v: 1, mails: {}, templates: {}, groups: {} };

const isParty = (p: unknown): p is Party => !!p && typeof (p as Party).name === "string" && typeof (p as Party).email === "string";
const isFile = (f: unknown): f is MailFile =>
  !!f && typeof (f as MailFile).name === "string" && typeof (f as MailFile).size === "number" && typeof (f as MailFile).type === "string";
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every((s) => typeof s === "string");

function isMail(m: unknown): m is Mail {
  const x = m as Mail;
  return (
    !!x &&
    typeof x.id === "string" &&
    (x.box === "inbox" || x.box === "sent" || x.box === "draft") &&
    isParty(x.from) &&
    Array.isArray(x.to) &&
    x.to.every(isParty) &&
    strings(x.cc) &&
    strings(x.bcc) &&
    (x.group === null || (!!x.group && typeof x.group.id === "string" && typeof x.group.name === "string" && strings(x.group.members))) &&
    typeof x.subject === "string" &&
    typeof x.body === "string" &&
    Array.isArray(x.files) &&
    x.files.every(isFile) &&
    typeof x.at === "number" &&
    typeof x.read === "boolean" &&
    (x.trashedAt === null || typeof x.trashedAt === "number")
  );
}
const isTemplate = (t: unknown): t is Template => {
  const x = t as Template;
  return (
    !!x &&
    typeof x.id === "string" &&
    typeof x.name === "string" &&
    typeof x.subject === "string" &&
    typeof x.body === "string" &&
    Array.isArray(x.files) &&
    x.files.every(isFile)
  );
};
const isGroup = (g: unknown): g is Group => {
  const x = g as Group;
  return !!x && typeof x.id === "string" && typeof x.name === "string" && strings(x.members);
};

function recordOf<T>(raw: unknown, ok: (v: unknown) => v is T): Record<string, T | null> {
  const out: Record<string, T | null> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v === null) out[id] = null;
    else if (ok(v) && (v as { id: string }).id === id) out[id] = { template: null, via: null, sample: false, ...(v as object) } as T;
  }
  return out;
}

/** What this browser holds, anything malformed left out. */
export function emailStoreOf(raw: unknown): EmailStore {
  if (!raw || typeof raw !== "object" || (raw as { v?: unknown }).v !== 1) return EMPTY_EMAIL;
  const r = raw as Record<string, unknown>;
  const words = Array.isArray(r.invitation)
    ? r.invitation.filter((w): w is InvitationWords => !!w && typeof w.at === "number" && typeof w.subject === "string" && typeof w.body === "string").map((w) => ({ at: w.at, subject: w.subject, body: w.body }))
    : [];
  return {
    v: 1,
    mails: recordOf(r.mails, isMail),
    templates: recordOf(r.templates, isTemplate),
    groups: recordOf(r.groups, isGroup),
    ...(words.length ? { invitation: words } : null),
  };
}

/** The other pages' records the mailbox reads. */
export type Sources = {
  documents: AdminDocumentsStore;
  investorDocuments: InvestorDocsStore;
  users: AdminUsersStore;
  providers?: AdminProvidersStore;
};

function merge<T extends { id: string }>(base: readonly T[], stored: Record<string, T | null>): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const b of base) {
    seen.add(b.id);
    const s = stored[b.id];
    if (s === null) continue;
    out.push(s ?? b);
  }
  for (const [id, s] of Object.entries(stored)) if (s && !seen.has(id)) out.push(s);
  return out;
}

export function templatesOf(store: EmailStore): Template[] {
  return merge(sampleTemplates(), store.templates).sort((a, b) => (a.sample === b.sample ? 0 : a.sample ? -1 : 1));
}
export function groupsOf(store: EmailStore, today: DayKey, src: PeopleSources = {}): Group[] {
  return merge(sampleGroups(today, src), store.groups);
}

/** Every mail, newest first: the samples, what the other pages sent, and what the admin did here. */
export function mailsOf(store: EmailStore, src: Sources, today: DayKey, now: number): Mail[] {
  // What the other pages sent up to now (a sample of today's that sits later in the day comes at its time).
  const providerSends = providerSendsOf(src.documents).filter((s) => s.day <= today && s.at <= now);
  const investorSends: InvestorSend[] = investorSendsOf(src.investorDocuments, today).filter((s) => s.at <= now);
  const base = [
    ...sampleMail().filter((m) => m.at <= now),
    ...providerSends.map((s) => fromDocuments(s, "Service Provider › Documents", "sp-")),
    ...investorSends.map((s) => fromDocuments(s, "Investor › Documents", "inv-")),
    ...invitationMails(store, src.users, src.providers ?? EMPTY_PROVIDERS, today),
  ];
  return merge(base, store.mails).sort((a, b) => b.at - a.at || a.id.localeCompare(b.id));
}

// ── Lists, search, filters ───────────────────────────────────────────────────

export type ReadFilter = "all" | "read" | "unread" | "files";
export const READ_FILTERS: readonly ReadFilter[] = ["all", "read", "unread", "files"];
/** The Figma's filter menu: All · Read · Unread · Has Attachments · By Date. */
export const READ_FILTER_WORD: Record<ReadFilter, string> = { all: "All", read: "Read", unread: "Unread", files: "Has Attachments" };
export type MailFilters = { q: string; show: ReadFilter; day: DayKey | null };
export const NO_MAIL_FILTERS: MailFilters = { q: "", show: "all", day: null };
export const isMailFiltered = (f: MailFilters) => !!f.q.trim() || f.show !== "all" || !!f.day;
/** Read and Unread mean something only for received mail. */
export const readFilterHeldOf = (place: Box | "trash", f: ReadFilter): string | null =>
  (f === "read" || f === "unread") && (place === "sent" || place === "draft") ? "Only received mail is read or unread." : null;

export function inPlace(mails: readonly Mail[], place: Box | "trash"): Mail[] {
  const list = mails.filter((m) => placeOf(m) === place);
  return place === "trash" ? list.sort((a, b) => (b.trashedAt ?? 0) - (a.trashedAt ?? 0)) : list;
}

export function matchesMail(m: Mail, q: string): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return (
    nameOf(m).toLowerCase().includes(s) ||
    m.from.email.includes(s) ||
    m.to.some((t) => t.name.toLowerCase().includes(s) || t.email.includes(s)) ||
    m.subject.toLowerCase().includes(s) ||
    textOf(m.body).toLowerCase().includes(s) ||
    m.files.some((f) => f.name.toLowerCase().includes(s))
  );
}

export function filterMails(list: readonly Mail[], f: MailFilters): Mail[] {
  return list.filter(
    (m) =>
      matchesMail(m, f.q) &&
      (f.show === "all" || (f.show === "files" ? m.files.length > 0 : m.box === "inbox" && (f.show === "read" ? m.read : !m.read))) &&
      (!f.day || dayKey(m.at) === f.day),
  );
}

export const unreadOf = (mails: readonly Mail[]) => mails.filter((m) => placeOf(m) === "inbox" && !m.read).length;

/** The selection menu (the Figma's All · Read · Unread): which rows of the page it ticks. */
export type SelectPick = "all" | "read" | "unread" | "none";
export function pickRows(rows: readonly Mail[], pick: SelectPick): string[] {
  if (pick === "none") return [];
  return rows.filter((m) => pick === "all" || (m.box === "inbox" && (pick === "read" ? m.read : !m.read))).map((m) => m.id);
}

// ── Changes ──────────────────────────────────────────────────────────────────

const put = (s: EmailStore, m: Mail): EmailStore => ({ ...s, mails: { ...s.mails, [m.id]: m } });
const byId = (mails: readonly Mail[], ids: readonly string[]) => mails.filter((m) => ids.includes(m.id));

export const withRead = (s: EmailStore, mails: readonly Mail[], ids: readonly string[], read: boolean): EmailStore =>
  byId(mails, ids).reduce((x, m) => (m.box === "inbox" ? put(x, { ...m, read }) : x), s);
export const withTrashed = (s: EmailStore, mails: readonly Mail[], ids: readonly string[], at: number): EmailStore =>
  byId(mails, ids).reduce((x, m) => put(x, { ...m, trashedAt: at }), s);
/** Back to the folder its Trash tag names. */
export const withRestored = (s: EmailStore, mails: readonly Mail[], ids: readonly string[]): EmailStore =>
  byId(mails, ids).reduce((x, m) => put(x, { ...m, trashedAt: null }), s);
export const withDeletedForever = (s: EmailStore, ids: readonly string[]): EmailStore => ({
  ...s,
  mails: { ...s.mails, ...Object.fromEntries(ids.map((id) => [id, null])) },
});
export const withMail = put;

export const withTemplate = (s: EmailStore, t: Template): EmailStore => ({
  ...s,
  templates: { ...s.templates, [t.id]: t },
  ...(t.id === INVITATION_TEMPLATE ? { invitation: [...(s.invitation ?? []), { at: t.updatedAt, subject: t.subject, body: t.body }] } : null),
});
export const withoutTemplate = (s: EmailStore, id: string): EmailStore => ({ ...s, templates: { ...s.templates, [id]: null } });
export const withGroup = (s: EmailStore, g: Group): EmailStore => ({ ...s, groups: { ...s.groups, [g.id]: g } });
export const withoutGroup = (s: EmailStore, id: string): EmailStore => ({ ...s, groups: { ...s.groups, [id]: null } });

/** A new id, after every one with the prefix. */
export function nextIdOf(ids: Iterable<string>, prefix: string): string {
  let top = 0;
  for (const id of ids) if (id.startsWith(prefix)) top = Math.max(top, Number(id.slice(prefix.length)) || 0);
  return `${prefix}${top + 1}`;
}

/** Where the move-back sends a trashed mail: "Move to Inbox". */
export const moveBackWords = (m: Pick<Mail, "box">) => `Move to ${FOLDER_WORD[m.box]}`;

// ── The composer ─────────────────────────────────────────────────────────────

export type ComposeForm = {
  to: string[];
  cc: string[];
  bcc: string[];
  group: string | null;
  subject: string;
  body: string;
  files: MailFile[];
  template: string | null;
};
export const EMPTY_COMPOSE: ComposeForm = { to: [], cc: [], bcc: [], group: null, subject: "", body: "", files: [], template: null };

export const isBlankForm = (f: ComposeForm) =>
  !f.to.length && !f.cc.length && !f.bcc.length && !f.group && !f.subject.trim() && isEmptyBody(f.body) && !f.files.length;
export const sameForm = (a: ComposeForm, b: ComposeForm) => JSON.stringify(a) === JSON.stringify(b);

export function formOfMail(m: Mail): ComposeForm {
  return {
    to: m.to.map((t) => t.email),
    cc: [...m.cc],
    bcc: [...m.bcc],
    group: m.group?.id ?? null,
    subject: m.subject,
    body: m.body,
    files: m.files.map((f) => ({ ...f })),
    template: m.template,
  };
}

/** Why Send can't go yet, or null. */
export function sendHeldOf(f: ComposeForm): string | null {
  if (!f.to.length && !f.group) return "Add who it goes to: an address or a group.";
  const bad = [...f.to, ...f.cc, ...f.bcc].find((e) => !isEmail(e));
  if (bad) return `${bad} isn't an email address.`;
  if (!f.subject.trim() && isEmptyBody(f.body)) return "Write a subject or a message first.";
  const vars = variablesOf(f.subject, f.body);
  if (vars.length) return `Replace ${vars.map((v) => `{${v}}`).join(", ")} with real words first.`;
  return null;
}

export function partyOf(email: string, dir: Directory): Party {
  const e = email.toLowerCase();
  return { name: dir.get(e) ?? e, email: e };
}

/** The mail a form makes: sent (now) or kept as a draft. */
export function mailOfForm(f: ComposeForm, id: string, box: "sent" | "draft", at: number, groups: readonly Group[], dir: Directory): Mail {
  const g = f.group ? groups.find((x) => x.id === f.group) : null;
  return {
    id,
    box,
    from: SUPPORT,
    to: f.to.map((e) => partyOf(e, dir)),
    cc: [...f.cc],
    bcc: [...f.bcc],
    group: g ? groupRefOf(g) : null,
    subject: f.subject.trim(),
    body: f.body,
    files: f.files.map((x) => ({ ...x })),
    at,
    read: true,
    trashedAt: null,
    template: f.template,
    via: null,
    sample: false,
  };
}

/** A reply: to whoever wrote (or, for a mail IDEEZA sent, to whom it went). */
export function replyFormOf(m: Mail): ComposeForm {
  const to = m.box === "inbox" ? [m.from.email] : m.to.map((t) => t.email);
  return {
    ...EMPTY_COMPOSE,
    to,
    group: m.box !== "inbox" && m.group ? m.group.id : null,
    subject: m.subject.startsWith("Re: ") ? m.subject : `Re: ${subjectWords(m.subject)}`,
  };
}

/** The forwarded mail's header (the Figma's "----- Forwarded message ----" block) and its files. */
export function forwardFormOf(m: Mail): ComposeForm {
  const to = m.to.length ? m.to.map((t) => `${t.name} (${t.email})`).join(", ") : m.group ? m.group.name : SUPPORT.email;
  const head = [
    "---------- Forwarded message ----------",
    `From: ${m.from.name} (${m.from.email})`,
    `Date: ${headerDateWords(m.at)}`,
    `Subject: ${subjectWords(m.subject)}`,
    `To: ${to}`,
  ];
  return {
    ...EMPTY_COMPOSE,
    subject: m.subject.startsWith("Fwd: ") ? m.subject : `Fwd: ${subjectWords(m.subject)}`,
    body: `<p></p>${paras(...head)}${m.body}`,
    files: m.files.map((f) => ({ ...f })),
  };
}

/** A template applied to a form: its words and files, the subject when there was none, {Name} filled
 *  when the mail goes to one person the panel knows. */
export function withTemplateApplied(f: ComposeForm, t: Template, dir: Directory): ComposeForm {
  let body = t.body;
  let subject = f.subject.trim() ? f.subject : t.subject;
  if (f.to.length === 1 && !f.group) {
    const name = dir.get(f.to[0]);
    if (name) {
      body = fillVariable(body, "Name", firstOf(name));
      subject = fillVariable(subject, "Name", firstOf(name));
    }
  }
  const keep = f.files.filter((x) => !t.files.some((y) => y.name === x.name));
  return { ...f, subject, body, files: [...keep, ...t.files.map((x) => ({ ...x }))], template: t.id };
}

// ── Files ────────────────────────────────────────────────────────────────────

export const FILES_MAX = 10;
export const FILE_BYTES_MAX = 25_000_000;
export const ATTACH_ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.csv,.jpg,.jpeg,.png,image/jpeg,image/png,application/pdf";
const OK_EXT = ["pdf", "doc", "docx", "xls", "xlsx", "csv", "jpg", "jpeg", "png"];
export function attachProblemOf(name: string, size: number, count: number): string | null {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (count >= FILES_MAX) return `A mail holds up to ${FILES_MAX} files.`;
  if (!OK_EXT.includes(ext)) return `${name} can't be attached: PDF, Word, Excel, CSV, JPG or PNG only.`;
  if (size > FILE_BYTES_MAX) return `${name} is bigger than 25 MB.`;
  return null;
}
/** The file chip's kind: the Figma's DOC (blue), PDF (red), XLS (green) icons. */
export type FileKind = "doc" | "pdf" | "sheet" | "image" | "other";
export function fileKindOf(name: string): FileKind {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return "pdf";
  if (ext === "doc" || ext === "docx") return "doc";
  if (ext === "xls" || ext === "xlsx" || ext === "csv") return "sheet";
  if (ext === "jpg" || ext === "jpeg" || ext === "png") return "image";
  return "other";
}

// ── Templates and groups: forms ──────────────────────────────────────────────

export type TemplateForm = { name: string; subject: string; body: string; files: MailFile[] };
export const EMPTY_TEMPLATE_FORM: TemplateForm = { name: "", subject: "", body: "", files: [] };
export const templateFormOf = (t: Template): TemplateForm => ({ name: t.name, subject: t.subject, body: t.body, files: t.files.map((f) => ({ ...f })) });
export function templateHeldOf(f: TemplateForm, others: readonly Template[]): string | null {
  const n = f.name.trim();
  if (!n) return "Name the template first.";
  if (others.some((t) => t.name.trim().toLowerCase() === n.toLowerCase())) return `There is already a template called ${n}.`;
  if (isEmptyBody(f.body)) return "Write the template's message first.";
  return null;
}

export type TemplateFilter = "all" | "files" | "used" | "unused";
export const TEMPLATE_FILTERS: readonly TemplateFilter[] = ["all", "files", "used", "unused"];
export const TEMPLATE_FILTER_WORD: Record<TemplateFilter, string> = {
  all: "All",
  files: "Has Attachments",
  used: "Used in a sent mail",
  unused: "Not used yet",
};
export function filterTemplates(list: readonly Template[], q: string, f: TemplateFilter, mails: readonly Mail[]): Template[] {
  const s = q.trim().toLowerCase();
  const used = new Set(mails.filter((m) => m.box === "sent" && m.template).map((m) => m.template!));
  return list.filter(
    (t) =>
      (!s || t.name.toLowerCase().includes(s) || t.subject.toLowerCase().includes(s)) &&
      (f === "all" || (f === "files" ? t.files.length > 0 : f === "used" ? used.has(t.id) : !used.has(t.id))),
  );
}

export type GroupForm = { name: string; members: string[] };
export const EMPTY_GROUP_FORM: GroupForm = { name: "", members: [] };
export function groupHeldOf(f: GroupForm, others: readonly Group[]): string | null {
  const n = f.name.trim();
  if (!n) return "Name the group first.";
  if (others.some((g) => g.name.trim().toLowerCase() === n.toLowerCase())) return `There is already a group called ${n}.`;
  if (!f.members.length) return "Add at least one member: type an address and press Enter.";
  return null;
}
export const filterGroups = (list: readonly Group[], q: string) => {
  const s = q.trim().toLowerCase();
  return list.filter((g) => !s || g.name.toLowerCase().includes(s) || g.members.some((m) => m.includes(s)));
};
/** "Total members: 10". */
export const membersWords = (n: number) => `Total members: ${n.toLocaleString("en-US")}`;

/** Everyone the panel knows by address. */
export function directoryOf(today: DayKey, users: AdminUsersStore, src: PeopleSources = {}): Map<string, string> {
  const dir = new Map<string, string>();
  for (const u of usersOf(users, today)) dir.set(u.email.toLowerCase(), u.name);
  for (const p of providersOf(src.providers ?? EMPTY_PROVIDERS, today)) dir.set(p.email.toLowerCase(), p.name);
  for (const c of contactsOf(src.investors ?? EMPTY_CONTACTS, today)) dir.set(c.email.toLowerCase(), c.name);
  for (const m of staffOn(today, src.payroll ?? BASE_WORLD).members) dir.set(m.email.toLowerCase(), m.name);
  for (const f of FREELANCERS) dir.set(f.email.toLowerCase(), f.name);
  return dir;
}

export { attachmentsWords as filesLine };
