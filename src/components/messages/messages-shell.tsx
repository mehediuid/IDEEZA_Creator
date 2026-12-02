"use client";

// The Messages layout (spec §6), laid out as the AI chat page: the list is a
// column the full height of the page (the panel's rail width, 360 px, on the
// surface, a hairline at its edge) with its own head (Messages and the gear),
// and the open conversation fills the rest, open on the page — no frame, no
// page title above (owner 2026-12-01). Each scrolls on its own. They sit side
// by side from a 768 px page container; below it one shows at a time — the
// list on /messages, the conversation anywhere under it, with its Back. Under
// the list's head: the line that says this tab acts as someone else, and the
// one error a store that can't be read leaves. The gear opens
// Settings › Privacy & safety at "Who can message you", the rule's one home
// (settings spec D13); the blocked list lives in Settings › Blocking.
//
// The old support requests become conversations here, once the market and the
// projects have been read; the manufacturers you asked for quotes get theirs
// (rfq-sync.tsx).

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, PAGE_CONTAINER, iconButtonVariants } from "@/components/ideeza";
import { useManualProjects } from "@/lib/manual/projects";
import { useMarket } from "@/lib/market/market-store";
import { migrateSupportOnce } from "@/lib/messages/actions";
import { useActingAs } from "@/lib/messages/identity";
import { MESSAGE_SETTINGS_HREF, MESSAGES_HREF } from "@/lib/messages/links";
import { countsFor } from "@/lib/messages/rules";
import { cn } from "@/lib/utils";
import { ActingBanner } from "./acting-as";
import { ConversationList } from "./conversation-list";
import { MessagesViewProvider, useMessagesView } from "./messages-context";
import { RfqThreadSync } from "./rfq-sync";

/** A pane: the list and the conversation share one surface (the frame below), side by side. */
const PANE = "min-h-0 flex-col overflow-hidden";

function useSupportMigration() {
  const { ready, people } = useMessagesView();
  const { projects, hydrated: projectsRead } = useManualProjects();
  const { data: market, hydrated: marketRead } = useMarket();
  React.useEffect(() => {
    if (!ready || !projectsRead || !marketRead) return;
    migrateSupportOnce(market.support, {
      buyerName: people.nameOf,
      projectName: (id) => projects.find((p) => p.id === id)?.name.trim() || "Untitled project",
    });
  }, [ready, projectsRead, marketRead, market.support, people.nameOf, projects]);
}

/** "(2) Messages · IDEEZA" while conversations are unread. Set here, after the page it came
 *  from has put its own title back on the way out. */
function useMessagesTitle() {
  const { ready, data, me, people } = useMessagesView();
  const unread = ready ? countsFor(data, me, people.teamIdsOf).unread : 0;
  React.useEffect(() => {
    document.title = unread ? `(${unread}) Messages · IDEEZA` : "Messages · IDEEZA";
  }, [unread]);
}

function Panes({ children }: { children: React.ReactNode }) {
  const { unreadable } = useMessagesView();
  const pathname = usePathname();
  const open = pathname !== MESSAGES_HREF;
  useSupportMigration();
  useMessagesTitle();
  return (
    <div className={cn(PAGE_CONTAINER, "h-full")}>
      {/* Two columns the full height of the page, as the AI chat page (concept-chat.tsx): no frame
          and no page title above them (owner 2026-12-01: "why box style? the AI prompt page is all
          open"). */}
      <div className="flex h-full min-h-0">
        <section
          aria-label="Conversations"
          className={cn(
            PANE,
            "w-full bg-bg-surface [@container(min-width:768px)]:flex [@container(min-width:768px)]:w-[var(--layout-rail)] [@container(min-width:768px)]:shrink-0 [@container(min-width:768px)]:border-r [@container(min-width:768px)]:border-solid [@container(min-width:768px)]:border-border",
            open ? "hidden" : "flex",
          )}
        >
          {/* The column's head, as the AI chat rail's: the title and the gear on one line. */}
          {/* 64 tall, as the sidebar's logo row and the conversation's header, so the line under them runs as one across the page. */}
          <header className="flex h-[64px] shrink-0 items-center gap-4 border-b border-solid border-border px-[var(--spacing-9)]">
            <h1 className="min-w-0 flex-1 truncate text-lg font-semibold leading-lg text-text-primary">Messages</h1>
            <Link
              href={MESSAGE_SETTINGS_HREF}
              aria-label="Message settings"
              title="Message settings"
              className={cn(iconButtonVariants({ hierarchy: "ghost", size: "md" }), "max-md:size-[var(--touch-min)]")}
            >
              <Icon icon={Settings02Icon} size={20} />
            </Link>
          </header>
          <div className="flex shrink-0 flex-col gap-4 px-8 pt-6 empty:hidden">
            {unreadable && <Banner tone="error">This browser&apos;s messages couldn&apos;t be read, so new ones can&apos;t be saved.</Banner>}
            <ActingBanner />
          </div>
          <ConversationList />
        </section>
        <section aria-label="Conversation" className={cn(PANE, "min-w-0 flex-1 bg-bg-page [@container(min-width:768px)]:flex", open ? "flex" : "hidden")}>
          {children}
        </section>
      </div>
    </div>
  );
}

export function MessagesShell({ children }: { children: React.ReactNode }) {
  const acting = useActingAs();
  return (
    <MessagesViewProvider acting={acting}>
      <RfqThreadSync />
      <Panes>{children}</Panes>
    </MessagesViewProvider>
  );
}
