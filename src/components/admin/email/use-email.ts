"use client";

// The mailbox's record (ideeza:admin:email, Prototype only: nothing leaves this browser), read through the
// panel's shared slot (members/use-members.ts), and the other pages' records it reads: Service Provider ›
// Documents, Investor › Documents, Users › User Management (their invitations) and Investor › Contact. The
// page asks for everything worked out at once: every mail, template and group, and who an address is.

import * as React from "react";
import { slot, useRecord, useNow } from "@/components/admin/members/use-members";
import { useAdminDocuments, documentsStore } from "@/components/admin/documents/use-admin-documents";
import { useAdminUsers } from "@/components/admin/users/use-admin-users";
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

/** Null while the page reads this browser. */
export function useMailbox(): Mailbox | null {
  const today = useToday();
  const minute = useNow();
  const { store, update, restore } = useEmailStore();
  const docs = useAdminDocuments().store;
  const invDocs = useInvestorDocuments().store;
  const users = useAdminUsers().store;
  const investors = useInvestorContacts().store;
  // The samples' moments count back from the minute the page opened (a mail of today never lands after it).
  const [opened] = React.useState(() => Date.now());
  const now = Math.max(opened, minute ?? 0);

  const mails = React.useMemo(
    () => (today && store && docs && invDocs && users ? mailsOf(store, { documents: docs, investorDocuments: invDocs, users }, today, opened) : null),
    [today, store, docs, invDocs, users, opened],
  );
  const templates = React.useMemo(() => (today && store ? templatesOf(store, today) : null), [today, store]);
  const groups = React.useMemo(() => (today && store ? groupsOf(store, today) : null), [today, store]);
  const directory = React.useMemo(() => (today && users && investors ? directoryOf(today, users, investors) : null), [today, users, investors]);

  if (!today || !store || !mails || !templates || !groups || !directory) return null;
  return { today, now, store, mails, templates, groups, directory, update, restore };
}
