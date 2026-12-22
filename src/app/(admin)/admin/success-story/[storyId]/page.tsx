import type { Metadata } from "next";
import { StoryViewPage } from "@/components/admin/stories/story-view";

export const metadata: Metadata = { title: "Story Details · IDEEZA Super Admin" };

/** Success Story › one story (Figma Super Admin V2 › Success Story › Story details and View). */
export default async function AdminSuccessStoryView({ params }: { params: Promise<{ storyId: string }> }) {
  const { storyId } = await params;
  return <StoryViewPage storyId={decodeURIComponent(storyId)} />;
}
