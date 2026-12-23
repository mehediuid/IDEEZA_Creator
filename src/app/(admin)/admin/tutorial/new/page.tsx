import type { Metadata } from "next";
import { TutorialEditorPage } from "@/components/admin/tutorial/tutorial-editor";

export const metadata: Metadata = { title: "Add New Tutorial · IDEEZA Super Admin" };

/** Tutorial › Add New Tutorial (Figma Super Admin V2 › Tutorial › Add new tutorial). */
export default function AdminTutorialNew() {
  return <TutorialEditorPage tutorialId={null} />;
}
