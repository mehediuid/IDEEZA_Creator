"use client";

// Investor › Documents (Figma Super Admin V2 › Investor › Documents, 2188:74209): Service Provider ›
// Documents' page for investors — the same header with Send New Documents, search, the Figma's three
// filters (Investor type, Owner, Date), table, ⋮ menu, what-was-sent dialog and send dialog — with the
// investor's name and type in the provider's place. Whom it knows by email is Investor › Contact's list
// (the samples and anyone the admin added there), so a send to them fills their name and type and wears
// their colour. Prototype only: lib/admin/investor-documents.ts.

import * as React from "react";
import { contactsOf } from "@/lib/admin/investor-contacts";
import { INVESTOR_DOCS_KEY, INVESTOR_TYPES, investorByEmail, investorDocsStoreOf, investorSendsOf, type InvestorType } from "@/lib/admin/investor-documents";
import { useToday } from "../dashboard/period";
import { DocumentsList, DocumentsLoading, DocumentsShell, type DocPage } from "../documents/documents-page";
import { documentsStore } from "../documents/use-admin-documents";
import { useInvestorContacts } from "./use-investor-contacts";

const useInvestorDocuments = documentsStore<InvestorType>(INVESTOR_DOCS_KEY, investorDocsStoreOf);

export function InvestorDocumentsPage() {
  return (
    <DocumentsShell>
      <InvestorDocuments />
    </DocumentsShell>
  );
}

function InvestorDocuments() {
  const today = useToday();
  const { store: contactsStore } = useInvestorContacts();
  const api = useInvestorDocuments();
  const people = React.useMemo(() => (today && contactsStore ? contactsOf(contactsStore, today) : null), [today, contactsStore]);
  const page = React.useMemo<DocPage<InvestorType> | null>(
    () =>
      today && people
        ? {
            nameLabel: "Investor name",
            kindLabel: "Investor type",
            kinds: INVESTOR_TYPES,
            kindWord: (k) => k,
            byEmail: (email) => investorByEmail(people, email),
            caption: "Documents sent to investors",
            emptyBody: "Documents you send to investors show here.",
            searchLabel: "Search by the investor's name or email",
            toWords: (k) => `to a ${k.toLowerCase()} investor`,
            idPrefix: "idoc",
            rows: (store) => investorSendsOf(store, today, people),
          }
        : null,
    [today, people],
  );
  if (!page) return <DocumentsLoading />;
  return <DocumentsList page={page} api={api} />;
}
