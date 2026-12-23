import type { Metadata } from "next";
import { UtilityPage } from "@/components/admin/presell/utility-page";

export const metadata: Metadata = { title: "Utility Project · IDEEZA Super Admin" };

/** Products › Utility Project (Figma Super Admin V2 › "Utility project", 13402:114495): the card grid
 *  2390:83387, a card's ⋮ menu 13402:113722 and the picture viewer 2390:86794. */
export default function AdminProductsUtilityProject() {
  return <UtilityPage />;
}
