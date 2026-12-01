// What the conversation pane says when there is no conversation to show:
// "Choose a conversation" beside the list, a conversation this person can't
// see, an entry point that can't start one, and the moment before the stores
// are read. Drawn as the DS M48 Empty State, as the panel's other empty tabs.

import Link from "next/link";
import { BubbleChatIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { StateCard, buttonVariants } from "@/components/ideeza";
import { MESSAGES_HREF } from "@/lib/messages/links";

export function PaneState({ title, body, back = false }: { title: string; body?: string; back?: boolean }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-8 py-12">
      <h1 className="sr-only [@container(min-width:768px)]:hidden">Messages</h1>
      <StateCard
        tone="empty"
        icon={<Icon icon={BubbleChatIcon} size={32} />}
        title={title}
        body={body}
        // Open on the page, as the rest of the conversation column: no card around it.
        className="border-transparent bg-transparent"
        action={
          back ? (
            <Link href={MESSAGES_HREF} className={buttonVariants({ hierarchy: "secondary", size: "lg" })}>
              Back to Messages
            </Link>
          ) : undefined
        }
      />
    </div>
  );
}

/** Before the messages, people and projects are read: the pane's shape, nothing to misread. */
export function PaneLoading() {
  return <div aria-busy="true" aria-label="Loading" className="min-h-0 flex-1" />;
}
