"use client";

// Super Admin › Feedback's data in this browser: the statuses the team set (ideeza:admin:feedback,
// Prototype only) and the reports this browser sent with Report a problem (ideeza:support:sent, kept by
// the web dialog and the phone screen), read live so a report sent in another tab shows at once.

import * as React from "react";
import { slot, useRecord } from "../members/use-members";
import { parseStored, useStoredKey } from "@/lib/key-store";
import { SENT_REPORTS_KEY } from "@/lib/data/reports";
import { FEEDBACK_KEY, feedbackOf, feedbackStoreOf, type Feedback, type FeedbackStore } from "@/lib/admin/feedback";

const FEEDBACK = slot<FeedbackStore>(FEEDBACK_KEY, feedbackStoreOf);

export function useAdminFeedback() {
  const record = useRecord(FEEDBACK);
  const sent = useStoredKey(SENT_REPORTS_KEY);
  const rows: Feedback[] | null = React.useMemo(
    () => (record.store && sent.hydrated ? feedbackOf(record.store, parseStored(sent.raw).value) : null),
    [record.store, sent.hydrated, sent.raw],
  );
  return { ...record, rows };
}
