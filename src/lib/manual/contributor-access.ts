// The Contributors tab's access rules (G01–G19; D10, D11; F29–F34). One list of
// people per project (D11): the Contributors tab gives them access — a level, the
// modules they can change, an end date — and Earn › Money › Splits keeps the shares of
// the same rows. Here:
// - the 21 modules in three groups (D10), the same list in Add New Contributor's
//   picker and in Manage access (F30), counts always from the ticks;
// - who has access now, who is on the project, who holds a share, and the status a
//   row shows (F31: Invited · Requested · Active · Declined · Revoked, and Ended once
//   access runs out);
// - the table's cells and the drawers' words;
// - the Add form's checks (G08, G11) and every change a control makes (grant,
//   decline, downgrade, revoke, manage, invite, a sample freelancer accepting);
// - the stored fields' normalizer, so an older row stays valid.
// Access is recorded and shown; nobody else signs in, so nothing is locked for
// anyone yet (G19, Prototype only).
//
// Pure, relative imports only (node:test loads the compiled module). It imports
// nothing from contributors.ts, which builds on it.

import { dateText } from "../freelance/money";
import { checkVesting, type Vesting, type VestingRow } from "./vesting";
import type {
  AccessEvent,
  AccessEventKind,
  AccessLevel,
  AccessSource,
  AccessStatus,
  Contributor,
  ContributorAccess,
  ContributorRole,
  ModuleId,
} from "./p2-types";

const DAY = 86_400_000;

// ─────────────────────────── the modules (D10) ───────────────────────────

export type ModuleGroupId = "build" | "project" | "restricted";
export type ModuleDef = { id: ModuleId; label: string; hint: string; group: ModuleGroupId };

/** The picker's groups, in order. The Figma draws only the last two; the build pieces lead (D10). */
export const MODULE_GROUPS: readonly { id: ModuleGroupId; label: string }[] = [
  { id: "build", label: "Build pieces" },
  { id: "project", label: "Project level" },
  { id: "restricted", label: "Restricted · spends money or affects IP" },
];

export const MODULES: readonly ModuleDef[] = [
  { id: "schematic", label: "Schematic", hint: "circuit, parts, wiring", group: "build" },
  { id: "pcb", label: "PCB Design", hint: "layout, routing, layers", group: "build" },
  { id: "code", label: "Code", hint: "Blockly / code editor", group: "build" },
  { id: "3d", label: "3D Module", hint: "enclosure, sketch, parts", group: "build" },
  { id: "assembly", label: "Assembly", hint: "assembly steps", group: "build" },
  { id: "wiring", label: "Wiring", hint: "wires between parts", group: "build" },
  { id: "bom", label: "BOM & Sourcing", hint: "parts list, suppliers", group: "build" },
  { id: "network", label: "Network", hint: "how products connect", group: "build" },
  { id: "preview", label: "Product Preview", hint: "animation, presentation", group: "build" },
  { id: "video", label: "Video", hint: "product and project videos", group: "build" },
  { id: "products", label: "Products", hint: "add / rename products in project", group: "project" },
  { id: "settings", label: "Project Settings", hint: "name, description", group: "project" },
  { id: "versions", label: "Version History", hint: "revisions, restore", group: "project" },
  { id: "comments", label: "Comments & Review", hint: "comment only", group: "project" },
  // The Figma's "client is billed": the person paying is you (no buyer or client type).
  { id: "premiumParts", label: "Premium Parts", hint: "paid parts — billed to you", group: "restricted" },
  { id: "aiGenerate", label: "AI Generate", hint: "video, audio, AR", group: "restricted" },
  { id: "aiCredits", label: "AI Credits", hint: "spends your AI credits", group: "restricted" },
  { id: "brief", label: "Add Brief / Publish", hint: "the Brief, publishing", group: "restricted" },
  { id: "marketplace", label: "Marketplace & Pricing", hint: "listings, prices", group: "restricted" },
  { id: "mint", label: "Blockchain Mint & Wallet", hint: "mint, wallet", group: "restricted" },
  { id: "legal", label: "Legal & Ownership", hint: "rights, shares", group: "restricted" },
];

export const MODULE_IDS: readonly ModuleId[] = MODULES.map((m) => m.id);
export const MODULE_COUNT = MODULES.length;
const MODULE_SET: ReadonlySet<string> = new Set(MODULE_IDS);
const isModule = (v: unknown): v is ModuleId => typeof v === "string" && MODULE_SET.has(v);

export function moduleLabel(id: ModuleId): string {
  return MODULES.find((m) => m.id === id)?.label ?? id;
}

/** A module's name inside a sentence: "Opened schematic", but "Opened PCB Design". */
export function moduleInLine(id: ModuleId): string {
  const label = moduleLabel(id);
  return /^[A-Z][a-z]/.test(label) ? label.charAt(0).toLowerCase() + label.slice(1) : label;
}

/** Known ids, each once, in the picker's order. */
export function orderModules(ids: readonly ModuleId[]): ModuleId[] {
  const held = new Set(ids);
  return MODULE_IDS.filter((id) => held.has(id));
}

export function toggleModule(ids: readonly ModuleId[], id: ModuleId): ModuleId[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : orderModules([...ids, id]);
}

/** The picker's search: a module's name or its hint. */
export function searchModules(query: string): ModuleDef[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...MODULES];
  return MODULES.filter((m) => m.label.toLowerCase().includes(q) || m.hint.toLowerCase().includes(q));
}

/** The field's chips: the first `max` ticked modules, then "+n more". */
export function chipsOf(ids: readonly ModuleId[], max = 2): { shown: ModuleId[]; more: number } {
  const ordered = orderModules(ids);
  return { shown: ordered.slice(0, max), more: Math.max(0, ordered.length - max) };
}

/** "3 of 21 selected" (P17). */
export const selectedLine = (ids: readonly ModuleId[]): string => `${orderModules(ids).length} of ${MODULE_COUNT} selected`;

/** A Developer added before access existed edits the project and its products (their role's words),
 *  so the build pieces and the project level — never the money or IP group. */
export const LEGACY_EDIT_MODULES: readonly ModuleId[] = MODULES.filter((m) => m.group !== "restricted").map((m) => m.id);

// ─────────────────────────── a row's access ───────────────────────────

/** The levels a role can start with: a Viewer only views, an Owner has full access (no choice). */
export function accessChoicesOf(role: ContributorRole): AccessLevel[] {
  if (role === "coOwner") return [];
  if (role === "viewer") return ["view"];
  return ["view", "edit"];
}

/** The level the Add form starts on: Developer on Edit, everyone else on View Only (P04). */
export function startingAccessOf(role: ContributorRole): AccessLevel {
  return role === "editor" ? "edit" : "view";
}

/** Their level: an Owner is full; a row with none stored reads as its role's (a Developer edits). */
export function accessOf(c: Pick<Contributor, "role" | "access">): AccessLevel | "full" {
  if (c.role === "coOwner") return "full";
  if (c.role === "viewer") return "view";
  return c.access ?? (c.role === "editor" ? "edit" : "view");
}

/** The modules they can change: only with edit access; a legacy Developer edits LEGACY_EDIT_MODULES. */
export function modulesOf(c: Pick<Contributor, "role" | "access" | "modules">): ModuleId[] {
  if (accessOf(c) !== "edit") return [];
  return c.modules ? orderModules(c.modules) : c.access ? [] : [...LEGACY_EDIT_MODULES];
}

export type DisplayStatus = AccessStatus | "ended";

export const STATUS_LABEL: Record<DisplayStatus, string> = {
  invited: "Invited",
  requested: "Requested",
  active: "Active",
  declined: "Declined",
  revoked: "Revoked",
  ended: "Ended",
};

const expired = (c: Pick<Contributor, "role" | "expiresAt">, now: number) =>
  c.role !== "coOwner" && c.expiresAt !== undefined && c.expiresAt <= now;

/** The status a row shows (F31). No status stored = Active (a row from before access); an invited or
 *  active row whose end date has passed is Ended. A pending request stays Requested. */
export function statusOf(c: Pick<Contributor, "role" | "status" | "expiresAt">, now: number): DisplayStatus {
  const s = c.status ?? "active";
  if ((s === "active" || s === "invited") && expired(c, now)) return "ended";
  return s;
}

/** They can open the project now: Active, or asking for more while they already have access. */
export function hasAccessNow(c: Contributor, now: number): boolean {
  if (expired(c, now)) return false;
  const s = c.status ?? "active";
  return s === "active" || (s === "requested" && c.access !== undefined);
}

/** On the project (D11: who Splits lists): has access now, or is invited and not ended. */
export function onProject(c: Contributor, now: number): boolean {
  return hasAccessNow(c, now) || statusOf(c, now) === "invited";
}

/** An Owner's share counts while they are on the project. An Owner never ends (no end date), so this
 *  needs no clock — the ownership split reads it without one. */
export function holdsShare(c: Pick<Contributor, "role" | "share" | "status">): boolean {
  if (c.role !== "coOwner" || c.share <= 0) return false;
  const s = c.status ?? "active";
  return s === "active" || s === "invited";
}

// ─────────────────────────── the sub-tabs (G03) ───────────────────────────

export type ContributorTab = "all" | "requests" | "active" | "ended";
export const CONTRIBUTOR_TABS: readonly ContributorTab[] = ["all", "requests", "active", "ended"];
export const CONTRIBUTOR_TAB_LABEL: Record<ContributorTab, string> = {
  all: "All",
  requests: "Requests",
  active: "Active",
  ended: "Ended",
};

/** Every row is in exactly one of Requests, Active (with Invited) and Ended (with Declined and Revoked). */
export function tabOf(c: Contributor, now: number): Exclude<ContributorTab, "all"> {
  const s = statusOf(c, now);
  if (s === "requested") return "requests";
  if (s === "active" || s === "invited") return "active";
  return "ended";
}

export function inTab(c: Contributor, tab: ContributorTab, now: number): boolean {
  return tab === "all" || tabOf(c, now) === tab;
}

export function tabCounts(list: readonly Contributor[], now: number): Record<ContributorTab, number> {
  const counts: Record<ContributorTab, number> = { all: list.length, requests: 0, active: 0, ended: 0 };
  for (const c of list) counts[tabOf(c, now)] += 1;
  return counts;
}

export function requestsOf(list: readonly Contributor[]): Contributor[] {
  return list.filter((c) => c.status === "requested").sort((a, b) => (b.requestedAt ?? 0) - (a.requestedAt ?? 0));
}

/** The table's search: name, email or the role's word. */
export function matchesContributor(c: Contributor, query: string, roleWord: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return c.name.toLowerCase().includes(q) || (c.email ?? "").toLowerCase().includes(q) || roleWord.toLowerCase().includes(q);
}

/** Newest first, so a fresh invite lands on top. */
export function newestFirst(list: readonly Contributor[]): Contributor[] {
  return [...list].sort((a, b) => b.addedAt - a.addedAt);
}

// ─────────────────────────── the table's cells (G05, G18) ───────────────────────────

/** Access: Full (an Owner) · View · Edit · n · — (no access, or not yet). An invite shows what it gives. */
export function accessCellOf(c: Contributor, now: number): string {
  const on = hasAccessNow(c, now) || statusOf(c, now) === "invited";
  if (!on) return "—";
  const level = accessOf(c);
  if (level === "full") return "Full";
  if (level === "view") return "View";
  return `Edit · ${modulesOf(c).length}`;
}

/** Ownership: an Owner's share while it counts, the same number Splits shows; N/A otherwise. */
export function ownershipCellOf(c: Contributor): string {
  return holdsShare(c) ? `${c.share}%` : "N/A";
}

/** Manage access's chip (P10): "Edit access" while they have it; null without access. */
export function accessChipOf(c: Contributor, now: number): string | null {
  if (!hasAccessNow(c, now) && statusOf(c, now) !== "invited") return null;
  const level = accessOf(c);
  return level === "full" ? "Full access" : level === "edit" ? "Edit access" : "View access";
}

/** Access level: "Edit · 2 modules", "View · every module, read-only", "Full · every module". */
export function accessLevelText(c: Contributor): string {
  const level = accessOf(c);
  if (level === "full") return "Full · every module";
  if (level === "view") return "View · every module, read-only";
  const n = modulesOf(c).length;
  return `Edit · ${n} ${n === 1 ? "module" : "modules"}`;
}

// ─────────────────────────── times and lines ───────────────────────────

/** "just now", "5 minutes ago", "2 hours ago", "1 day ago" … then the date from 30 days. */
export function agoWords(at: number, now: number): string {
  const m = Math.floor(Math.max(0, now - at) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} ${m === 1 ? "minute" : "minutes"} ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} ${h === 1 ? "hour" : "hours"} ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} ${d === 1 ? "day" : "days"} ago`;
  return dateText(at);
}

/** Granted: "12 Aug 2026 by you". */
export function grantedText(c: Contributor): string | null {
  return c.grantedAt !== undefined ? `${dateText(c.grantedAt)} by you` : null;
}

/** An end date is stored as the moment the chosen day is over, so "until 3 Dec" means all of 3 Dec. */
export function expiresAtOf(day: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return null;
  const at = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 1).getTime();
  return Number.isFinite(at) ? at : null;
}

/** The date field's value for an end: the last day it covers, as YYYY-MM-DD. */
export function dayOf(at: number): string {
  const d = new Date(at - 1);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Expires: "in 9 days", "today", "No end date", "Ended 3 Nov 2026". */
export function expiresText(c: Contributor, now: number): string {
  if (c.role === "coOwner" || c.expiresAt === undefined) return "No end date";
  if (c.expiresAt <= now) return `Ended ${dateText(c.expiresAt - 1)}`;
  const days = Math.ceil((c.expiresAt - now) / DAY);
  return days <= 1 && new Date(c.expiresAt - 1).getDate() === new Date(now).getDate()
    ? "today"
    : `in ${days} ${days === 1 ? "day" : "days"}`;
}

/** Last opened: "Schematic · 2 hours ago", or null when they never opened it. */
export function lastOpenedText(c: Contributor, now: number): string | null {
  if (c.lastOpenedAt === undefined) return null;
  const where = c.lastOpenedModule ? `${moduleLabel(c.lastOpenedModule)} · ` : "";
  return `${where}${agoWords(c.lastOpenedAt, now)}`;
}

/** How a request reached you, for its line in the Access Request drawer (G13). */
function viaText(c: Contributor): string | null {
  if (c.source === "link") return "opened your invite link";
  if (c.source === "job") return c.jobTitle ? `from your job post “${c.jobTitle}”` : "from your job post";
  return null;
}

/** "Requested edit access · 1 day ago · already has view access · from your job post “…”". */
export function requestLineOf(c: Contributor, now: number): string {
  const parts = [`Requested ${c.wantedAccess ?? "view"} access`];
  if (c.requestedAt !== undefined) parts.push(agoWords(c.requestedAt, now));
  if (hasAccessNow(c, now)) {
    const level = accessOf(c);
    parts.push(`already has ${level === "full" ? "full" : level} access`);
  }
  const via = viaText(c);
  if (via) parts.push(via);
  return parts.join(" · ");
}

const EVENT_TEXT: Record<AccessEventKind, (e: AccessEvent) => string> = {
  requested: (e) =>
    e.source === "job" ? "Requested access via job post" : e.source === "link" ? "Requested access via your invite link" : "Requested access",
  invited: (e) => `Invited with ${e.access ?? "full"} access`,
  accepted: () => "Accepted the invite",
  granted: (e) => `Granted ${e.access ?? "view"} access`,
  upgraded: () => "Upgraded to edit access",
  downgraded: () => "Downgraded to view only",
  modules: () => "Changed the editable modules",
  expires: (e) => (e.until === null || e.until === undefined ? "Access no longer ends" : `Access now ends ${dateText(e.until - 1)}`),
  declined: () => "Request declined",
  revoked: () => "Access revoked",
  opened: (e) => (e.module ? `Opened ${moduleInLine(e.module)}` : "Opened the project"),
};

/** Access activity (G14), newest first: what happened, and when — "2 hours ago" within a day, else the
 *  date — with "by you" for what the project's owner did. */
export function activityOf(c: Contributor, now: number): { key: string; text: string; when: string }[] {
  return [...(c.activity ?? [])]
    .map((e, i) => ({ e, i }))
    .sort((a, b) => b.e.at - a.e.at || b.i - a.i)
    .map(({ e, i }) => {
      const when = now - e.at < DAY ? agoWords(e.at, now) : dateText(e.at);
      return { key: `${e.kind}-${e.at}-${i}`, text: EVENT_TEXT[e.kind](e), when: e.by ? `${when} · by you` : when };
    });
}

// ─────────────────────────── the Add form's checks (G08, G11) ───────────────────────────

/** An invited person nobody knows yet is shown by their email, so it fits a contributor's name. */
export const EMAIL_MAX = 60;
export const MODULES_REQUIRED = "Pick at least one module — Edit access can't be granted without a scope.";
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailProblem(raw: string): string | null {
  const email = raw.trim();
  if (!email) return "Enter their email.";
  if (email.length > EMAIL_MAX) return `Use an email of up to ${EMAIL_MAX} characters.`;
  if (!EMAIL_SHAPE.test(email)) return "Enter an email like name@example.com.";
  return null;
}

/** G11: Edit access needs at least one module. */
export function modulesProblem(access: AccessLevel | "full", modules: readonly ModuleId[]): string | null {
  return access === "edit" && modules.length === 0 ? MODULES_REQUIRED : null;
}

/** An end date can't be in the past; empty = no end date. */
export function expiresProblem(day: string, now: number): string | null {
  if (!day) return null;
  const at = expiresAtOf(day);
  if (at === null) return "Pick a date.";
  return at <= now ? "Pick today or a later day." : null;
}

/** Share (%) for an Owner — Splits' rules (P2-CONTRIB-5), shared with its dialog. */
export function shareProblem(raw: string, maxShare: number): { share: number } | { error: string } {
  const n = Number(raw);
  if (raw.trim() === "" || !Number.isFinite(n) || n <= 0) return { error: `Enter a share from 1% to ${maxShare}%.` };
  if (!Number.isInteger(n)) return { error: "Use a whole number, like 10." };
  if (n > maxShare) return { error: `You have ${maxShare}% available — enter ${maxShare}% or less.` };
  return { share: n };
}

/** A person the Add form can find (the sample freelancers, D1): picked as Member, or matched by email. */
export type KnownPerson = { id: string; name: string; email: string; tone: string };

/** Who an email invites: someone new, someone whose access ended (invited again on their own row, so
 *  their history stays), or someone already here. */
export type InviteTarget =
  | { kind: "new" }
  | { kind: "again"; contributor: Contributor }
  | { kind: "taken"; contributor: Contributor; message: string };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function inviteTargetOf(list: readonly Contributor[], who: { email: string; name: string }, now: number): InviteTarget {
  const c = list.find((x) => (x.email ? same(x.email, who.email) : same(x.name, who.name)));
  if (!c) return { kind: "new" };
  const s = statusOf(c, now);
  if (s === "declined" || s === "revoked" || s === "ended") return { kind: "again", contributor: c };
  if (s === "requested")
    return { kind: "taken", contributor: c, message: `${c.name} has asked for access — answer them in Review requests.` };
  return { kind: "taken", contributor: c, message: `${c.name} is already on this project.` };
}

export type InviteInput = {
  role: ContributorRole | null;
  email: string;
  access: AccessLevel;
  modules: ModuleId[];
  /** YYYY-MM-DD, or "" for no end date. */
  expires: string;
  share: string;
  /** An Owner's vesting rows while Enable vesting is on; null or absent while it is off. */
  vesting?: VestingRow[] | null;
};
export type InviteField = "role" | "email" | "share" | "vesting" | "modules" | "expires";
export type InviteValue = {
  name: string;
  email: string;
  role: ContributorRole;
  share: number;
  vesting?: Vesting;
  access?: AccessLevel;
  modules?: ModuleId[];
  expiresAt?: number;
  person: KnownPerson | null;
  target: Exclude<InviteTarget, { kind: "taken" }>;
};
export type InviteCheck =
  | { ok: true; value: InviteValue }
  | { ok: false; errors: Partial<Record<InviteField, string>>; first: InviteField };

const INVITE_ORDER: readonly InviteField[] = ["role", "email", "share", "vesting", "modules", "expires"];

/** The Add form's checks, in the form's order. `people`: who an email can belong to; `max`: the most
 *  rows a project holds; `maxShare`: what an Owner can be given (Splits' maxShareFor). */
export function checkInvite(
  input: InviteInput,
  ctx: { list: readonly Contributor[]; people: readonly KnownPerson[]; now: number; maxShare: number; max: number },
): InviteCheck {
  const errors: Partial<Record<InviteField, string>> = {};
  if (!input.role) errors.role = "Select a role first.";
  const email = input.email.trim();
  const person = ctx.people.find((p) => same(p.email, email)) ?? null;
  const name = person?.name ?? email;
  const emailError = emailProblem(email);
  let target: InviteTarget = { kind: "new" };
  if (emailError) errors.email = emailError;
  else {
    target = inviteTargetOf(ctx.list, { email, name }, ctx.now);
    if (target.kind === "taken") errors.email = target.message;
    else if (target.kind === "new" && ctx.list.length >= ctx.max) errors.email = `A project can have up to ${ctx.max} contributors.`;
  }
  let share = 0;
  if (input.role === "coOwner") {
    const s = shareProblem(input.share, ctx.maxShare);
    if ("error" in s) errors.share = s.error;
    else share = s.share;
  }
  let vesting: Vesting | undefined;
  if (input.role === "coOwner" && input.vesting) {
    const v = checkVesting(input.vesting, share);
    if (!v.ok) errors.vesting = v.error;
    else vesting = v.vesting;
  }
  const choices = input.role ? accessChoicesOf(input.role) : [];
  const access = choices.includes(input.access) ? input.access : choices[0];
  if (access) {
    const m = modulesProblem(access, input.modules);
    if (m) errors.modules = m;
  }
  const e = input.role === "coOwner" ? null : expiresProblem(input.expires, ctx.now);
  if (e) errors.expires = e;

  const first = INVITE_ORDER.find((f) => errors[f]);
  if (first || !input.role || target.kind === "taken") return { ok: false, errors, first: first ?? "role" };
  const expiresAt = input.role !== "coOwner" && input.expires ? (expiresAtOf(input.expires) ?? undefined) : undefined;
  return {
    ok: true,
    value: {
      name,
      email,
      role: input.role,
      share,
      ...(vesting ? { vesting } : null),
      ...(access ? { access, modules: access === "edit" ? orderModules(input.modules) : undefined } : null),
      ...(expiresAt !== undefined ? { expiresAt } : null),
      person,
      target,
    },
  };
}

// ─────────────────────────── the changes ───────────────────────────

/** Prototype only (D1): a sample freelancer accepts an invite this long after it is sent. */
export const ACCEPT_MS = 6000;

const event = (kind: AccessEventKind, at: number, extra: Omit<AccessEvent, "kind" | "at"> = {}): AccessEvent => ({ kind, at, ...extra });
const withEvent = (c: Contributor, e: AccessEvent): AccessEvent[] => [...(c.activity ?? []), e];

/** `c` without `keys` (optional fields only). */
function without(c: Contributor, ...keys: (keyof ContributorAccess | "vesting")[]): Contributor {
  const out = { ...c };
  for (const k of keys) delete out[k];
  return out;
}

/** The request's own fields gone, once it is answered. */
const answered = (c: Contributor): Contributor => without(c, "requestedAt", "wantedAccess", "wanted", "requestNote");

function levelFields(role: ContributorRole, access: AccessLevel | undefined, modules: readonly ModuleId[] | undefined): Pick<ContributorAccess, "access" | "modules"> {
  const choices = accessChoicesOf(role);
  if (!choices.length) return {};
  const level = access && choices.includes(access) ? access : choices[0];
  return level === "edit" ? { access: level, modules: orderModules(modules ?? []) } : { access: level };
}

/** The row Send Invitation writes: Invited, with the level, modules and end date it gives. A sample
 *  freelancer (`person`) accepts on their own after ACCEPT_MS. */
export function invitedRow(id: string, value: InviteValue, now: number): Contributor {
  const level = levelFields(value.role, value.access, value.modules);
  return {
    id,
    name: value.name,
    role: value.role,
    share: value.role === "coOwner" ? value.share : 0,
    ...(value.role === "coOwner" && value.vesting ? { vesting: value.vesting } : null),
    addedAt: now,
    email: value.email,
    ...(value.person ? { tone: value.person.tone, freelancerId: value.person.id, acceptsAt: now + ACCEPT_MS } : null),
    ...level,
    ...(value.role !== "coOwner" && value.expiresAt !== undefined ? { expiresAt: value.expiresAt } : null),
    status: "invited",
    source: "invite",
    invitedAt: now,
    activity: [event("invited", now, { by: "you", access: level.access })],
  };
}

/** Invited again on their own row (declined, revoked or ended): history kept, the new terms on it. */
export function reinvited(c: Contributor, value: InviteValue, now: number): Contributor {
  const level = levelFields(value.role, value.access, value.modules);
  return {
    ...without(answered(c), "access", "modules", "expiresAt", "acceptsAt", "vesting"),
    role: value.role,
    share: value.role === "coOwner" ? value.share : 0,
    ...(value.role === "coOwner" && value.vesting ? { vesting: value.vesting } : null),
    email: value.email,
    ...(value.person ? { tone: value.person.tone, freelancerId: value.person.id, acceptsAt: now + ACCEPT_MS } : null),
    ...level,
    ...(value.role !== "coOwner" && value.expiresAt !== undefined ? { expiresAt: value.expiresAt } : null),
    status: "invited",
    source: "invite",
    invitedAt: now,
    updatedAt: now,
    activity: withEvent(c, event("invited", now, { by: "you", access: level.access })),
  };
}

/** A sample freelancer accepting their invite: Active, granted at that moment. */
export function accepted(c: Contributor, at: number): Contributor {
  return { ...without(c, "acceptsAt"), status: "active", grantedAt: at, updatedAt: at, activity: withEvent(c, event("accepted", at)) };
}

/** The list with every sample invite that is due accepted, or null when none is. */
export function acceptDue(list: readonly Contributor[], now: number): Contributor[] | null {
  let changed = false;
  const next = list.map((c) => {
    if (c.status !== "invited" || c.acceptsAt === undefined || c.acceptsAt > now || expired(c, now)) return c;
    changed = true;
    return accepted(c, c.acceptsAt);
  });
  return changed ? next : null;
}

/** When the next sample invite is accepted, or null. */
export function nextAcceptAt(list: readonly Contributor[]): number | null {
  const due = list.filter((c) => c.status === "invited" && c.acceptsAt !== undefined).map((c) => c.acceptsAt as number);
  return due.length ? Math.min(...due) : null;
}

/** Grant view access / Grant edit access (G13): Active at that level, with the modules ticked. */
export function granted(c: Contributor, grant: { access: AccessLevel; modules: readonly ModuleId[] }, now: number): Contributor {
  const had = hasAccessNow(c, now) ? accessOf(c) : null;
  const level = levelFields(c.role, grant.access, grant.modules);
  const kind: AccessEventKind = had === "view" && level.access === "edit" ? "upgraded" : "granted";
  return {
    ...without(answered(c), "access", "modules"),
    ...level,
    status: "active",
    grantedAt: now,
    updatedAt: now,
    activity: withEvent(c, event(kind, now, { by: "you", access: level.access })),
  };
}

/** Decline (G13): someone who already has access keeps it; anyone else is Declined. */
export function declined(c: Contributor, now: number): Contributor {
  const keeps = hasAccessNow(c, now);
  return { ...answered(c), status: keeps ? "active" : "declined", updatedAt: now, activity: withEvent(c, event("declined", now, { by: "you" })) };
}

/** Downgrade to view only (G17): read access to every module, no editable ones. */
export function downgraded(c: Contributor, now: number): Contributor {
  return { ...without(c, "modules"), access: "view", updatedAt: now, activity: withEvent(c, event("downgraded", now, { by: "you" })) };
}

/** Revoke access (G15): no access from now on; the row and its history stay. */
export function revoked(c: Contributor, now: number): Contributor {
  return { ...without(answered(c), "acceptsAt"), status: "revoked", updatedAt: now, activity: withEvent(c, event("revoked", now, { by: "you" })) };
}

/** Save changes in Manage access (G14): the level, the editable modules and the end date, each
 *  change on the timeline. An Owner has nothing here to change. */
export function managed(
  c: Contributor,
  next: { access: AccessLevel; modules: readonly ModuleId[]; expiresAt: number | null },
  now: number,
): Contributor {
  if (c.role === "coOwner") return c;
  const before = accessOf(c);
  const level = levelFields(c.role, next.access, next.modules);
  const events: AccessEvent[] = [];
  if (before !== level.access) events.push(event(level.access === "edit" ? "upgraded" : "downgraded", now, { by: "you" }));
  else if (level.access === "edit" && modulesOf(c).join() !== (level.modules ?? []).join()) events.push(event("modules", now, { by: "you" }));
  const until = next.expiresAt;
  if ((c.expiresAt ?? null) !== until) events.push(event("expires", now, { by: "you", until }));
  if (!events.length) return c;
  return {
    ...without(c, "access", "modules", "expiresAt"),
    ...level,
    ...(until !== null ? { expiresAt: until } : null),
    updatedAt: now,
    activity: [...(c.activity ?? []), ...events],
  };
}

/** Manage access can change a row that has, or is about to get, access — or whose access ended. */
export function canManage(c: Contributor, now: number): boolean {
  if (c.role === "coOwner") return false;
  const s = statusOf(c, now);
  return s === "active" || s === "invited" || s === "ended" || (s === "requested" && c.access !== undefined);
}

/** Downgrade to view only, or why it can't (the row menu's hint). */
export function downgradeBlock(c: Contributor, now: number): string | null {
  if (c.role === "coOwner") return "An Owner has full access.";
  if (!hasAccessNow(c, now) && statusOf(c, now) !== "invited") return "They have no access to change.";
  return accessOf(c) === "edit" ? null : "They already view only.";
}

/** Revoke access, or why it can't. */
export function revokeBlock(c: Contributor, now: number): string | null {
  return hasAccessNow(c, now) || statusOf(c, now) === "invited" ? null : "They have no access to revoke.";
}

/** "Downgrade Cameron to view only?" — the first name, as the Figma writes it. */
export const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

// ─────────────────────────── the stored fields ───────────────────────────

const isTime = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const LEVELS: ReadonlySet<string> = new Set<AccessLevel>(["view", "edit"]);
const STATUSES: ReadonlySet<string> = new Set<AccessStatus>(["invited", "requested", "active", "declined", "revoked"]);
const SOURCES: ReadonlySet<string> = new Set<AccessSource>(["invite", "link", "job"]);
const KINDS: ReadonlySet<string> = new Set<AccessEventKind>(Object.keys(EVENT_TEXT) as AccessEventKind[]);
const TONE = /^var\(--color-[a-z0-9-]+\)$/;
const SHORT_ID = /^[a-z0-9_-]{1,64}$/i;
const ACTIVITY_MAX = 50;

function text(v: unknown, max: number): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  return t && t.length <= max ? t : undefined;
}

function modulesListIn(raw: unknown): ModuleId[] | undefined {
  return Array.isArray(raw) ? orderModules(raw.filter(isModule)) : undefined;
}

function eventIn(raw: unknown): AccessEvent | null {
  if (typeof raw !== "object" || raw === null) return null;
  const x = raw as Record<string, unknown>;
  if (typeof x.kind !== "string" || !KINDS.has(x.kind) || !isTime(x.at)) return null;
  return {
    kind: x.kind as AccessEventKind,
    at: x.at,
    ...(x.by === "you" ? { by: "you" as const } : null),
    ...(typeof x.access === "string" && LEVELS.has(x.access) ? { access: x.access as AccessLevel } : null),
    ...(isModule(x.module) ? { module: x.module } : null),
    ...(typeof x.source === "string" && SOURCES.has(x.source) ? { source: x.source as AccessSource } : null),
    ...(isTime(x.until) || x.until === null ? { until: x.until as number | null } : null),
  };
}

/** A stored row's access fields, each kept only when it parses; an Owner keeps no level, modules or end. */
export function accessIn(x: Record<string, unknown>, role: ContributorRole): ContributorAccess {
  const out: ContributorAccess = {};
  const email = text(x.email, 254);
  if (email) out.email = email;
  if (typeof x.tone === "string" && TONE.test(x.tone)) out.tone = x.tone;
  if (typeof x.freelancerId === "string" && SHORT_ID.test(x.freelancerId)) out.freelancerId = x.freelancerId;
  if (role !== "coOwner") {
    if (typeof x.access === "string" && LEVELS.has(x.access) && accessChoicesOf(role).includes(x.access as AccessLevel)) {
      out.access = x.access as AccessLevel;
    }
    const modules = out.access === "edit" ? modulesListIn(x.modules) : undefined;
    if (modules) out.modules = modules;
    if (isTime(x.expiresAt)) out.expiresAt = x.expiresAt;
  }
  if (typeof x.status === "string" && STATUSES.has(x.status)) out.status = x.status as AccessStatus;
  if (typeof x.source === "string" && SOURCES.has(x.source)) out.source = x.source as AccessSource;
  if (out.source === "job") {
    const jobId = typeof x.jobId === "string" && SHORT_ID.test(x.jobId) ? x.jobId : undefined;
    const jobTitle = text(x.jobTitle, 120);
    if (jobId) out.jobId = jobId;
    if (jobTitle) out.jobTitle = jobTitle;
  }
  for (const key of ["invitedAt", "acceptsAt", "grantedAt", "lastOpenedAt", "requestedAt"] as const) {
    if (isTime(x[key])) out[key] = x[key] as number;
  }
  if (isModule(x.lastOpenedModule)) out.lastOpenedModule = x.lastOpenedModule;
  if (Array.isArray(x.activity)) {
    const events = x.activity.map(eventIn).filter((e): e is AccessEvent => e !== null);
    if (events.length) out.activity = events.slice(-ACTIVITY_MAX);
  }
  if (typeof x.wantedAccess === "string" && LEVELS.has(x.wantedAccess)) out.wantedAccess = x.wantedAccess as AccessLevel;
  const wanted = modulesListIn(x.wanted);
  if (wanted) out.wanted = wanted;
  const note = text(x.requestNote, 500);
  if (note) out.requestNote = note;
  return out;
}

const ACCESS_KEYS: readonly (keyof ContributorAccess)[] = [
  "email",
  "tone",
  "freelancerId",
  "access",
  "modules",
  "expiresAt",
  "status",
  "source",
  "jobId",
  "jobTitle",
  "invitedAt",
  "acceptsAt",
  "grantedAt",
  "lastOpenedAt",
  "lastOpenedModule",
  "activity",
  "requestedAt",
  "wantedAccess",
  "wanted",
  "requestNote",
];

/** The stored row already holds exactly these access fields, so the normalizer can hand it back as it is. */
export function sameAccess(raw: Record<string, unknown>, kept: ContributorAccess): boolean {
  return ACCESS_KEYS.every((k) => JSON.stringify(raw[k]) === JSON.stringify(kept[k]));
}
