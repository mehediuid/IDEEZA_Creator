"use client";

// The list pane (spec §6): Inbox · Requests as the panel's tabs (DS A02, a
// count badge while there is something unread or waiting) with a plain
// Filters icon at their end that opens Show (All · Unread · Archived) and
// Project as the panel's selects (closed, its dot says a filter is on);
// search; then one row per conversation, laid out as the phone's (CL-069):
// name and time, what it's about in small type, the last message, the unread
// count — a link; the open one is marked in the brand tint
// with its picture filled, so it reads as the conversation beside it. The title, the demo line and Message
// settings are the page's header (messages-shell.tsx). It lives in the
// Messages layout, so its tab, search and filters hold while conversations
// open beside it.
//
// Your Settings reach in here (settings spec §5.10): a request that uses one
// of your hidden words leaves Requests and its count, with a line that can
// show it again, and while quiet mode is on Requests says new ones are paused.

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FilterHorizontalIcon, NotificationOff01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Badge, IconButton, PillTabs, SearchInput, SelectMenu, Skeleton } from "@/components/ideeza";
import { HIDDEN_WORDS_HREF, QUIET_MODE_HREF, conversationHref } from "@/lib/messages/links";
import {
  countsFor,
  hiddenRequestCount,
  listFor,
  shortTimeOf,
  subjectNameOf,
  subjectsFor,
  type ListFilter,
  type ListRow,
  type Side,
  type Tab,
} from "@/lib/messages/rules";
import { initialsOfName } from "@/lib/messages/people";
import { unreadCountOf } from "@/lib/messages/phone";
import { rfqCardLineOf, rfqCardsOf, rfqWaitsOnYou, type RfqCard } from "@/lib/manufacturing/chat";
import { useManufacturing } from "@/lib/manufacturing/store";
import { ME } from "@/lib/messages/types";
import { quietEndLabel } from "@/lib/settings/audience";
import { quietModeOn } from "@/lib/settings/prefs";
import { useSettings } from "@/lib/settings/use-settings";
import { cn } from "@/lib/utils";
import { useMessagesView } from "./messages-context";
import { useDates } from "@/lib/settings/use-dates";

const FILTERS: { value: ListFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "archived", label: "Archived" },
];

const ALL_PROJECTS = "all";
const NO_WORDS: readonly string[] = [];
const INLINE_LINK =
  "cursor-pointer whitespace-nowrap rounded-sm font-medium text-text-brand underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus max-md:inline-flex max-md:min-h-[var(--touch-min)] max-md:items-center";
const SIDE_MINE = "side:mine";
const LIST_ID = "messages-list";
const tabIdOf = (t: Tab) => `messages-tab-${t}`;
const SIDE_THEIRS = "side:theirs";

/** A manufacturer's subject reads project first: "RFQ-1041 · Gesture LED Lamp" → "Gesture LED Lamp · RFQ-1041". */
function listSubjectOf(subject: ListRow["conversation"]["subject"]): string {
  const name = subjectNameOf(subject);
  if (subject.kind !== "rfq") return name;
  const [rfq, ...rest] = name.split(" · ");
  return rest.length && /^RFQ-/.test(rfq) ? `${rest.join(" · ")} · ${rfq}` : name;
}

/** What a row knows besides the list rules: who wrote last, and a manufacturer's newest card. */
type RowExtra = { lastFrom: string | null; lastMessageAt: number; card: RfqCard | null };

function Row({ row, current, extra }: { row: ListRow; current: boolean; extra: RowExtra }) {
  const { now, me, people, data } = useMessagesView();
  const { locale } = useDates();
  const c = row.conversation;
  const count = row.unread ? Math.max(1, unreadCountOf(data, c, me)) : 0;
  const team = c.kind === "team";
  const subjectName = listSubjectOf(c.subject);
  const person = row.other ? people.personOf(row.other.id, c.participants) : null;
  const title = team ? `${subjectNameOf(c.subject)} team` : (person?.name ?? "Someone");
  const relation = !team && row.other ? people.relationOf(me, row.other.id, c.subject).short : null;
  const teamSize = team && c.subject.kind === "project" ? 1 + people.teamIdsOf(c.subject.projectId).length : 0;
  const about = team ? `Team · ${teamSize} ${teamSize === 1 ? "person" : "people"}` : relation ? `${subjectName} · ${relation}` : subjectName;
  // A manufacturer's newest card is the last line while it is newer than the last message.
  const cardFirst = !!extra.card && (!row.preview || extra.card.at >= extra.lastMessageAt);
  const lastLine = cardFirst && extra.card ? rfqCardLineOf(extra.card) : row.preview;
  // Read, and the last word is theirs (or a quote waits for your answer): it waits for you.
  const waiting =
    !row.unread &&
    !row.archived &&
    (cardFirst && extra.card ? rfqWaitsOnYou(extra.card) : !!extra.lastFrom && extra.lastFrom !== me);
  const href = conversationHref(c.id);
  return (
    <li>
      <Link
        href={href}
        aria-current={current ? "page" : undefined}
        className={cn(
          "flex items-center gap-6 rounded-lg px-6 py-7 outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus",
          // The open conversation is marked as the panel marks a chosen tab (brand tint) and its
          // picture fills in, so the row plainly belongs to the conversation beside it.
          current ? "bg-bg-brand-subtle" : "hover:bg-bg-subtle",
        )}
      >
        <Avatar
          size="sm"
          color={current ? "var(--color-bg-brand)" : undefined}
          initials={team ? initialsOfName(subjectNameOf(c.subject)) : (person?.initials ?? "?")}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          {/* Who, and what it is about in small type beside the name; the time at the end. */}
          <span className="flex min-w-0 items-baseline gap-2">
            <span
              className={cn(
                "max-w-[70%] shrink-0 truncate text-md leading-md text-text-primary",
                row.unread || current ? "font-semibold" : "font-medium",
              )}
            >
              {title}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm leading-sm text-text-tertiary">{about}</span>
            <span className="shrink-0 pl-2 text-sm leading-sm text-text-tertiary">
              <time dateTime={new Date(row.lastAt).toISOString()}>{shortTimeOf(row.lastAt, now, locale)}</time>
            </span>
          </span>
          <span className="flex min-w-0 items-center gap-4">
            <span
              className={cn(
                "min-w-0 flex-1 truncate text-md leading-md",
                row.unread || current ? "text-text-primary" : "text-text-tertiary",
              )}
            >
              {lastLine || about}
            </span>
            {row.muted && (
              <>
                <Icon icon={NotificationOff01Icon} size={16} className="shrink-0 text-[color:var(--color-icon-secondary)]" />
                <span className="sr-only">Muted</span>
              </>
            )}
            {row.unread ? (
              <Badge tone="brand-solid" className="min-w-[20px] shrink-0 justify-center">
                {count}
                <span className="sr-only"> unread</span>
              </Badge>
            ) : (
              waiting && <span className="shrink-0 text-sm font-medium leading-sm text-text-brand">Waiting for you</span>
            )}
          </span>
          {row.wordHidden && <span className="text-sm leading-sm text-text-tertiary">Uses a word you hide</span>}
        </span>
      </Link>
    </li>
  );
}

/** The prototype's note, at the foot of the list (as the phone's "Demo · messages stay on this phone."). */
function DemoNote() {
  return <p className="px-6 py-8 text-center text-sm leading-sm text-text-tertiary">Demo · messages stay in this browser.</p>;
}

/** Before the stores are read: the rows' shape (avatar, name, two lines), nothing to misread. */
function LoadingRows() {
  return (
    <div aria-busy="true" aria-label="Loading conversations" className="flex flex-col gap-1 px-3 pb-4">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="flex items-center gap-6 px-6 py-7">
          <Skeleton shape="circle" size="md" />
          <div className="flex min-w-0 flex-1 flex-col gap-3 pt-1">
            <Skeleton shape="text" size="md" className="w-[45%]" />
            <Skeleton shape="text" size="sm" className="w-[70%]" />
            <Skeleton shape="text" size="md" className="w-[85%]" />
          </div>
        </div>
      ))}
    </div>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-col gap-2 px-6 pt-10 text-center">
      <p className="text-md font-semibold leading-md text-text-primary">{title}</p>
      <p className="mx-auto max-w-[40ch] text-md leading-md text-text-secondary">{body}</p>
      <DemoNote />
    </div>
  );
}

export function ConversationList() {
  const { ready, data, me, people, now } = useMessagesView();
  const pathname = usePathname();
  const settings = useSettings();
  const [tab, setTab] = React.useState<Tab>("inbox");
  const [q, setQ] = React.useState("");
  const [filter, setFilter] = React.useState<ListFilter>("all");
  const [subjectPick, setSubjectPick] = React.useState(ALL_PROJECTS);
  const [showHidden, setShowHidden] = React.useState(false);
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const filtersId = React.useId();

  // Your settings are yours: a demo creator this tab acts as has none.
  const hiddenWords = me === ME ? settings.blocking.hiddenWords : NO_WORDS;
  const quietUntil = me === ME && quietModeOn(settings, now) ? settings.audience.quietUntil : null;
  const counts = React.useMemo(() => countsFor(data, me, people.teamIdsOf, hiddenWords), [data, me, people.teamIdsOf, hiddenWords]);
  const hiddenCount = React.useMemo(() => hiddenRequestCount(data, me, hiddenWords), [data, me, hiddenWords]);
  const subjects = React.useMemo(
    () => subjectsFor(data, me, people.teamIdsOf, people.ownerOf),
    [data, me, people.teamIdsOf, people.ownerOf],
  );
  const bothSides = subjects.some((s) => s.side === "mine") && subjects.some((s) => s.side === "theirs");
  const side: Side | null =
    bothSides && subjectPick === SIDE_MINE ? "mine" : bothSides && subjectPick === SIDE_THEIRS ? "theirs" : null;
  const subjectKey = subjects.some((s) => s.key === subjectPick) ? subjectPick : null;
  const projectOptions = React.useMemo(
    () => [
      { value: ALL_PROJECTS, label: "All projects" },
      ...(bothSides
        ? [
            { value: SIDE_MINE, label: "Your projects" },
            { value: SIDE_THEIRS, label: "Others' projects" },
          ]
        : []),
      ...subjects.map((s) => ({ value: s.key, label: s.name, section: s.side === "mine" ? "Your projects" : "Others' projects" })),
    ],
    [subjects, bothSides],
  );
  const rows = React.useMemo(
    () =>
      listFor(data, me, {
        tab,
        filter,
        subjectKey,
        side,
        ownerOf: people.ownerOf,
        q,
        teamIdsOf: people.teamIdsOf,
        nameOf: people.nameOf,
        hiddenWords,
        showHidden,
      }),
    [data, me, tab, filter, subjectKey, side, q, people.ownerOf, people.teamIdsOf, people.nameOf, hiddenWords, showHidden],
  );
  const narrowed = q.trim() !== "" || filter !== "all" || subjectKey !== null || side !== null;
  // Who wrote each conversation's last message, and when (for "Waiting for you").
  const lastMessages = React.useMemo(() => {
    const out = new Map<string, { from: string; at: number }>();
    for (const e of data.entries) {
      if (e.kind !== "message" || e.deletedAt !== undefined) continue;
      const seen = out.get(e.conversationId);
      if (!seen || e.at >= seen.at) out.set(e.conversationId, { from: e.from, at: e.at });
    }
    return out;
  }, [data.entries]);
  // A manufacturer's conversation: its newest card, drawn from the manufacturing record.
  const { data: mfg, now: mfgNow } = useManufacturing();
  const extraOf = (row: ListRow): RowExtra => {
    const last = lastMessages.get(row.conversation.id);
    const sub = row.conversation.subject;
    const cards = sub.kind === "rfq" ? rfqCardsOf(mfg, sub.draftId, sub.manufacturerId, mfgNow) : [];
    return { lastFrom: last?.from ?? null, lastMessageAt: last?.at ?? 0, card: cards[cards.length - 1] ?? null };
  };
  const filtering = filter !== "all" || subjectKey !== null || side !== null;
  // The button says which filters are on ("Filters: Unread, Gesture LED Lamp"), not only a dot.
  const filterWords = [
    filter !== "all" ? (FILTERS.find((f) => f.value === filter)?.label ?? null) : null,
    side === "mine" ? "Your projects" : side === "theirs" ? "Others' projects" : null,
    subjectKey ? (subjects.find((x) => x.key === subjectKey)?.name ?? null) : null,
  ].filter((w): w is string => !!w);
  const filtersShown = filtersOpen;

  return (
    <div className="flex min-h-0 flex-1 flex-col max-md:overflow-y-auto">
      <div className="flex shrink-0 flex-col gap-6 px-[var(--spacing-9)] pb-6 pt-7">
        <div className="flex items-center gap-4">
          <PillTabs
            label="Conversations"
            value={tab}
            onChange={setTab}
            panelId={LIST_ID}
            idOf={tabIdOf}
            className="min-w-0 flex-1"
            items={[
              { value: "inbox", label: "Inbox", count: counts.unread || null, countLabel: `${counts.unread} unread` },
              {
                value: "requests",
                label: "Requests",
                count: counts.requests || null,
                countLabel: `${counts.requests} ${counts.requests === 1 ? "request" : "requests"}`,
              },
            ]}
          />
          {/* Filters: a plain icon at the tabs' end (no second box beside the search); its dot says one is on. */}
          <span className="relative shrink-0">
            <IconButton
              type="button"
              hierarchy="ghost"
              size="lg"
              icon={<Icon icon={FilterHorizontalIcon} size={20} />}
              aria-label={filtering ? `Filters: ${filterWords.join(", ")}` : "Filters"}
              title="Filters"
              aria-expanded={filtersShown}
              aria-controls={filtersId}
              onClick={() => setFiltersOpen((v) => !v)}
              className={cn("max-md:size-[var(--touch-min)]", filtersShown && "bg-[var(--color-button-ghost-bg-hover)]")}
            />
            {filtering && <span aria-hidden className="absolute right-1 top-1 size-[8px] rounded-full bg-bg-brand" />}
          </span>
        </div>
        <SearchInput
          value={q}
          onValueChange={setQ}
          placeholder="Search messages"
          aria-label="Search messages"
          className="text-[length:var(--font-size-md)] leading-md"
          containerClassName="min-h-[40px] max-md:min-h-[var(--touch-min)]"
        />
        <div id={filtersId} className={cn("flex gap-4", !filtersShown && "hidden")}>
          <SelectMenu
            ariaLabel="Show"
            value={filter}
            placeholder="All"
            options={FILTERS}
            onChange={setFilter}
            className="min-w-0 flex-1"
          />
          {subjects.length > 1 && (
            <SelectMenu
              ariaLabel="Project"
              value={subjectKey ?? (side === "mine" ? SIDE_MINE : side === "theirs" ? SIDE_THEIRS : ALL_PROJECTS)}
              placeholder="All projects"
              options={projectOptions}
              onChange={setSubjectPick}
              className="min-w-0 flex-1"
            />
          )}
        </div>
        {tab === "requests" && quietUntil !== null && (
          <p className="text-md leading-md text-text-secondary">
            You&apos;re taking a break until {quietEndLabel(quietUntil)}. New requests are paused.{" "}
            <Link href={QUIET_MODE_HREF} className={INLINE_LINK}>
              Change
            </Link>
          </p>
        )}
        {tab === "requests" && hiddenCount > 0 && (
          <p className="text-md leading-md text-text-secondary">
            {hiddenCount === 1 ? "1 request uses" : `${hiddenCount} requests use`} a word you hide.{" "}
            <button type="button" aria-pressed={showHidden} onClick={() => setShowHidden((v) => !v)} className={INLINE_LINK}>
              {showHidden ? "Hide again" : "Show"}
            </button>
            {" · "}
            <Link href={HIDDEN_WORDS_HREF} className={INLINE_LINK}>
              Hidden words
            </Link>
          </p>
        )}
      </div>
      <div
        id={LIST_ID}
        role="tabpanel"
        aria-labelledby={tabIdOf(tab)}
        // `relative`: the rows' screen-reader words ("unread", "Muted") are absolute; without a
        // positioned box here they escaped the scroll box and made the whole page scroll.
        className="relative md:min-h-0 md:flex-1 md:overflow-y-auto"
      >
        {!ready ? (
          <LoadingRows />
        ) : rows.length > 0 ? (
          // The reset clears a role="list" ul's padding, so the inset sits on a wrapper.
          <div className="px-3 pb-4">
            <ul role="list" aria-label={tab === "inbox" ? "Inbox" : "Requests"} className="flex flex-col gap-2">
              {rows.map((row) => (
                <Row
                  key={row.conversation.id}
                  row={row}
                  extra={extraOf(row)}
                  current={pathname === conversationHref(row.conversation.id)}
                />
              ))}
            </ul>
            <DemoNote />
          </div>
        ) : narrowed ? (
          <Empty title="No conversations match" body="Try another search, or show All." />
        ) : tab === "inbox" ? (
          <Empty
            title="No messages yet"
            body="Conversations start from a project: people ask from your listing, and you can write to someone who bought from you (Earn › Money) or to a teammate (Team tab)."
          />
        ) : (
          <Empty title="No requests" body="Messages from people you haven't worked with land here first." />
        )}
      </div>
    </div>
  );
}
