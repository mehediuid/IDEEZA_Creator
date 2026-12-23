// The Super Admin's own account: Profile (/admin/profile) and Settings (/admin/settings).
//
// Profile: the Figma's frame (Super Admin V2 › Profile, 2250:66227) is a freelancer's portfolio (skills, top
// specialties, a cover picture, Parts & Agile Module, social links). The owner said it isn't right and asked
// for what a super admin's profile should hold (2026-12-22). Kept from it: photo, name, designation,
// Edit Profile, About Me, location, Member Since. Added: how to reach them and what they did in
// this panel lately. Left out: everything that sells a person's skills.
//
// Settings (no Figma, "as needed"): sign-in and security, which news reaches the Super Admin and how, and how
// the panel looks. Settings that already have a page stay there (Members Manage › Settings, Plan & Pricing).
//
// Prototype only: kept in this browser (ideeza:admin:account); there is no admin sign-in yet, so a password
// is never stored, only the moment it was changed.
//
// Relative imports only (node:test loads this).

import { newBackupCodes, type BackupCode } from "../account/security";
import { isEmail } from "../account/auth";

export const ADMIN_ACCOUNT_KEY = "ideeza:admin:account";

export const NAME_MAX = 80;
export const DESIGNATION_MAX = 80;
export const ABOUT_MAX = 600;
export const PHONE_MAX = 24;
export const LOCATION_MAX = 80;

export type AdminProfile = {
  name: string;
  designation: string;
  phone: string;
  location: string;
  about: string;
  /** A 256 px JPEG as a data URL, or none (initials). */
  photo: string | null;
};

/** What the Super Admin hears about: each is a queue somebody waits in. */
export const NOTICES = [
  { id: "reports", label: "New report" },
  { id: "disputes", label: "New dispute" },
  { id: "capabilities", label: "Capability to verify" },
  { id: "withdrawals", label: "Withdraw request" },
  { id: "journal", label: "Journal entry to approve" },
  { id: "leave", label: "Leave request" },
  { id: "blogs", label: "Blog to review" },
  { id: "feedback", label: "New feedback" },
] as const;
export type NoticeId = (typeof NOTICES)[number]["id"];
export type Channel = "panel" | "email";
export type NoticeChoice = Record<Channel, boolean>;

export type AdminDevice = { id: string; name: string; app: string; where: string; lastActive: number };

export type AdminAccount = {
  v: 1;
  profile: AdminProfile;
  email: string;
  passwordChangedAt: number;
  twoStep: { secret: string; since: number; backup: BackupCode[] } | null;
  /** Sample devices signed out here. */
  signedOut: string[];
  notices: Record<NoticeId, NoticeChoice>;
};

/** Super Admin since IDEEZA launched (the panel's first day). */
export const MEMBER_SINCE = "2025-01-01";

const at = (y: number, m: number, d: number, h: number, min: number) => new Date(y, m - 1, d, h, min).getTime();

export const SAMPLE_PROFILE: AdminProfile = {
  name: "Zayan Mirza",
  designation: "Chief Executive Officer",
  phone: "+880 1700 000000",
  location: "Dhaka, Bangladesh",
  about:
    "I run IDEEZA and look after this panel: who joins, what goes live, how money moves and how our teams work. Write to me about anything that needs a final decision.",
  photo: null,
};

/** Money and people waiting come by email too; the rest stays in the panel. */
const EMAILED: ReadonlySet<NoticeId> = new Set(["disputes", "withdrawals", "journal"]);
export const DEFAULT_NOTICES = Object.fromEntries(NOTICES.map((n) => [n.id, { panel: true, email: EMAILED.has(n.id) }])) as Record<
  NoticeId,
  NoticeChoice
>;

export const SAMPLE_ACCOUNT: AdminAccount = {
  v: 1,
  profile: SAMPLE_PROFILE,
  email: "zayan.mirza@ideeza.com",
  passwordChangedAt: at(2026, 9, 14, 10, 20),
  twoStep: null,
  signedOut: [],
  notices: DEFAULT_NOTICES,
};

/** The other places the sample Super Admin is signed in; active this many hours before now. */
const DEVICES: readonly (Omit<AdminDevice, "lastActive"> & { hoursAgo: number })[] = [
  { id: "phone", name: "Android phone", app: "Chrome", where: "Dhaka, Bangladesh", hoursAgo: 5 },
  { id: "office", name: "Windows PC", app: "Edge", where: "Dhaka, Bangladesh", hoursAgo: 76 },
];
export const otherDevicesOf = (a: Pick<AdminAccount, "signedOut">, now: number): AdminDevice[] =>
  DEVICES.filter((d) => !a.signedOut.includes(d.id)).map(({ hoursAgo, ...d }) => ({ ...d, lastActive: now - hoursAgo * 3_600_000 }));

// ── The record ───────────────────────────────────────────────────────────────

const obj = (x: unknown): Record<string, unknown> =>
  x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {};
const text = (x: unknown, fallback: string, max: number) => (typeof x === "string" ? x.slice(0, max) : fallback);

export function adminAccountOf(raw: unknown): AdminAccount {
  const r = obj(raw);
  if (r.v !== 1) return SAMPLE_ACCOUNT;
  const p = obj(r.profile);
  const n = obj(r.notices);
  const t = obj(r.twoStep);
  return {
    v: 1,
    profile: {
      name: text(p.name, SAMPLE_PROFILE.name, NAME_MAX).trim() || SAMPLE_PROFILE.name,
      designation: text(p.designation, SAMPLE_PROFILE.designation, DESIGNATION_MAX),
      phone: text(p.phone, SAMPLE_PROFILE.phone, PHONE_MAX),
      location: text(p.location, SAMPLE_PROFILE.location, LOCATION_MAX),
      about: text(p.about, SAMPLE_PROFILE.about, ABOUT_MAX),
      photo: typeof p.photo === "string" && p.photo.startsWith("data:image/jpeg") ? p.photo : null,
    },
    email: typeof r.email === "string" && isEmail(r.email) ? r.email : SAMPLE_ACCOUNT.email,
    passwordChangedAt: typeof r.passwordChangedAt === "number" ? r.passwordChangedAt : SAMPLE_ACCOUNT.passwordChangedAt,
    twoStep:
      typeof t.secret === "string" && typeof t.since === "number" && Array.isArray(t.backup)
        ? { secret: t.secret, since: t.since, backup: t.backup.filter((b): b is BackupCode => typeof obj(b).code === "string") }
        : null,
    signedOut: Array.isArray(r.signedOut) ? r.signedOut.filter((x): x is string => typeof x === "string") : [],
    notices: Object.fromEntries(
      NOTICES.map(({ id }) => {
        const c = obj(n[id]);
        const d = DEFAULT_NOTICES[id];
        return [id, { panel: typeof c.panel === "boolean" ? c.panel : d.panel, email: typeof c.email === "boolean" ? c.email : d.email }];
      }),
    ) as Record<NoticeId, NoticeChoice>,
  };
}

export const initialsOf = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
};

// ── Edit Profile ─────────────────────────────────────────────────────────────

export type ProfileProblems = Partial<Record<"name" | "designation" | "phone", string>>;
export function profileProblemsOf(p: AdminProfile): ProfileProblems {
  const out: ProfileProblems = {};
  if (!p.name.trim()) out.name = "Enter your name.";
  if (!p.designation.trim()) out.designation = "Enter your designation.";
  const phone = p.phone.trim();
  const digits = phone.replace(/\D/g, "").length;
  if (phone && (!/^\+?[\d\s()-]+$/.test(phone) || digits < 7 || digits > 15))
    out.phone = "Enter a phone number with its country code, like +880 1700 000000.";
  return out;
}

export const cleanProfile = (p: AdminProfile): AdminProfile => ({
  ...p,
  name: p.name.trim().replace(/\s+/g, " "),
  designation: p.designation.trim(),
  phone: p.phone.trim(),
  location: p.location.trim(),
  about: p.about.trim(),
});
export const sameProfile = (a: AdminProfile, b: AdminProfile) => JSON.stringify(cleanProfile(a)) === JSON.stringify(cleanProfile(b));

// ── Settings ─────────────────────────────────────────────────────────────────

export function emailProblem(next: string, now: string): string | null {
  const e = next.trim().toLowerCase();
  if (!e) return "Enter your new email.";
  if (!isEmail(e)) return "Enter an email like name@ideeza.com.";
  if (e === now.toLowerCase()) return "That's the email you sign in with now.";
  return null;
}

export const withNotice = (a: AdminAccount, id: NoticeId, channel: Channel, on: boolean): AdminAccount => ({
  ...a,
  notices: { ...a.notices, [id]: { ...a.notices[id], [channel]: on } },
});
export const withTwoStep = (a: AdminAccount, secret: string, now: number): AdminAccount => ({
  ...a,
  twoStep: { secret, since: now, backup: newBackupCodes() },
});
export const withoutDevices = (a: AdminAccount, ids: readonly string[]): AdminAccount => ({
  ...a,
  signedOut: [...new Set([...a.signedOut, ...ids])],
});

// ── Recent activity ──────────────────────────────────────────────────────────

export type AdminAct = { id: string; at: number; words: string; section: string; href: string };

type JournalRow = { id: string; number: string | null; name: string; maker: string; status: string; createdAt: number | null };
type BlogRow = { id: string; title: string; mine: boolean; status: string; createdAt: number };
type NewsRow = { id: string; title: string; writer: string; postedAt: number };
type SendRow = { id: string; name: string; owner: string; files: readonly unknown[]; at: number };

/** What the Super Admin made in this panel, newest first, from the pages' own records. */
export function activityOf(
  src: { journal: readonly JournalRow[]; blogs: readonly BlogRow[]; news: readonly NewsRow[]; sends: readonly SendRow[]; investorSends?: readonly SendRow[] },
  now: number,
): AdminAct[] {
  const out: AdminAct[] = [];
  for (const e of src.journal)
    if (e.maker === "super-admin" && e.createdAt)
      out.push({
        id: `j-${e.id}`,
        at: e.createdAt,
        words: `Made journal entry ${e.number ?? e.name}`,
        section: "Finance › Journal",
        href: `/admin/finance/journal?period=all&entry=${encodeURIComponent(e.id)}`,
      });
  for (const b of src.blogs)
    if (b.mine)
      out.push({
        id: `b-${b.id}`,
        at: b.createdAt,
        words: `Wrote “${b.title}”`,
        section: "Blog",
        href: `/admin/blog/${encodeURIComponent(b.id)}`,
      });
  for (const n of src.news)
    if (n.writer === "super")
      out.push({
        id: `n-${n.id}`,
        at: n.postedAt,
        words: `Posted “${n.title}”`,
        section: "Investor › News & Update",
        href: `/admin/investor/news/${encodeURIComponent(n.id)}`,
      });
  const sent = (rows: readonly SendRow[], key: string, section: string, page: string) => {
    for (const s of rows)
      if (s.owner === "super")
        out.push({
          id: `${key}-${s.id}`,
          at: s.at,
          words: `Sent ${s.files.length === 1 ? "a document" : `${s.files.length} documents`} to ${s.name}`,
          section,
          href: `${page}?document=${encodeURIComponent(s.id)}`,
        });
  };
  sent(src.sends, "d", "Service Provider › Documents", "/admin/service-provider/documents");
  sent(src.investorSends ?? [], "i", "Investor › Documents", "/admin/investor/documents");
  return out.filter((a) => a.at <= now).sort((a, b) => b.at - a.at || (a.id < b.id ? -1 : 1));
}
