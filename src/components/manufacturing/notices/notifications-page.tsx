"use client";

// The Notifications page (plan I07, V3D13), opened from the bell panel's "See all": every notice
// the bell holds — the manufacturing ones (I06) among them — newest first, under the tabs All,
// Unread and Manufacturing (quotes and orders only, UX study U27), with ⋮ Mark all as read. Unread holds what the bell counts (its count is its rows, F40,
// and the same number as the bell's badge: messages keep their own count on Messages, so an unread
// message shows its dot under All only). Each notice opens its place and is then read; an unread
// one is darker with a dot. Hidden words are masked as in the bell.

import * as React from "react";
import Link from "next/link";
import { MoreVerticalIcon, Notification03Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { IdeezaLogo } from "@/components/brand/ideeza-logo";
import { markRead, useNotices } from "@/components/notifications/use-notices";
import { IconButton, Menu, NARROW_COLUMN, Page, PageHeader, Skeleton, StateCard } from "@/components/ideeza";
import { TabStrip } from "@/components/projects/details/tab-strip";
import { countText } from "@/lib/manufacturing/rules";
import { dateTimeText } from "@/lib/manufacturing/money";
import { countsOnBell, maskNotice } from "@/lib/notifications/filter";
import type { Notice } from "@/lib/notifications/types";
import { cn } from "@/lib/utils";

type Tab = "all" | "unread" | "manufacturing";

/** Send to Manufacture's notices (lib/notifications/sources.ts manufacturingNotices). */
const isManufacturing = (n: Notice): boolean => n.id.startsWith("mfg:");

export function NotificationsPage() {
  return (
    <Page>
      <div className={cn(NARROW_COLUMN, "mx-auto")}>
        <NotificationsBody />
      </div>
    </Page>
  );
}

function NotificationsBody() {
  const feed = useNotices();
  const [tab, setTab] = React.useState<Tab>("all");
  const [failed, setFailed] = React.useState(false);
  const words = feed.settings.blocking.hiddenWords;
  const all = React.useMemo(() => [...feed.all].sort((a, b) => b.at - a.at || a.id.localeCompare(b.id)).map((n) => maskNotice(n, words)), [feed.all, words]);
  const unread = all.filter((n) => !feed.isRead(n) && countsOnBell(n, feed.settings));
  const shown = tab === "all" ? all : tab === "unread" ? unread : all.filter(isManufacturing);

  const menu = (
    <Menu
      label="Notification actions"
      align="end"
      items={[
        {
          id: "read",
          label: "Mark all as read",
          disabled: feed.unreadList.length === 0,
          hint: feed.unreadList.length === 0 ? "Nothing unread" : undefined,
          onSelect: () => setFailed(!markRead(feed.unreadList)),
        },
      ]}
      trigger={(props) => (
        <IconButton
          {...props}
          type="button"
          hierarchy="ghost"
          size="md"
          aria-label="Notification actions"
          icon={<Icon icon={MoreVerticalIcon} size={20} />}
          className="[@media(pointer:coarse)]:size-[var(--touch-min)]"
        />
      )}
    />
  );

  return (
    <>
      <PageHeader title="Notifications" actions={menu} />
      {!feed.hydrated ? (
        <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-6">
          <Skeleton className="h-[36px] w-[200px]" />
          <Skeleton className="h-[72px] w-full" />
          <Skeleton className="h-[72px] w-full" />
          <Skeleton className="h-[72px] w-full" />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <TabStrip
            label="Notifications"
            groups={[
              [
                { id: "all" as const, label: "All" },
                { id: "unread" as const, label: `Unread ${countText(unread.length)}` },
                { id: "manufacturing" as const, label: "Manufacturing" },
              ],
            ]}
            active={tab}
            onSelect={setTab}
          />
          {failed && (
            <p role="alert" className="m-0 text-md leading-md text-text-error">
              This browser couldn&apos;t save it (storage is full or blocked). Nothing changed.
            </p>
          )}
          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
            {shown.length === 0 ? (
              <StateCard
                tone="empty"
                icon={<Icon icon={Notification03Icon} size={32} />}
                title={tab === "all" ? "No notifications yet" : tab === "unread" ? "Nothing unread" : "No manufacturing news yet"}
                body={
                  tab === "all"
                    ? "Builds that need you, sales, messages, quotes and orders show up here."
                    : tab === "unread"
                      ? "You've read every notification."
                      : "Quotes from manufacturers and your orders' steps show up here."
                }
              />
            ) : (
              <ul role="list" className="m-0 overflow-hidden rounded-xl border border-solid border-border bg-bg-surface p-0">
                {shown.map((n) => (
                  <NoticeRow key={n.id} notice={n} read={feed.isRead(n)} />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function NoticeRow({ notice: n, read }: { notice: Notice; read: boolean }) {
  return (
    <li className="border-b border-solid border-border last:border-b-0">
      <Link
        href={n.href}
        onClick={() => markRead([n])}
        className="flex items-start gap-6 px-8 py-6 outline-none transition-colors duration-fast hover:bg-bg-subtle focus-visible:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus"
      >
        <span aria-hidden className="inline-flex size-[40px] shrink-0 items-center justify-center rounded-full bg-bg-brand-subtle">
          <IdeezaLogo mark decorative height={20} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className={cn("text-md leading-md [overflow-wrap:anywhere]", read ? "font-medium text-text-secondary" : "font-semibold text-text-primary")}>
            {!read && <span className="sr-only">Unread: </span>}
            {n.title}
          </span>
          {n.body && <span className="text-md leading-md text-text-secondary [overflow-wrap:anywhere]">{n.body}</span>}
          <span className="text-sm leading-sm text-text-tertiary">
            {n.tag} · <time dateTime={new Date(n.at).toISOString()}>{dateTimeText(n.at)}</time>
          </span>
        </span>
        <span aria-hidden className={cn("mt-[8px] size-[8px] shrink-0 rounded-full", read ? "bg-transparent" : "bg-bg-brand")} />
      </Link>
    </li>
  );
}
