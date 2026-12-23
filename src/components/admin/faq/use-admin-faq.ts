"use client";

// Super Admin › FAQ's record in this browser (ideeza:admin:faq, Prototype only): the IDEEZA team's
// changes over Help's questions (lib/support/faq.ts). The same record is what Help (/m/help) reads,
// so a change here is what creators read there.

import { slot, useRecord } from "../members/use-members";
import { FAQ_ADMIN_KEY, faqRecordOf, type FaqRecord } from "@/lib/admin/faq";

const FAQ = slot<FaqRecord>(FAQ_ADMIN_KEY, faqRecordOf);

export const useAdminFaq = () => useRecord(FAQ);
