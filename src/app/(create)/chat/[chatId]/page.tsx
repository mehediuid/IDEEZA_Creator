// /chat/[chatId] — Phase 1 surface. Thin route entry; the real work
// lives in the ConceptChat orchestrator (state, generation, confirm).

import * as React from "react";
import { ChatRoute } from "@/components/ai-workspace/chat-route";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Concept chat · IDEEZA" };

export default async function ChatPage({
  params,
}: {
  params: Promise<{ chatId: string }>;
}) {
  const { chatId } = await params;
  return <ChatRoute chatId={chatId} />;
}
