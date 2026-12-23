"use client";

// The bell's feed (lib/admin/bell.ts), live: every queue read from the records its page reads, so a notice
// goes quiet here the moment it is dealt with there. Worked out once the page is idle: the bell is on every
// page and must not hold one up.

import * as React from "react";
import type { PanelFeed } from "@/components/notifications/notice-panel";
import { BELL_READ_KEY, bellListOf, bellNoticesOf, type BellRecords } from "@/lib/admin/bell";
import { capabilitiesOf } from "@/lib/admin/capabilities";
import { disputesOf } from "@/lib/admin/disputes";
import { reportsOf } from "@/lib/admin/reports";
import { leaveRequestsOf } from "@/lib/admin/staff-leave";
import { shownOf, withdrawalsOn } from "@/lib/admin/withdrawals";
import { addDays } from "@/lib/blog/date-range";
import { parseStored, readStoredKey, useStoredKey, writeStoredKey } from "@/lib/key-store";
import { groupNotices } from "@/lib/notifications/filter";
import { addReadKeys, decodeReadKeys, isNoticeRead } from "@/lib/notifications/read";
import type { Notice } from "@/lib/notifications/types";
import { useAdminAccount } from "./account/use-admin-account";
import { useAdminBlog } from "./blog/use-admin-blog";
import { useAdminCapabilities } from "./capabilities/use-admin-capabilities";
import { useAdminDisputes } from "./disputes/use-admin-disputes";
import { useAdminFeedback } from "./feedback/use-admin-feedback";
import { useJournalStore, useWithdrawals } from "./finance/journal/use-journal";
import { useLeaveStore, useNow, useStaff, useToday } from "./members/use-members";
import { useAdminProviders } from "./providers/use-admin-providers";
import { useAdminReports } from "./reports/use-admin-reports";

/** Withdrawals are sent within three days, so older days have nothing waiting. */
const WITHDRAW_DAYS = 4;

/** True once the page has had its first quiet moment. */
function useIdle(): boolean {
  const [idle, setIdle] = React.useState(false);
  React.useEffect(() => {
    if (!("requestIdleCallback" in window)) {
      const t = setTimeout(() => setIdle(true), 500);
      return () => clearTimeout(t);
    }
    const id = window.requestIdleCallback(() => setIdle(true), { timeout: 3000 });
    return () => window.cancelIdleCallback(id);
  }, []);
  return idle;
}

/** Marks notices read in this browser; false when it couldn't be kept. */
export function markBellRead(list: readonly Notice[]): boolean {
  if (!list.length) return true;
  const current = decodeReadKeys(parseStored(readStoredKey(BELL_READ_KEY)).value);
  return writeStoredKey(BELL_READ_KEY, addReadKeys(current, list.map((n) => n.id))).ok;
}

export type BellFeed = PanelFeed & { unread: number };

/** Null while the records are read. */
export function useBell(): BellFeed | null {
  const idle = useIdle();
  const day = useToday();
  const today = idle ? day : null;
  const now = useNow();
  const account = useAdminAccount().store;
  const reports = useAdminReports().store;
  const disputes = useAdminDisputes().store;
  const capabilities = useAdminCapabilities().store;
  const providers = useAdminProviders().store;
  const withdrawals = useWithdrawals().store;
  const journal = useJournalStore();
  const leave = useLeaveStore().store;
  const staff = useStaff(today);
  const blogs = useAdminBlog().rows;
  const feedback = useAdminFeedback().rows;
  const stored = useStoredKey(BELL_READ_KEY);
  const keys = React.useMemo(() => new Set(decodeReadKeys(parseStored(stored.raw).value)), [stored.raw]);

  const records = React.useMemo((): BellRecords | null => {
    if (!today || !reports || !disputes || !capabilities || !providers || !withdrawals || !journal || !leave || !staff || !blogs || !feedback) return null;
    return {
      reports: reportsOf(reports, today),
      disputes: disputesOf(disputes, today),
      capabilities: capabilitiesOf(capabilities, providers, today),
      withdrawals: Array.from({ length: WITHDRAW_DAYS }, (_, i) => withdrawalsOn(addDays(today, -i), today)).flat().map((w) => shownOf(w, withdrawals)),
      journal: journal.entries,
      leave: { requests: leaveRequestsOf(today, staff.world), store: leave, nameOf: (id) => staff.byId.get(id)?.name ?? "A former member" },
      blogs,
      feedback,
    };
  }, [today, reports, disputes, capabilities, providers, withdrawals, journal, leave, staff, blogs, feedback]);

  return React.useMemo(() => {
    if (!records || !account || now === null || !stored.hydrated) return null;
    const all = bellNoticesOf(records, account.notices, now);
    const list = bellListOf(all, keys, now);
    const isRead = (n: Notice) => isNoticeRead(n, keys);
    const unreadList = all.filter((n) => !isRead(n));
    return { list, groups: groupNotices(list, "daily", now), unread: unreadList.length, unreadList, isRead, projectName: () => null };
  }, [records, account, now, stored.hydrated, keys]);
}
