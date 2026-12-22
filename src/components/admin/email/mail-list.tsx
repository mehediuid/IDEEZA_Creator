"use client";

// A folder's list (Figma a01–a11 Inbox, b01–b04 Sent, a18–a21 Draft, a23–a26 Trash), in the panel's own
// card and rows:
// - Toolbar: "Search email" and the filter chip (All · Read · Unread · Has Attachments · By Date with its
//   calendar; Read and Unread greyed with why in Sent and Draft). The chip names what is on ("Unread",
//   "08-Dec-2026").
// - Inbox: the card's top row is the select box with its caret menu (All · Read · Unread, which tick those
//   rows of the page), the trash for what is ticked, and Refresh at the right ("Refresh").
//   Sent, Draft and Trash: the select box sits in the column heads, which turn into "n Selected · Delete"
//   ("Delete Permanently" in Trash) once something is ticked (the Figma's "16 Selected" says the real count).
// - Columns Name · Subject · Date. Name: in Inbox and Sent a person or group mark and the name, "Group" for
//   a group (Draft draws no mark, a18); in Trash the tag of the folder it came from (Inbox · Draft · Sent). Subject: one line, and "2 attachments" under
//   it when it has files. Unread mail is drawn in the brand ink.
// - A row's hover (or keyboard focus) puts its actions where the date was: Inbox delete + Mark as unread
//   (or Mark as read on unread mail); Sent delete; Draft Edit + delete; Trash Move to Inbox / Draft / Sent
//   + Delete Permanently. On a phone they are always shown. A row opens the mail (a draft opens in the
//   composer).
// - 15 a page (the Figma's), the panel's pager; a no-match line with Clear filters; an empty folder says so
//   in a DS StateCard with Compose.

import * as React from "react";
import Link from "next/link";
import {
  ArrowDown01Icon,
  Calendar03Icon,
  Delete02Icon,
  FolderExportIcon,
  InboxUnreadIcon,
  Mail01Icon,
  PencilEdit02Icon,
  Refresh01Icon,
  TickDouble02Icon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, IconButton, Menu, SearchInput, Skeleton, StateCard, type MenuItem } from "@/components/ideeza";
import { Pager } from "@/components/freelance/kit";
import {
  FOLDER_WORD,
  READ_FILTERS,
  READ_FILTER_WORD,
  attachmentsWords,
  dayWords,
  isMailFiltered,
  moveBackWords,
  nameOf,
  pickRows,
  readFilterHeldOf,
  subjectWords,
  type Box,
  type Mail,
  type MailFilters,
  type SelectPick,
} from "@/lib/admin/email";
import { dayKey, type DayKey } from "@/lib/blog/date-range";
import { dayWords as panelDayWords } from "@/lib/admin/payroll-actions";
import { cn } from "@/lib/utils";
import { BoxTag, DayPicker, GroupBadge, PartyMark, SelectBox, TAP, TAP_SQUARE, TipIcon } from "./email-parts";

export const PAGE_SIZE = 15;

export type ListActions = {
  open: (m: Mail) => void;
  hrefOf: (m: Mail) => string | null;
  trash: (ids: string[]) => void;
  setRead: (ids: string[], read: boolean) => void;
  restore: (ids: string[]) => void;
  forever: (ids: string[]) => void;
  edit: (m: Mail) => void;
  refresh: () => void;
  compose: () => void;
};

// ── Toolbar ──────────────────────────────────────────────────────────────────

export function MailToolbar({
  place,
  filters,
  onFilters,
  today,
  placeholder = "Search email",
}: {
  place: Box | "trash";
  filters: MailFilters;
  onFilters: (f: MailFilters) => void;
  today: DayKey;
  placeholder?: string;
}) {
  const anchorRef = React.useRef<HTMLSpanElement>(null);
  const [picking, setPicking] = React.useState(false);
  const on = filters.show !== "all" || !!filters.day;
  const chip = filters.day ? panelDayWords(filters.day) : READ_FILTER_WORD[filters.show];
  const items: MenuItem[] = [
    ...READ_FILTERS.map((f): MenuItem => {
      const held = readFilterHeldOf(place, f);
      return {
        id: f,
        label: READ_FILTER_WORD[f],
        selected: !filters.day && filters.show === f,
        disabled: !!held,
        hint: held ?? undefined,
        onSelect: () => onFilters({ ...filters, show: f, day: null }),
      };
    }),
    {
      id: "day",
      label: "By Date",
      icon: <Icon icon={Calendar03Icon} size={16} />,
      selected: !!filters.day,
      onSelect: () => setPicking(true),
    },
  ];
  return (
    <div className="flex items-center gap-6">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => onFilters({ ...filters, q })}
        onClear={() => onFilters({ ...filters, q: "" })}
        placeholder={placeholder}
        aria-label={`${placeholder}: names, addresses, subjects and words`}
        containerClassName="min-w-0 flex-1"
      />
      <span ref={anchorRef} className="inline-flex shrink-0">
        <Menu
          label="Show"
          align="end"
          items={items}
          trigger={(p) => (
            <Button
              {...p}
              type="button"
              hierarchy="secondary"
              size="lg"
              aria-label={`Show: ${chip}`}
              iconTrailing={<Icon icon={ArrowDown01Icon} size={16} />}
              className={cn("tabular-nums", on && "text-text-brand hover:text-text-brand", TAP)}
            >
              {chip}
            </Button>
          )}
        />
      </span>
      {picking && (
        <DayPicker
          anchorRef={anchorRef}
          value={filters.day ?? today}
          max={today}
          onPick={(d) => {
            setPicking(false);
            onFilters({ ...filters, day: d, show: "all" });
            anchorRef.current?.querySelector("button")?.focus({ preventScroll: true });
          }}
          onClose={(restore) => {
            setPicking(false);
            if (restore) anchorRef.current?.querySelector("button")?.focus({ preventScroll: true });
          }}
        />
      )}
    </div>
  );
}

// ── The list ─────────────────────────────────────────────────────────────────

const GRID =
  "[@container(min-width:720px)]:grid [@container(min-width:720px)]:grid-cols-[32px_minmax(0,224px)_minmax(0,1fr)_120px] [@container(min-width:720px)]:items-center [@container(min-width:720px)]:gap-x-8";

export function MailList({
  place,
  rows,
  filters,
  onClearFilters,
  actions,
  pageResetKey,
}: {
  place: Box | "trash";
  rows: readonly Mail[];
  filters: MailFilters;
  onClearFilters: () => void;
  actions: ListActions;
  pageResetKey: string;
}) {
  const [page, setPage] = React.useState(1);
  const [key, setKey] = React.useState(pageResetKey);
  const [picked, setPicked] = React.useState<string[]>([]);
  if (key !== pageResetKey) {
    setKey(pageResetKey);
    setPage(1);
    setPicked([]);
  }
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const p = Math.min(page, pageCount);
  const pageRows = rows.slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE);
  const pageIds = pageRows.map((m) => m.id);
  const ticked = picked.filter((id) => pageIds.includes(id));
  const all = ticked.length > 0 && ticked.length === pageIds.length;
  const some = ticked.length > 0 && !all;
  const toggle = (id: string) => setPicked((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const toggleAll = () => setPicked(all || some ? [] : pageIds);
  const pick = (k: SelectPick) => setPicked(pickRows(pageRows, k));
  const del = () => {
    if (!ticked.length) return;
    if (place === "trash") actions.forever(ticked);
    else actions.trash(ticked);
    setPicked([]);
  };

  if (!rows.length) {
    if (isMailFiltered(filters))
      return (
        <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
          <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(place, filters)}</p>
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClearFilters}>
            Clear filters
          </Button>
        </div>
      );
    return (
      <div className="flex justify-center py-32">
        <StateCard
          tone="empty"
          icon={<Icon icon={place === "trash" ? Delete02Icon : Mail01Icon} size={32} />}
          title={EMPTY_TITLE[place]}
          body={EMPTY_BODY[place]}
          action={
            place === "trash" ? undefined : (
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={actions.compose}>
                Compose
              </Button>
            )
          }
        />
      </div>
    );
  }

  const selectBox = (
    <SelectBox
      checked={all}
      indeterminate={some}
      onChange={toggleAll}
      label={all || some ? "Untick every mail on this page" : "Tick every mail on this page"}
    />
  );
  const bulkWord = place === "trash" ? "Delete Permanently" : "Delete";
  const bulk = (
    <span className="flex min-w-0 items-center gap-6">
      <span className="text-md font-medium leading-md text-text-primary">{ticked.length} Selected</span>
      <Button type="button" hierarchy="ghost" size="sm" iconLeading={<Icon icon={Delete02Icon} size={16} />} className={TAP} onClick={del}>
        {bulkWord}
      </Button>
    </span>
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="overflow-hidden rounded-xl border border-solid border-border [container-type:inline-size]">
        {place === "inbox" && (
          // The Figma's toolbar row (a01, a08–a11): the select box and its caret menu, the trash once something
          // is ticked, Refresh at the right.
          <div className="flex items-center gap-2 bg-bg-subtle px-8 py-4">
            {selectBox}
            <Menu
              label="Select"
              items={[
                { id: "all", label: "All", onSelect: () => pick("all") },
                { id: "read", label: "Read", onSelect: () => pick("read") },
                { id: "unread", label: "Unread", onSelect: () => pick("unread") },
              ]}
              trigger={(tp) => (
                <IconButton
                  {...tp}
                  type="button"
                  hierarchy="ghost"
                  size="sm"
                  aria-label="Select: all, read or unread"
                  icon={<Icon icon={ArrowDown01Icon} size={16} />}
                  className={TAP_SQUARE}
                />
              )}
            />
            {ticked.length > 0 && <TipIcon icon={Delete02Icon} label="Delete" onClick={del} side="bottom" />}
            <span className="ml-auto">
              <TipIcon icon={Refresh01Icon} label="Refresh" onClick={actions.refresh} side="bottom" />
            </span>
          </div>
        )}
        {/* The column heads; Sent, Draft and Trash carry the select box here, and its "n Selected" bar. */}
        <div
          className={cn(
            "hidden bg-bg-subtle px-8 py-6 text-sm font-semibold leading-sm text-text-secondary [@container(min-width:720px)]:grid",
            GRID,
            place === "inbox" && "border-0 border-t border-solid border-border-subtle",
          )}
        >
          {place === "inbox" ? <span aria-hidden /> : <span className="inline-flex h-[20px] items-center">{selectBox}</span>}
          {place !== "inbox" && ticked.length > 0 ? (
            <span className="col-span-3 flex h-[20px] items-center">{bulk}</span>
          ) : (
            <>
              <span>Name</span>
              <span>Subject</span>
              <span>Date</span>
            </>
          )}
        </div>
        {place !== "inbox" && (
          // Narrow: the select box and the bar above the stacked rows.
          <div className="flex items-center gap-4 bg-bg-subtle px-8 py-4 [@container(min-width:720px)]:hidden">
            {selectBox}
            {ticked.length > 0 ? bulk : <span className="text-sm font-semibold leading-sm text-text-secondary">Name</span>}
          </div>
        )}
        <ul className="m-0 list-none p-0" aria-label={`${FOLDER_WORD[place]}, page ${p} of ${pageCount}`}>
          {pageRows.map((m) => (
            <Row key={m.id} m={m} place={place} picked={picked.includes(m.id)} onPick={() => toggle(m.id)} actions={actions} />
          ))}
        </ul>
      </div>
      <Pager page={p} pageCount={pageCount} onChange={setPage} />
    </div>
  );
}

const EMPTY_TITLE: Record<Box | "trash", string> = { inbox: "No mail yet", sent: "Nothing sent yet", draft: "No drafts", trash: "Trash is empty" };
const EMPTY_BODY: Record<Box | "trash", string> = {
  inbox: "Mail to support@ideeza.com shows here as it comes in.",
  sent: "What you send from Compose shows here.",
  draft: "A mail you close before sending is kept here.",
  trash: "Mail you delete waits here until you delete it permanently.",
};

function noMatchWords(place: Box | "trash", f: MailFilters): string {
  const q = f.q.trim();
  const show = f.show !== "all" ? ` ${READ_FILTER_WORD[f.show].toLowerCase()}` : "";
  const day = f.day ? ` on ${panelDayWords(f.day)}` : "";
  return q ? `No${show} mail in ${FOLDER_WORD[place]} matches “${q}”${day}.` : `No${show} mail in ${FOLDER_WORD[place]}${day}.`;
}

function Row({ m, place, picked, onPick, actions }: { m: Mail; place: Box | "trash"; picked: boolean; onPick: () => void; actions: ListActions }) {
  const unread = m.box === "inbox" && !m.read;
  const name = nameOf(m);
  const href = actions.hrefOf(m);
  const label = `${unread ? "Unread, " : ""}${name}, ${subjectWords(m.subject)}${m.files.length ? `, ${attachmentsWords(m.files.length)}` : ""}, ${dayWords(m.at)}`;
  const ink = unread ? "text-text-brand" : "text-text-primary";
  const tools = <RowTools m={m} place={place} actions={actions} />;
  // The row opens the mail (a link over the whole row); a draft opens in the composer from its Edit (a19).
  const opener = href ? (
    <Link
      href={href}
      scroll={false}
      aria-label={label}
      className={cn(
        "truncate rounded-sm outline-none after:absolute after:inset-0 after:content-[''] focus-visible:ring-2 focus-visible:ring-border-focus",
        unread ? "hover:text-text-brand" : "hover:text-text-primary",
      )}
    >
      {name}
    </Link>
  ) : (
    <span className="truncate">{name}</span>
  );
  return (
    <li
      className={cn(
        "group/row relative border-0 border-t border-solid border-border-subtle px-8 py-6 transition-colors duration-fast motion-reduce:transition-none first:border-t-0 hover:bg-bg-subtle focus-within:bg-bg-subtle",
        picked && "bg-bg-brand-subtle hover:bg-bg-brand-subtle",
        GRID,
        "flex flex-wrap items-start gap-x-4 gap-y-1",
      )}
    >
      <span className="inline-flex h-[20px] items-center">
        <SelectBox checked={picked} onChange={onPick} label={`Select: ${name}, ${subjectWords(m.subject)}`} />
      </span>
      <span className={cn("flex min-w-0 flex-1 items-center gap-2 text-md leading-md [@container(min-width:720px)]:flex-none", ink, unread ? "font-medium" : "font-regular")}>
        {(place === "inbox" || place === "sent") && <PartyMark group={!!m.group} />}
        {opener}
        {m.group && place !== "trash" && place !== "draft" && <GroupBadge />}
        {place === "trash" && <BoxTag box={m.box} />}
      </span>
      {/* Narrow: the day beside the name. */}
      <span className={cn("shrink-0 text-sm leading-sm tabular-nums [@container(min-width:720px)]:hidden", unread ? "text-text-brand" : "text-text-secondary")}>
        {dayWords(m.at)}
      </span>
      <span aria-hidden className="h-0 basis-full [@container(min-width:720px)]:hidden" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn("line-clamp-2 break-words text-md leading-md [@container(min-width:720px)]:line-clamp-1", ink, unread && "font-medium")}>
          {subjectWords(m.subject)}
        </span>
        {m.files.length > 0 && <span className="text-sm leading-sm text-text-brand">{attachmentsWords(m.files.length)}</span>}
      </span>
      <span className="relative hidden h-[20px] items-center [@container(min-width:720px)]:flex">
        <span className={cn("text-md leading-md tabular-nums group-hover/row:invisible group-focus-within/row:invisible", unread ? "font-medium text-text-brand" : "text-text-primary")}>
          {dayWords(m.at)}
        </span>
        <span className="absolute left-0 top-1/2 z-sticky hidden -translate-y-1/2 items-center gap-1 group-hover/row:flex group-focus-within/row:flex">{tools}</span>
      </span>
      {/* Narrow and touch: the actions always there. */}
      <span className="relative z-sticky flex shrink-0 items-center gap-1 [@container(min-width:720px)]:hidden">{tools}</span>
    </li>
  );
}

function RowTools({ m, place, actions }: { m: Mail; place: Box | "trash"; actions: ListActions }) {
  if (place === "trash")
    return (
      <>
        <TipIcon icon={FolderExportIcon} label={moveBackWords(m)} onClick={() => actions.restore([m.id])} />
        <TipIcon icon={Delete02Icon} label="Delete Permanently" onClick={() => actions.forever([m.id])} />
      </>
    );
  if (place === "draft")
    return (
      <>
        <TipIcon icon={PencilEdit02Icon} label="Edit" onClick={() => actions.edit(m)} />
        <TipIcon icon={Delete02Icon} label="Delete" onClick={() => actions.trash([m.id])} />
      </>
    );
  return (
    <>
      <TipIcon icon={Delete02Icon} label="Delete" onClick={() => actions.trash([m.id])} />
      {m.box === "inbox" &&
        (m.read ? (
          <TipIcon icon={InboxUnreadIcon} label="Mark as unread" onClick={() => actions.setRead([m.id], false)} />
        ) : (
          <TipIcon icon={TickDouble02Icon} label="Mark as read" onClick={() => actions.setRead([m.id], true)} />
        ))}
    </>
  );
}

export function ListSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading mail" className="flex flex-col gap-6 rounded-xl border border-solid border-border p-8">
      {Array.from({ length: 10 }, (_, i) => (
        <Skeleton key={i} className="h-[20px] w-full rounded-md" />
      ))}
    </div>
  );
}

export const dayOf = (m: Mail): DayKey => dayKey(m.at);
