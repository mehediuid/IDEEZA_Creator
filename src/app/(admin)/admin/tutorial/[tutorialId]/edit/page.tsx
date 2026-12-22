import type { Metadata } from "next";
import { TutorialEditorPage } from "@/components/admin/tutorial/tutorial-editor";

export const metadata: Metadata = { title: "Edit Tutorial · IDEEZA Super Admin" };

/** Tutorial › Edit tutorial (Figma Super Admin V2 › Tutorial › Edit tutorial). */
export default async function AdminTutorialEdit({ params }: { params: Promise<{ tutorialId: string }> }) {
  const { tutorialId } = await params;
  return <TutorialEditorPage tutorialId={decodeURIComponent(tutorialId)} />;
}
