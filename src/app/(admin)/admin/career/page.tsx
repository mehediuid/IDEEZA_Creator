import type { Metadata } from "next";
import { CareerPage } from "@/components/admin/career/career-page";

export const metadata: Metadata = { title: "Career · IDEEZA Super Admin" };

/** Career (Figma Super Admin V2 › "Career", 2054:72355): IDEEZA's own job posts (the list 2054:72356, blank
 *  2054:75100), Add New Job (2054:75107 / 2054:75353), Edit (2054:74517), Job Details (2054:74721),
 *  Deactivate / Activate (2054:72701) and Delete (2054:74928). */
export default function AdminCareer() {
  return <CareerPage />;
}
