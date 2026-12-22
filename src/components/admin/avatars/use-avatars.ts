"use client";

// Super Admin › Avatars' record in this browser (Prototype only): `ideeza:admin:avatars`, the avatars added
// here, Visibility switched and deletions (lib/admin/avatars.ts), read through the Members pages' slot +
// useRecord so the table, its dialogs and every open tab see the same thing.

import { slot, useRecord } from "@/components/admin/members/use-members";
import { AVATARS_KEY, avatarsStoreOf, type AvatarsStore } from "@/lib/admin/avatars";

const AVATARS = slot<AvatarsStore>(AVATARS_KEY, avatarsStoreOf);

export const useAvatarsStore = () => useRecord(AVATARS);
