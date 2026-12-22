"use client";

// Legal's record (ideeza:admin:legal, Prototype only): agreements and versions added or edited here and
// their publish states, over the samples in lib/admin/legal.ts. Read with the panel's one record hook
// (members/use-members.ts); Undo puts the record back as it was.

import { LEGAL_KEY, legalStoreOf, type LegalStore } from "@/lib/admin/legal";
import { slot, useRecord } from "../members/use-members";

const LEGAL = slot<LegalStore>(LEGAL_KEY, legalStoreOf);
export const useLegal = () => useRecord(LEGAL);
