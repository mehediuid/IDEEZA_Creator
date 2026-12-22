import type { Metadata } from "next";
import { TutorialsPage } from "@/components/admin/tutorial/tutorials-page";

export const metadata: Metadata = { title: "Tutorial · IDEEZA Super Admin" };

/** Tutorial › Manage Tutorial (Figma Super Admin V2 › Tutorial). */
export default function AdminTutorial() {
  return <TutorialsPage />;
}
