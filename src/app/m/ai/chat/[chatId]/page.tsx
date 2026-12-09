"use client";

import { use } from "react";
import { MAiChatRoute } from "@/components/mobile/ai/chat-route";

// IDEEZA AI on the phone: a run opens the run screen (asked, planned, Start, then it gets ready); an older chat keeps
// AI Product Generate (Figma "AI create · 2026 update" 10706:2, Full AI flow 05–18).
export default function Page({ params }: { params: Promise<{ chatId: string }> }) {
  const { chatId } = use(params);
  return <MAiChatRoute chatId={chatId} />;
}
