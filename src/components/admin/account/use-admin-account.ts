"use client";

// The Super Admin's own record in this browser (ideeza:admin:account), read by Profile, Settings and the
// sidebar's account menu.

import { ADMIN_ACCOUNT_KEY, adminAccountOf, type AdminAccount } from "@/lib/admin/admin-account";
import { slot, useRecord } from "../members/use-members";

const ACCOUNT = slot<AdminAccount>(ADMIN_ACCOUNT_KEY, adminAccountOf);

export const useAdminAccount = () => useRecord(ACCOUNT);
