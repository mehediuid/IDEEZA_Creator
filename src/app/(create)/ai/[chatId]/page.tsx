// /ai/[chatId] — the AI workspace (owner 2026-12-03): every new idea is drawn,
// built and changed here. Old ideas keep /chat/<id>.

import * as React from "react";
import type { Metadata } from "next";
import { AiWorkspace } from "@/components/ai-workspace/workspace";

export const metadata: Metadata = { title: "IDEEZA AI · IDEEZA" };

export default async function AiPage({ params }: { params: Promise<{ chatId: string }> }) {
  const { chatId } = await params;
  return <AiWorkspace chatId={chatId} />;
}
