"use client";

// The conversation's header (spec §6): a plain chevron Back while the list is not
// beside it (below a 768 px page container, messages-shell.tsx), the person
// (or "{Project} team" and how many people), the role tag, the conversation's
// own buttons (a manufacturer's View Quote, I01), and ⋯ with Mute · Archive ·
// Block (direct only) · Report…. The picture is the DS A16 Avatar, as on the
// list and the phone.

import type * as React from "react";
import Link from "next/link";
import { ArrowLeft01Icon, MoreHorizontalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { MESSAGES_HREF } from "@/lib/messages/links";
import { cn } from "@/lib/utils";
import { PersonName } from "@/components/profile/person-name";
import { Avatar, iconButtonVariants } from "@/components/ideeza";
import { MenuButton, type MenuItem } from "./menu";

export function ConversationHeader({
  title,
  sub,
  initials,
  items,
  personId,
  actions,
  subject,
}: {
  title: string;
  /** The role tag, or "3 people" for a team. */
  sub: string | null;
  /** The person's initials, or the project's for a team conversation. */
  initials: string;
  /** ⋯'s items; none (a draft) leaves ⋯ out. */
  items: MenuItem[];
  /** The other person of a direct conversation: their name opens their profile. */
  personId?: string | null;
  /** Buttons before ⋯ (View Quote in a manufacturer's conversation). */
  actions?: React.ReactNode;
  /** What it is about, at the header's end from a 1024 px page (SubjectChip). */
  subject?: React.ReactNode;
}) {
  return (
    <header className="flex min-h-[72px] shrink-0 items-center gap-6 border-b border-solid border-border bg-bg-page px-6 py-4 md:px-12">
      <h1 className="sr-only [@container(min-width:768px)]:hidden">Messages</h1>
      <Link
        href={MESSAGES_HREF}
        aria-label="Back to Messages"
        title="Back to Messages"
        className={cn(
          iconButtonVariants({ hierarchy: "ghost", size: "xl" }),
          "-ml-4 rounded-full [@container(min-width:768px)]:hidden",
        )}
      >
        <Icon icon={ArrowLeft01Icon} size={22} />
      </Link>
      <Avatar size="md" initials={initials} />
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-lg font-semibold leading-lg text-text-primary">
          {personId ? <PersonName id={personId}>{title}</PersonName> : title}
        </h2>
        {sub && <p className="truncate text-md leading-md text-text-secondary">{sub}</p>}
      </div>
      {subject}
      {actions}
      {items.length > 0 && (
        <MenuButton label="Conversation actions" items={items} trigger={<Icon icon={MoreHorizontalIcon} size={20} />} />
      )}
    </header>
  );
}
