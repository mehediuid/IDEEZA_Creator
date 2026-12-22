import type { Metadata } from "next";
import { FeedbackPage } from "@/components/admin/feedback/feedback-page";

export const metadata: Metadata = { title: "Feedback · IDEEZA Super Admin" };

/** Feedback (Figma Super Admin V2 › Feedback, 1819:13411): what people sent with Report a problem. */
export default function AdminFeedback() {
  return <FeedbackPage />;
}
