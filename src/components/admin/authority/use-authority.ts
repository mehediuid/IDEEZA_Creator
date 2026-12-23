"use client";

// Authority Content's record (ideeza:admin:authority, Prototype only): contents added, edited, deleted or
// published here, over the samples in lib/admin/authority.ts. Read with the panel's one record hook
// (members/use-members.ts); Undo puts the record back as it was.

import * as React from "react";
import { AUTHORITY_KEY, authorityStoreOf, type AuthorityStore, type LiveTexts } from "@/lib/admin/authority";
import { useAdminFaq } from "../faq/use-admin-faq";
import { useLegal } from "../legal/use-legal";
import { slot, useRecord } from "../members/use-members";

const AUTHORITY = slot<AuthorityStore>(AUTHORITY_KEY, authorityStoreOf);
export const useAuthority = () => useRecord(AUTHORITY);

/** What Legal and FAQ say now: the contents that come from them (null while this browser is read). */
export function useLiveTexts(): LiveTexts | null {
  const { store: legal } = useLegal();
  const { store: faq } = useAdminFaq();
  return React.useMemo(() => (legal && faq ? { legal, faq } : null), [legal, faq]);
}
