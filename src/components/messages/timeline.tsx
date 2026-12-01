"use client";

// The conversation's timeline (spec §6), its own scroll area: the safety note
// first (a quiet line: no box, owner 2026-12-01 "still congested"), a plain
// centred label per day,
// context entries as a centred line — but not the opening one when it is what
// the subject band above already says (`leadContext`), and messages in
// groups (one sender, minutes apart) with the sender's name above in a team
// conversation. Each bubble carries its own time inside it and, on yours,
// Sent ✓ · Seen ✓✓ (the phone's approved chat look, CL-070); the group's last
// bubble points at its sender. It opens at the newest entry and
// follows new ones while the reader is at the bottom (or wrote it). A manufacturer's conversation
// also shows its manufacturing cards (`cards`, drawn from the manufacturing record, never stored as
// messages), placed among the messages by their time.

import * as React from "react";
import { Shield01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar } from "@/components/ideeza";
import { contextSentenceOf, initialsOfName } from "@/lib/messages/people";
import { firstNameOf, seenByOf, seenWordsOf } from "@/lib/messages/phone";
import { dayLabelOf, sameContext } from "@/lib/messages/rules";
import type { ContextEntry, ContextRef, Entry, MessageEntry, Participant, Subject } from "@/lib/messages/types";
import { cn } from "@/lib/utils";
import { useContextInfo } from "./context-card";
import { MessageItem, type Stamp } from "./message-item";
import { useMessagesView } from "./messages-context";
import type { DateLocale } from "@/lib/settings/prefs";
import { useDates } from "@/lib/settings/use-dates";

const GROUP_MS = 5 * 60 * 1000;
const NO_CARDS: readonly TimelineCard[] = [];
const NEAR_BOTTOM_PX = 96;

/** A card that is not a message (a manufacturing card): its own node, on your side or theirs. */
export type TimelineCard = { key: string; at: number; mine: boolean; node: React.ReactNode };

type Row =
  | { kind: "day"; key: string; label: string }
  | { kind: "context"; entry: ContextEntry }
  | { kind: "card"; card: TimelineCard }
  | { kind: "group"; key: string; from: string; items: MessageEntry[] };

function rowsOf(entries: readonly Entry[], cards: readonly TimelineCard[], now: number, locale: DateLocale): Row[] {
  const rows: Row[] = [];
  let day = "";
  // Messages and cards by time; a card before a message sent the same millisecond.
  const all: ({ at: number; entry: Entry } | { at: number; card: TimelineCard })[] = [
    ...cards.map((card) => ({ at: card.at, card })),
    ...entries.map((entry) => ({ at: entry.at, entry })),
  ].sort((a, b) => a.at - b.at);
  for (const item of all) {
    const d = new Date(item.at).toDateString();
    if (d !== day) {
      day = d;
      rows.push({ kind: "day", key: `day-${"card" in item ? item.card.key : item.entry.id}`, label: dayLabelOf(item.at, now, locale) });
    }
    if ("card" in item) {
      rows.push({ kind: "card", card: item.card });
      continue;
    }
    const e = item.entry;
    if (e.kind === "context") {
      rows.push({ kind: "context", entry: e });
      continue;
    }
    const last = rows[rows.length - 1];
    if (last?.kind === "group" && last.from === e.from && e.at - last.items[last.items.length - 1].at <= GROUP_MS) {
      last.items.push(e);
    } else rows.push({ kind: "group", key: e.id, from: e.from, items: [e] });
  }
  return rows;
}

export function Timeline({
  conversationId,
  entries,
  team,
  subject,
  snapshots,
  teamMemberId,
  label,
  readOnly,
  onReport,
  cards = NO_CARDS,
  leadContext = null,
}: {
  conversationId: string | null;
  entries: readonly Entry[];
  team: boolean;
  subject: Subject;
  snapshots: readonly Participant[];
  teamMemberId: string | null;
  /** Names the log: "Conversation with Mira". */
  label: string;
  readOnly: boolean;
  onReport: (entryId: string) => void;
  cards?: readonly TimelineCard[];
  /** What the subject band above says this conversation is about. */
  leadContext?: ContextRef | null;
}) {
  const { me, now, people, data } = useMessagesView();
  const conversation = conversationId ? (data.conversations.find((c) => c.id === conversationId) ?? null) : null;
  const infoOf = useContextInfo(teamMemberId, subject);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const atBottom = React.useRef(true);
  // Settings › Language › Date & Time Formatting.
  const { locale } = useDates();
  const rows = React.useMemo(() => {
    const all = rowsOf(entries, cards, now, locale);
    // The opening context line repeats the band: leave it out (a later change of subject still shows).
    const first = all.findIndex((r) => r.kind !== "day");
    const opening = all[first];
    return opening?.kind === "context" && leadContext && sameContext(opening.entry.context, leadContext)
      ? all.filter((_, i) => i !== first)
      : all;
  }, [entries, cards, now, locale, leadContext]);
  const last = entries[entries.length - 1];
  const lastCard = cards[cards.length - 1];

  const toBottom = () => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  };

  React.useLayoutEffect(() => {
    atBottom.current = true;
    toBottom();
  }, [conversationId]);

  React.useLayoutEffect(() => {
    if (atBottom.current || last?.from === me) toBottom();
  }, [last?.id, last?.from, me]);

  // A new card follows the reader the same way a message from someone else does.
  React.useLayoutEffect(() => {
    if (atBottom.current) toBottom();
  }, [lastCard?.key]);

  // Photos load after the first paint and push the newest message down.
  React.useEffect(() => {
    const el = contentRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (atBottom.current) toBottom();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={scrollRef}
      role="log"
      aria-label={label}
      aria-live="off"
      tabIndex={-1}
      onScroll={(e) => {
        const el = e.currentTarget;
        atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
      }}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain outline-none"
    >
      <div ref={contentRef} className="mx-auto flex w-full max-w-[720px] flex-col gap-8 px-8 py-12 md:px-12">
        <p className="mx-auto max-w-[62ch] text-center text-sm leading-sm text-text-tertiary">
          <Icon icon={Shield01Icon} size={14} className="mr-2 inline-block align-[-2px]" />
          IDEEZA never asks you to pay or share your wallet phrase in Messages.
        </p>
        {rows.map((row) => {
          if (row.kind === "day") {
            return (
              <p key={row.key} className="text-center text-sm font-medium leading-sm text-text-tertiary">
                {row.label}
              </p>
            );
          }
          if (row.kind === "card") {
            return (
              <div key={row.card.key} className={cn("flex flex-col", row.card.mine ? "items-end" : "items-start")}>
                {row.card.node}
              </div>
            );
          }
          if (row.kind === "context") {
            return (
              <p key={row.entry.id} className="mx-auto max-w-[62ch] text-center text-sm leading-sm text-text-secondary">
                {contextSentenceOf(row.entry.context, infoOf(row.entry.context))}
              </p>
            );
          }
          const mine = row.from === me;
          const sender = people.personOf(row.from, snapshots);
          const name = mine ? "You" : sender.name;
          const last = row.items[row.items.length - 1];
          const bubbles = (
            <>
              {team && !mine ? (
                <p className="px-1 text-sm font-semibold leading-sm text-text-secondary">{name}</p>
              ) : (
                <span className="sr-only">{name}</span>
              )}
              {row.items.map((e) => {
                const seenBy = mine && conversation ? seenByOf(conversation, e.at, me) : null;
                const stamp: Stamp = {
                  at: e.at,
                  status: seenBy ? (seenBy.length ? "seen" : "sent") : null,
                  words: seenBy?.length
                    ? seenWordsOf(
                        seenBy.map((id) => firstNameOf(people.personOf(id, snapshots).name)),
                        team,
                      )
                    : "Sent",
                };
                return (
                  <MessageItem
                    key={e.id}
                    entry={e}
                    mine={mine}
                    tail={e === last}
                    stamp={stamp}
                    readOnly={readOnly}
                    onReport={onReport}
                  />
                );
              })}
            </>
          );
          // Theirs: their picture beside the run, at its last bubble, so whose message it is reads at a
          // glance (yours sit on the right with Sent / Seen). The same DS Avatar as the list and header.
          return mine ? (
            <div key={row.key} className="flex flex-col items-end gap-2">
              {bubbles}
            </div>
          ) : (
            <div key={row.key} className="flex items-end gap-4">
              <Avatar size="sm" initials={sender.initials || initialsOfName(sender.name)} className="mb-1" />
              <div className="flex min-w-0 flex-1 flex-col items-start gap-2">{bubbles}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
