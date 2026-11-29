// /notifications — the Notifications page, All / Unread (plan I07).

import type { Metadata } from "next";
import { NotificationsPage } from "@/components/manufacturing/notices/notifications-page";

export const metadata: Metadata = { title: "Notifications · IDEEZA" };

export default function Route() {
  return <NotificationsPage />;
}
