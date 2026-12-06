// What the AI workspace's parts share. The workspace (workspace.tsx) works
// these out once from the chat, the build and the run record, and hands them
// down, so the header, the conversation, the product view and the rail all
// say the same thing.

import type { BuildProduct } from "@/lib/create/history";
import type { ProductLine } from "@/lib/ai-run/status";

/** Where "Needs review" was pressed: brings that issue's card above the composer. */
export type ReviewAt = { key?: string; productId?: string; piece?: "pcb" | "assembly" };

export type WorkspaceProduct = {
  /** "primary" or a companion id — the same ids the build uses. */
  id: string;
  name: string;
  /** What it is, in one sentence (the build's description, else why it was offered). */
  description?: string;
  /** The concept picture, once drawn. */
  imageUrl?: string;
  conceptStatus: "pending" | "ready" | "failed" | "none";
  /** Its own line: "Building the Board · 2 of 6 ready", "Ready", … */
  line: ProductLine;
  /** Open questions about this product. */
  openQuestions: number;
  /** Issues its checks found that still wait for the maker (Needs review). */
  issues: number;
  /** The booked product, once the build started. */
  booked?: BuildProduct;
};
