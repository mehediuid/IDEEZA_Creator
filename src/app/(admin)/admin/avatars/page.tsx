import type { Metadata } from "next";
import { AvatarsPage } from "@/components/admin/avatars/avatars-page";

export const metadata: Metadata = { title: "Avatars · IDEEZA Super Admin" };

/** Avatars (Figma Super Admin V2 › "Avatars", 601:191644): IDEEZA's ready-made profile pictures (the table
 *  601:10449, blank 1453:86019, loading 599:96215), Add New Avatar (601:14762 … 601:187035), View
 *  (601:189351) and Delete (601:190492). */
export default function AdminAvatars() {
  return <AvatarsPage />;
}
