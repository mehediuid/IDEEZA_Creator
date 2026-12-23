"use client";

// The mailbox's record (ideeza:admin:email, Prototype only: nothing leaves this browser), read through the
// panel's shared slot (members/use-members.ts), and the other pages' records it reads: Service Provider ›
// Documents, Investor › Documents, Users › User Management and Service Providers (their invitations),
// Investor › Contact and Finance › Payroll (who a group holds, who an address is). The page asks for
// everything worked out at once: every mail, template and group, and who an address is.

import * as React from "react";
import { slot, useRecord, useNow, usePayroll } from "@/components/admin/members/use-members";
import { useAdminDocuments, documentsStore } from "@/components/admin/documents/use-admin-documents";
import { useAdminUsers } from "@/components/admin/users/use-admin-users";
import { useAdminProviders } from "@/components/admin/providers/use-admin-providers";
import { worldOf } from "@/lib/admin/payroll-actions";
import { useInvestorContacts } from "@/components/admin/investors/use-investor-contacts";
import { useToday } from "@/components/admin/dashboard/period";
import { INVESTOR_DOCS_KEY, investorDocsStoreOf, type InvestorType } from "@/lib/admin/investor-documents";
import { EMAIL_KEY, directoryOf, emailStoreOf, groupsOf, mailsOf, templatesOf, type EmailStore, type Group, type Mail, type Template } from "@/lib/admin/email";
import type { DayKey } from "@/lib/blog/date-range";

const EMAIL = slot<EmailStore>(EMAIL_KEY, emailStoreOf);
const useInvestorDocuments = documentsStore<InvestorType>(INVESTOR_DOCS_KEY, investorDocsStoreOf);

export const useEmailStore = () => useRecord(EMAIL);

export type Mailbox = {
  today: DayKey;
  now: number;
  store: EmailStore;
  mails: Mail[];
  templates: Template[];
  groups: Group[];
  directory: ReadonlyMap<string, string>;
  update: (change: (s: EmailStore) => EmailStore) => boolean;
  restore: (s: EmailStore) => boolean;
};

/** Every mail (null while this browser is read): all the sidebar's count needs. */
export function useMails(): { today: DayKey; now: number; mails: Mail[] } | null {
  const today = useToday();
  const minute = useNow();
  const { store } = useEmailStore();
  const docs = useAdminDocuments().store;
  const invDocs = useInvestorDocuments().store;
  const users = useAdminUsers().store;
  const providers = useAdminProviders().store;
  // A mail of today is listed once its moment has come, against the minute the page opened.
  const [opened] = React.useState(() => Date.now());
  const now = Math.max(opened, minute ?? 0);
  const mails = React.useMemo(
    () => (today && store && docs && invDocs && users && providers ? mailsOf(store, { documents: docs, investorDocuments: invDocs, users, providers }, today, opened) : null),
    [today, store, docs, invDocs, users, providers, opened],
  );
  return today && mails ? { today, now, mails } : null;
}

/** Null while the page reads this browser. */
export function useMailbox(): Mailbox | null {
  const box = useMails();
  const today = box?.today ?? null;
  const { store, update, restore } = useEmailStore();
  const users = useAdminUsers().store;
  const providers = useAdminProviders().store;
  const investors = useInvestorContacts().store;
  const payroll = usePayroll().store;

  const people = React.useMemo(() => (providers && investors && payroll ? { providers, investors, payroll: worldOf(payroll) } : null), [providers, investors, payroll]);
  const templates = React.useMemo(() => (store ? templatesOf(store) : null), [store]);
  const groups = React.useMemo(() => (today && store && people ? groupsOf(store, today, people) : null), [today, store, people]);
  const directory = React.useMemo(() => (today && users && people ? directoryOf(today, users, people) : null), [today, users, people]);

  if (!box || !store || !templates || !groups || !directory) return null;
  return { ...box, store, templates, groups, directory, update, restore };
}
