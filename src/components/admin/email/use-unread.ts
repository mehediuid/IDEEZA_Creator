"use client";

// The sidebar's Email count: the Inbox's unread mail, worked out from the mailbox's own record so the row and
// the Inbox never disagree (the Figma drew a sample "15").

import * as React from "react";
import { useMailbox } from "./use-email";
import { unreadOf } from "@/lib/admin/email";

/** Null while the browser is read. */
export function useInboxUnread(): number | null {
  const box = useMailbox();
  return React.useMemo(() => (box ? unreadOf(box.mails) : null), [box]);
}
