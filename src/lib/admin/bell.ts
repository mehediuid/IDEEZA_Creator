// The bell at the foot of the Super Admin's sidebar: what reached this admin and waits for them. Not to be
// confused with the sidebar's Notification page (notification.ts), where the admin writes notifications and
// sends them to IDEEZA's people.
//
// Each notice is a real record on the page it opens: the queues Settings › notices names (admin-account.ts
// NOTICES), and a notice switched off there isn't listed. It is read once opened here or marked read, and also
// once it is dealt with on its page. The list, its read keys and its days work as the Creator panel's bell
// (lib/notifications). Withdrawals are asked for by the dozen, so a day's are one notice.
//
// Prototype only: the read keys are kept in this browser (ideeza:admin:bell:read).
//
// Relative imports only (node:test loads this).

import { BELL_MAX, bellNotices } from "../notifications/filter";
import { isNoticeRead } from "../notifications/read";
import type { Notice } from "../notifications/types";
import { dateOf } from "../blog/date-range";
import type { NoticeChoice, NoticeId } from "./admin-account";
import type { AdminBlog } from "./blog";
import { KIND_WORD, type Capability } from "./capabilities";
import { claimOf, personOf, type AdminDispute } from "./disputes";
import type { Feedback } from "./feedback";
import type { StoredEntry } from "./journal";
import { mainTypeOf, type AdminReport } from "./reports";
import { leaveKindWord, statusIn, type LeaveRequest, type LeaveStore } from "./staff-leave";
import { usdWords, type ShownWithdraw } from "./withdrawals";

export const BELL_READ_KEY = "ideeza:admin:bell:read";

export type BellRecords = {
  reports: readonly AdminReport[];
  disputes: readonly AdminDispute[];
  capabilities: readonly Capability[];
  /** The last days' withdrawals. */
  withdrawals: readonly ShownWithdraw[];
  journal: readonly StoredEntry[];
  leave: { requests: readonly LeaveRequest[]; store: LeaveStore; nameOf: (member: string) => string };
  blogs: readonly AdminBlog[];
  feedback: readonly Feedback[];
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** The notice kinds are the Creator panel's; none of these is one of them. */
const kind = "other" as const;

const MAKE: { [K in NoticeId]: (r: BellRecords) => Notice[] } = {
  reports: ({ reports }) =>
    reports.flatMap((c) => {
      const href = `/admin/users/reports?report=${c.id}`;
      const what = `“${c.target.name}”`;
      const out: Notice[] = [
        {
          id: `report:${c.id}:${c.lastAt}`,
          kind,
          tag: "New report",
          title: `${what} was reported`,
          body: mainTypeOf(c).type,
          href,
          at: c.lastAt,
          read: c.status !== "new",
        },
      ];
      if (c.state.appeal) {
        out.push({ id: `appeal:${c.id}:${c.state.appeal.at}`, kind, tag: "Report appeal", title: `${c.owner.name} appealed the decision on ${what}`, body: c.state.appeal.reason, href, at: c.state.appeal.at, read: c.status !== "appealed" });
      }
      return out;
    }),
  disputes: ({ disputes }) =>
    disputes.map((c) => ({
      id: `dispute:${c.id}`,
      kind,
      tag: "New dispute",
      title: `${personOf(c, c.openedBy).name} opened a dispute on ${c.contract.title}`,
      body: `${c.id} · ${c.reason}`,
      href: `/admin/service-provider/disputes/${c.id}`,
      at: claimOf(c).at,
      read: c.status !== "new",
    })),
  capabilities: ({ capabilities }) =>
    capabilities.map((c) => ({
      id: `capability:${c.id}`,
      kind,
      tag: "Capability to verify",
      title: `${c.name} sent ${KIND_WORD[c.kind]} to be verified`,
      body: c.keySpecs,
      href: `/admin/service-provider/capabilities?capability=${c.id}`,
      at: c.submittedAt,
      read: c.status !== "pending",
    })),
  withdrawals: ({ withdrawals }) => {
    const days = new Map<string, ShownWithdraw[]>();
    for (const w of withdrawals) days.set(w.day, [...(days.get(w.day) ?? []), w]);
    return [...days].map(([day, list]) => {
      const waiting = list.filter((w) => w.status === "requested").length;
      return {
        id: `withdrawals:${day}`,
        kind,
        tag: "Withdraw request",
        title: `${plural(list.length, "creator", "creators")} asked to withdraw ${usdWords(list.reduce((n, w) => n + w.cents, 0))}`,
        body: waiting ? `${waiting} waiting to be sent` : "None waiting",
        href: "/admin/finance/withdraw-requests",
        at: Math.max(...list.map((w) => w.at)),
        read: waiting === 0,
      };
    });
  },
  journal: ({ journal }) =>
    journal
      .filter((e) => e.maker !== "super-admin" && e.submittedAt !== null)
      .map((e) => ({
        id: `journal:${e.id}:${e.submittedAt}`,
        kind,
        tag: "Journal entry to approve",
        title: "An Admin sent a Journal entry for approval",
        body: e.form?.memo || undefined,
        href: `/admin/finance/journal?entry=${e.id}`,
        at: e.submittedAt!,
        read: e.state !== "pending",
      })),
  // The manager's step comes first: a request reaches the Super Admin once the manager has said yes. Only the
  // ones still waiting: 300 people's decided leave would bury everything else.
  leave: ({ leave }) =>
    leave.requests
      .filter((r) => r.managerStatus === "approved" && !leave.store.deleted.includes(r.id) && statusIn(leave.store, r) === "pending")
      .map((r) => ({
        id: `leave:${r.id}`,
        kind,
        tag: "Leave request",
        title: `${leave.nameOf(r.member)} asked for ${leaveKindWord(r.kind)}`,
        body: r.reason,
        href: `/admin/members/leave?request=${r.id}`,
        at: dateOf(r.requestedOn).getTime(),
      })),
  blogs: ({ blogs }) =>
    blogs
      .filter((b) => !b.mine && (b.status === "pending" || b.status === "resubmitted"))
      .map((b) => ({ id: `blog:${b.id}:${b.at}`, kind, tag: "Blog to review", title: `${b.writer.name} sent “${b.title}”`, href: `/admin/blog/${b.id}`, at: b.at })),
  feedback: ({ feedback }) =>
    feedback.map((f) => ({
      id: `feedback:${f.id}`,
      kind,
      tag: "New feedback",
      title: f.title,
      body: f.sender?.name,
      href: `/admin/feedback?feedback=${f.id}`,
      at: f.at,
      read: f.status !== "pending",
    })),
};

/** Every notice up to `now` that Settings lets into the panel, unsorted. */
export const bellNoticesOf = (r: BellRecords, choices: Record<NoticeId, NoticeChoice>, now: number): Notice[] =>
  (Object.keys(MAKE) as NoticeId[]).filter((id) => choices[id].panel).flatMap((id) => MAKE[id](r)).filter((n) => n.at <= now);

/** The panel's list, newest first: everything unread, so the count and the list agree, and the newest read
 *  ones (a month's at most) where there is room. */
export function bellListOf(all: readonly Notice[], keys: ReadonlySet<string>, now: number): Notice[] {
  const unread = all.filter((n) => !isNoticeRead(n, keys));
  const read = bellNotices(all.filter((n) => isNoticeRead(n, keys)), keys, now).slice(0, Math.max(0, BELL_MAX - unread.length));
  return [...unread, ...read].sort((a, b) => b.at - a.at || a.id.localeCompare(b.id));
}
