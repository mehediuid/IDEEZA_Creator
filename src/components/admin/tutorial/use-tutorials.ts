"use client";

// Tutorial's record (ideeza:admin:tutorials): tutorials written, edited, deleted and the featured one, over
// the creators' content (lib/admin/tutorials.ts). Read with the panel's one record hook (members/use-members.ts),
// so every part of the page and every open tab see the same thing, and Undo puts the record back as it was.

import * as React from "react";
import { TUTORIALS_ADMIN_KEY, tutorialRowsOf, tutorialsRecordOf, tutorialsWith, type TutorialsRecord } from "@/lib/admin/tutorials";
import { slot, useRecord } from "../members/use-members";

const TUTORIALS = slot<TutorialsRecord>(TUTORIALS_ADMIN_KEY, tutorialsRecordOf);
export const useTutorialsRecord = () => useRecord(TUTORIALS);

/** The record with what follows from it: the categories creators read and the list's rows. */
export function useTutorials() {
  const api = useTutorialsRecord();
  const { store } = api;
  const derived = React.useMemo(() => (store ? { categories: tutorialsWith(store), rows: tutorialRowsOf(store) } : null), [store]);
  return { ...api, categories: derived?.categories ?? null, rows: derived?.rows ?? null };
}
