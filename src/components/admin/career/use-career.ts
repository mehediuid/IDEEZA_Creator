"use client";

// Super Admin › Career's record in this browser (Prototype only): `ideeza:admin:career`, the job posts added,
// edited, deactivated and deleted here (lib/admin/career.ts), read through the Members pages' slot +
// useRecord so the list, its drawer and dialogs and every open tab see the same thing.

import { slot, useRecord } from "@/components/admin/members/use-members";
import { CAREER_KEY, careerStoreOf, type CareerStore } from "@/lib/admin/career";

const CAREER = slot<CareerStore>(CAREER_KEY, careerStoreOf);

export const useCareerStore = () => useRecord(CAREER);
