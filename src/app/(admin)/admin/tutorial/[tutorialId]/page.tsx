import type { Metadata } from "next";
import { TutorialViewPage } from "@/components/admin/tutorial/tutorial-view";

export const metadata: Metadata = { title: "View Tutorial · IDEEZA Super Admin" };

/** Tutorial › View (Figma Super Admin V2 › Tutorial › View). */
export default async function AdminTutorialView({ params }: { params: Promise<{ tutorialId: string }> }) {
  const { tutorialId } = await params;
  return <TutorialViewPage tutorialId={decodeURIComponent(tutorialId)} />;
}
