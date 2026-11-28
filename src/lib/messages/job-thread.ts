// Freelance hiring's way into Messages: a note the creator writes on an order (the Revision's
// "What should change?", C12) also lands in the conversation with that freelancer about the job,
// starting it when there is none yet. The conversation is the same one the job's Message buttons
// open (`freelancerMessageHref`).

import { sendMessage, type ActionResult } from "./actions";
import { MAKER_NAME } from "./people";
import { ME } from "./types";
import { freelancerOf, freelancerPersonId } from "../freelance/people";
import { readFreelance } from "../freelance/store";

export function sendJobNote(freelancerId: string, jobId: string, text: string): Promise<ActionResult<{ conversationId: string }>> {
  const job = readFreelance(Date.now()).jobs.find((j) => j.id === jobId);
  const to = { id: freelancerPersonId(freelancerId), name: freelancerOf(freelancerId).name };
  return sendMessage({
    conversationId: null,
    create: { kind: "direct", subject: { kind: "job", jobId, title: job?.title.trim() || "Untitled job" }, to },
    from: { id: ME, name: MAKER_NAME },
    text,
    files: [],
    cards: [],
    context: { kind: "job" },
  });
}
