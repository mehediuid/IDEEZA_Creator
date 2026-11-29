"use client";

// Keeps Messages' conversations with manufacturers in step with the manufacturing record (plan
// I01, D20): one per manufacturer a request went to, its title on the newest request, its time and
// unread mark moved on by each quote (lib/manufacturing/chat.ts syncRfqThreads). Mounted by the
// Messages layout and the Quotes page. It never plants the manufacturing sample work itself: with
// no record yet in this browser it does nothing.

import * as React from "react";
import { useStoredKey } from "@/lib/key-store";
import { syncRfqThreads } from "@/lib/manufacturing/chat";
import { MANUFACTURING_KEY, useManufacturing } from "@/lib/manufacturing/store";
import { newMessagesId, updateMessages } from "@/lib/messages/store";

function useSync(): void {
  const { hydrated, data, now } = useManufacturing();
  React.useEffect(() => {
    if (!hydrated) return;
    updateMessages((m) => syncRfqThreads(m, data, now, () => newMessagesId("cnv_")));
  }, [hydrated, data, now]);
}

/** The sync, only once this browser has a manufacturing record. */
export function RfqThreadSync() {
  const { hydrated, raw } = useStoredKey(MANUFACTURING_KEY);
  return hydrated && raw !== null ? <Inner /> : null;
}

function Inner() {
  useSync();
  return null;
}

/** For a page that already reads the record (the Quotes page). */
export const useRfqThreadSync = useSync;
