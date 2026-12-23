"use client";

// One dispute (Figma Super Admin V2 › Dispute | Dispute details, 1821:488689, and its Clients message
// frames), in the panel's own parts:
// - the breadcrumb "Dispute List › Dispute details", the case number as the title (the Figma repeated
//   "Dispute List"), the reason, the order or contract and the day under it, the status beside it and
//   Change status;
// - Dispute details (the Figma's left card): the claim — who opened it and when, the Dispute
//   description, the Attachment count with the pictures as thumbnails that open full size and the
//   other files by name — then the whole conversation, every message with its person, role and time;
//   then Message, the admin's box: what they write goes into the case for both sides (Send, the
//   page's one main action; the Figma drew the box with no button). A resolved case says where the
//   money went instead, and opens again from Change status;
// - Dispute information (the right card): who opened it, then Dispute ID, Contract ID (an order opens
//   on Users › Orders), Client name and Service provider (each opens where the admin keeps them),
//   Opened by, Reason, Reason type, Dispute amount, Date, Time, the round of a manufacturing case,
//   Case manager and Status. Under 1024 px it goes above the conversation.

import * as React from "react";
import type { DayKey } from "@/lib/blog/date-range";
import Link from "next/link";
import { JusticeScale01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Badge, Banner, Button, Page, PageHeader, Skeleton, StateCard, Textarea, buttonVariants, linkVariants } from "@/components/ideeza";
import { Facts, Panel } from "@/components/freelance/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import {
  DISPUTE_ROUNDS,
  MESSAGE_MAX,
  REASON_TYPE_WORD,
  SIDE_WORD,
  claimOf,
  disputeOf,
  disputesOf,
  hoursWords,
  messageProblem,
  outcomeWords,
  personOf,
  providerWords,
  statusNoteOf,
  type AdminDispute,
} from "@/lib/admin/disputes";
import { MEDIATOR } from "@/lib/manufacturing/dispute";
import { dateText, dateTimeText, usd } from "@/lib/manufacturing/money";
import { cn } from "@/lib/utils";
import { useToday } from "../dashboard/period";
import { adminHref } from "../nav";
import { CaseFiles, DISPUTES_HREF, Message, MessageWords, PersonLink, StatusBadge, fillOf, roleOf, useDisputeActions } from "./dispute-parts";
import { DISPUTE_LIST_TITLE } from "./disputes-page";
import { useAdminDisputes } from "./use-admin-disputes";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const CAPTION = "text-sm leading-sm text-text-secondary";
const TRAIL = <Breadcrumb trail={[{ label: DISPUTE_LIST_TITLE, href: DISPUTES_HREF }, { label: "Dispute details" }]} />;

export function AdminDisputePage({ caseId }: { caseId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <CaseView caseId={caseId} />
      </Page>
    </PostToastProvider>
  );
}

function CaseView({ caseId }: { caseId: string }) {
  const today = useToday();
  const api = useAdminDisputes();
  const { store } = api;
  const rows = React.useMemo(() => (today && store ? disputesOf(store, today) : []), [today, store]);
  const { changeStatus, send, dialogs } = useDisputeActions({ api });

  if (!today || !store) return <Loading />;
  const c = disputeOf(rows, caseId);
  if (!c) {
    return (
      <>
        <PageHeader breadcrumb={TRAIL} title="Dispute details" />
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={JusticeScale01Icon} size={32} />}
            title="This dispute isn't here"
            body="The link may be wrong, or the case is no longer on the list."
            action={
              <Link href={DISPUTES_HREF} className={buttonVariants({ hierarchy: "secondary", size: "md", className: TAP })}>
                Back to the dispute list
              </Link>
            }
          />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        breadcrumb={TRAIL}
        title={c.id}
        meta={<StatusBadge status={c.status} />}
        description={`${c.reason} · ${c.contract.title} · Opened ${dateText(c.openedAt)}`}
        actions={
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => changeStatus(c)}>
            Change status
          </Button>
        }
      />
      <div className="[container-type:inline-size]">
        <div className="grid grid-cols-1 items-start gap-10 [@container(min-width:1024px)]:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
          <div className="order-2 min-w-0 [@container(min-width:1024px)]:order-1">
            <DetailsPanel c={c} onSend={(text) => send(c, text)} />
          </div>
          <div className="order-1 min-w-0 [@container(min-width:1024px)]:order-2">
            <InfoPanel c={c} today={today} />
          </div>
        </div>
      </div>
      {dialogs}
    </>
  );
}

// ── Dispute details (the Figma's left card) ──────────────────────────────────

function DetailsPanel({ c, onSend }: { c: AdminDispute; onSend: (text: string) => boolean }) {
  const claim = claimOf(c);
  const opener = personOf(c, c.openedBy);
  const rest = c.messages.slice(1);
  return (
    <Panel title="Dispute details">
      <section aria-label="The claim" className="flex min-w-0 flex-col gap-6 rounded-xl border border-solid border-border px-8 py-8">
        <AvatarLabelGroup
          initials={opener.initials}
          color={fillOf(opener)}
          name={<span className="font-semibold">{opener.name}</span>}
          supporting={`${roleOf(c, c.openedBy)} · ${dateTimeText(claim.at)}`}
        />
        <div className="flex flex-col gap-3">
          <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Dispute description</h3>
          <MessageWords m={claim} />
        </div>
        <div className="flex flex-col gap-4">
          <h3 className="m-0 flex items-center gap-3 text-md font-semibold leading-md text-text-primary">
            Attachment
            {claim.files.length > 0 && <Badge tone="brand">{claim.files.length}</Badge>}
          </h3>
          {claim.files.length ? <CaseFiles files={claim.files} label={`A file from ${opener.name}`} /> : <p className={cn(CAPTION, "m-0")}>Nothing was attached.</p>}
        </div>
      </section>

      {rest.length > 0 && (
        <ol aria-label="The conversation" className="m-0 flex list-none flex-col gap-10 p-0">
          {rest.map((m) => (
            <li key={m.id} className="border-x-0 border-b-0 border-t border-solid border-border-subtle pt-10 first:border-t-0 first:pt-2">
              <Message c={c} m={m} />
            </li>
          ))}
        </ol>
      )}

      {c.status === "resolved" ? (
        <Banner tone="good" title={`Resolved on ${dateText(c.resolution!.at)}`}>
          {`${outcomeWords(c, c.resolution!.outcome)}. To write in it again, change its status to Open.`}
        </Banner>
      ) : (
        <Composer c={c} onSend={onSend} />
      )}
    </Panel>
  );
}

/** Message: the admin's box. It goes into the case for both sides to read. */
function Composer({ c, onSend }: { c: AdminDispute; onSend: (text: string) => boolean }) {
  const id = React.useId();
  const [text, setText] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const problem = messageProblem(text);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (problem) return;
    if (onSend(text)) {
      setText("");
      setTried(false);
      setFailed(false);
    } else setFailed(true);
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 border-x-0 border-b-0 border-t border-solid border-border-subtle pt-8">
      {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the message wasn&rsquo;t sent.</Banner>}
      <label htmlFor={`${id}-text`} className="w-fit text-md font-semibold leading-md text-text-primary">
        Message
      </label>
      <Textarea
        id={`${id}-text`}
        rows={5}
        maxLength={MESSAGE_MAX}
        placeholder={`Write to ${c.user.first} and ${providerWords(c.provider)}`}
        value={text}
        onValueChange={(v) => {
          setText(v);
          if (tried) setTried(false);
        }}
        invalid={tried && !!problem}
        aria-describedby={`${id}-hint`}
      />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <span id={`${id}-hint`} className={cn("text-sm leading-sm", tried && problem ? "text-text-error" : "text-text-secondary")}>
          {tried && problem ? problem : `Both sides read it in the case, signed by you for IDEEZA.`}
        </span>
        <Button type="submit" hierarchy="primary" size="md" className={TAP}>
          Send
        </Button>
      </div>
    </form>
  );
}

// ── Dispute information (the Figma's right card) ─────────────────────────────

function InfoPanel({ c, today }: { c: AdminDispute; today: DayKey }) {
  const opener = personOf(c, c.openedBy);
  const note = statusNoteOf(c, today);
  const amount = c.minutes ? `${usd(c.amountCents)} · ${hoursWords(c.minutes)}` : usd(c.amountCents);
  const opened = new Date(c.openedAt);
  const rows: [React.ReactNode, React.ReactNode][] = [
    ["Dispute ID", c.id],
    [
      "Contract ID",
      c.contract.orderId ? (
        <Link href={adminHref(`users/orders/${encodeURIComponent(c.contract.orderId)}`)} className={linkVariants({ color: "brand", size: "md" })}>
          {c.contract.id}
        </Link>
      ) : (
        c.contract.id
      ),
    ],
    [c.kind === "manufacturing" ? "Product" : "Contract", <span key="t" className="[overflow-wrap:anywhere]">{c.contract.title}</span>],
    ["Client name", <PersonLink key="u" c={c} side="user" />],
    [c.provider.kind === "manufacturer" ? "Manufacturer" : "Freelancer", <PersonLink key="p" c={c} side="provider" />],
    ["Opened by", SIDE_WORD[c.openedBy]],
    ["Reason", <span key="r" className="[overflow-wrap:anywhere]">{c.reason}</span>],
    ["Reason type", REASON_TYPE_WORD[c.reasonType]],
    [c.minutes ? "Hours held" : "Dispute amount", amount],
    ["Date", dateText(c.openedAt)],
    ["Time", opened.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true })],
    ...(c.round ? ([["Round", `${c.round} of ${DISPUTE_ROUNDS}`]] as [React.ReactNode, React.ReactNode][]) : []),
    ["Case manager", MEDIATOR.name],
    [
      "Status",
      <span key="s" className="inline-flex flex-col items-end gap-1">
        <StatusBadge status={c.status} />
        {note && <span className={cn(CAPTION, "font-regular")}>{note}</span>}
      </span>,
    ],
  ];
  return (
    <Panel title="Dispute information">
      <AvatarLabelGroup initials={opener.initials} color={fillOf(opener)} name={<span className="font-semibold">{opener.name}</span>} supporting={roleOf(c, c.openedBy)} size="lg" />
      <Facts rows={rows} />
    </Panel>
  );
}

// ── Loading ──────────────────────────────────────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader breadcrumb={TRAIL} title={<Skeleton className="h-[28px] w-[200px] rounded-md" />} />
      <div aria-busy="true" aria-label="Loading the dispute" className="flex flex-col gap-10">
        <Skeleton className="h-[320px] w-full rounded-xl" />
        <Skeleton className="h-[240px] w-full rounded-xl" />
      </div>
    </>
  );
}
