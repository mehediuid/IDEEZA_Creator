"use client";

// /m/ai/chat/<id> chooses its screen by the record (phone AI flow, phase 0): an IDEEZA AI run (made on the phone or
// on the web) opens the run screen, every older chat keeps the CL-008 chat it was made in. The old chat must never
// mount on a run, not for one render: it would offer to build again and charge again.

import * as React from "react";
import { useAiRun } from "@/lib/ai-run/store";
import { AiChat } from "./chat";
import { RunScreen, RunSkeleton } from "./run/run-screen";

export function MAiChatRoute({ chatId }: { chatId: string }) {
  const { hydrated, run } = useAiRun(chatId);
  if (!hydrated) return <RunSkeleton />;
  return run ? <RunScreen chatId={chatId} /> : <AiChat chatId={chatId} />;
}
