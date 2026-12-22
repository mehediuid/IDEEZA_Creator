// The tutorials creators read in this browser: the content, with what the IDEEZA team changed in
// Super Admin › Tutorial (lib/admin/tutorials.ts `tutorialsWith` over `ideeza:admin:tutorials`).
// Every creator screen that lists or opens tutorials reads them here, never the content alone.

import * as React from "react";
import { parseStored, useStoredKey } from "../key-store";
import { TUTORIALS_ADMIN_KEY, tutorialsRecordOf, tutorialsWith } from "../admin/tutorials";
import type { TutorialCategory } from "./types";

/** The categories as creators see them; `hydrated` is false until this browser's copy was read. */
export function useTutorialCategories(): { categories: readonly TutorialCategory[]; hydrated: boolean } {
  const { raw, hydrated } = useStoredKey(TUTORIALS_ADMIN_KEY);
  const categories = React.useMemo(() => tutorialsWith(tutorialsRecordOf(parseStored(raw).value)), [raw]);
  return { categories, hydrated };
}
