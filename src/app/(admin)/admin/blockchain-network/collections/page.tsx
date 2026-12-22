import type { Metadata } from "next";
import { CollectionsPage } from "@/components/admin/chain/collections-page";

export const metadata: Metadata = { title: "Collections · IDEEZA Super Admin" };

/** Blockchain Network › Collections (Figma Super Admin V2 › "Collection", 2362:11528): the list (2347:40561,
 *  row menu 2341:165958), Add New / Edit Collection (2344:8961 … 13394:42958), the delete confirm
 *  (13394:44150) and Collections Details (2351:15638). */
export default function AdminCollections() {
  return <CollectionsPage />;
}
