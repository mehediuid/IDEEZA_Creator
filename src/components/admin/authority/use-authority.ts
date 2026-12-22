"use client";

// Authority Content's record (ideeza:admin:authority, Prototype only): contents added, edited, deleted or
// published here, over the samples in lib/admin/authority.ts. Read with the panel's one record hook
// (members/use-members.ts); Undo puts the record back as it was.

import { AUTHORITY_KEY, authorityStoreOf, type AuthorityStore } from "@/lib/admin/authority";
import { slot, useRecord } from "../members/use-members";

const AUTHORITY = slot<AuthorityStore>(AUTHORITY_KEY, authorityStoreOf);
export const useAuthority = () => useRecord(AUTHORITY);
