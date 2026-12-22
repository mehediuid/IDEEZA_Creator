"use client";

// Super Admin › Notification's record in this browser (Prototype only): `ideeza:admin:notification`, the
// admin's sends, edits, deletions and added types (lib/admin/notification.ts), read through the Members
// pages' slot + useRecord, so the page, its dialog and every open tab see the same thing. The creator's
// bell reads the same key (components/notifications/use-notices.ts).

import { slot, useRecord } from "@/components/admin/members/use-members";
import { NOTIFICATION_KEY, notificationStoreOf, type NotificationStore } from "@/lib/admin/notification";

const NOTIFICATION = slot<NotificationStore>(NOTIFICATION_KEY, notificationStoreOf);

export const useNotificationStore = () => useRecord(NOTIFICATION);
