"use client";

// /chat/<id> for an idea made in the AI workspace sends it to /ai/<id>, so an
// old link, a bookmark or a notice still lands on the workspace. Every other
// chat keeps the concept chat it was made in.

import * as React from "react";
import { useRouter } from "next/navigation";
import { ConceptChat } from "@/components/create/concept-chat";
import { isWorkspaceChat } from "@/lib/ai-run/store";

export function ChatRoute({ chatId }: { chatId: string }) {
  const router = useRouter();
  const [kind, setKind] = React.useState<"unknown" | "chat" | "workspace">("unknown");
  React.useEffect(() => {
    const workspace = isWorkspaceChat(chatId);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- which page a chat belongs to lives in the browser's storage
    setKind(workspace ? "workspace" : "chat");
    if (workspace) router.replace(`/ai/${chatId}`);
  }, [chatId, router]);
  return kind === "chat" ? <ConceptChat chatId={chatId} /> : null;
}
