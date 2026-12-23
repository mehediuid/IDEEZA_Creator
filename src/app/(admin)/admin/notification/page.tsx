import type { Metadata } from "next";
import { NotificationPage } from "@/components/admin/notification/notification-page";

export const metadata: Metadata = { title: "Notification · IDEEZA Super Admin" };

/** Notification (Figma Super Admin V2 › "Notification", 565:74166): the notices IDEEZA sends (the list
 *  560:16840, empty 1457:261864, loading 565:39641) and Send New Notification (560:60081 … 638:10285). */
export default function AdminNotification() {
  return <NotificationPage />;
}
