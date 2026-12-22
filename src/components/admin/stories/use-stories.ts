"use client";

// Success Story's record (ideeza:admin:stories, Prototype only): stories written or edited here, status
// changes, the featured story and deletions, over the samples in lib/admin/success-stories.ts. Read with
// the panel's one record hook (members/use-members.ts), so every part of the page and every open tab see
// the same thing, and Undo puts the record back as it was.

import { STORIES_KEY, storiesStoreOf, type StoriesStore } from "@/lib/admin/success-stories";
import { slot, useRecord } from "../members/use-members";

const STORIES = slot<StoriesStore>(STORIES_KEY, storiesStoreOf);
export const useStories = () => useRecord(STORIES);
