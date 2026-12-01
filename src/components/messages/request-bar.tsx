"use client";

// A conversation in my Requests (spec §5, §6): Accept moves it to the Inbox;
// Delete hides it from me (the sender isn't told), goes back to the list and
// says "Request deleted" with Undo, which brings it back. Block lives in the
// conversation's ⋯ (one control per thing, owner 2026-12-01). Only Accept accepts (settings spec §5.10): a reply
// stays in Requests and tells the sender nothing more than the reply itself.

import { useRouter } from "next/navigation";
import { Button } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { setMember, type ActionResult } from "@/lib/messages/actions";
import { MESSAGES_HREF, conversationHref } from "@/lib/messages/links";
import type { PersonId } from "@/lib/messages/types";

const TAP = "max-md:min-h-[var(--touch-min)]";

export function RequestBar({
  conversationId,
  me,
  other,
  subjectName,
  onResult,
}: {
  conversationId: string;
  me: PersonId;
  other: { id: PersonId; name: string };
  subjectName: string;
  onResult: (r: ActionResult) => void;
}) {
  const router = useRouter();
  const toast = usePostToast();
  return (
    <section
      aria-label="Message request"
      className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-3 border-b border-solid border-border-subtle bg-bg-subtle px-6 py-4 md:px-12"
    >
      <div className="flex min-w-[200px] flex-1 flex-col gap-1">
        <p className="text-md leading-md text-text-primary">
          {other.name} wants to message you about {subjectName}.
        </p>
        <p className="text-sm leading-sm text-text-secondary">Replying keeps it here. Accept moves it to your Inbox.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          hierarchy="primary"
          size="lg"
          className={TAP}
          onClick={() => onResult(setMember(conversationId, me, { folder: "inbox" }))}
        >
          Accept
        </Button>
        <Button
          type="button"
          hierarchy="secondary"
          size="lg"
          className={TAP}
          onClick={() => {
            const r = setMember(conversationId, me, { declined: true });
            onResult(r);
            if (!r.ok) return;
            router.push(MESSAGES_HREF);
            toast("Request deleted", () => {
              if (setMember(conversationId, me, { declined: false }).ok) router.push(conversationHref(conversationId));
            });
          }}
        >
          Delete
        </Button>
      </div>
    </section>
  );
}
