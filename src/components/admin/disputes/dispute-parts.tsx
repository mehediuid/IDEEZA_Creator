"use client";

// Service Provider › Dispute List's shared parts (Figma 1821:488438), drawn with the panel's own pieces,
// for the list and a case's page alike:
// - StatusBadge / StatusCell: New (brand), Got reply (blue), In progress (amber, as Users › Orders has
//   it), Pending (grey: it waits on a side, not on the admin) and Resolved (green), with the line that
//   matters under it (answer by, from whom, waiting for whom, since when, where the money went).
// - PartyCell: who opened it, with User / Freelancer / Manufacturer under the name.
// - CaseFiles: the pictures as the Figma's thumbnails (each opens Reports' full-size viewer), other
//   files as rows with their kind and size.
// - Message: one message of the case with its person, role and time, its words, IDEEZA's list, the
//   files and, in a manufacturing case's turn, Agreed / Disagreed.
// - DisputeMenu: the Figma's ⋮ menu, View Details · Change Status.
// - ChangeStatusDialog: the Figma's "Want to change the status?" with Update status (the statuses the
//   case can go to) and, for Resolved, where the money goes (radio rows; a split takes an amount).
// - useDisputeActions: change status and send a message, each said in the toast with Undo.

import * as React from "react";
import { useToday } from "../dashboard/period";
import Link from "next/link";
import { File02Icon, MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, AvatarLabelGroup, Badge, Banner, Button, Menu, ModalFrame, SelectMenu, TextInput, type BadgeTone, type MenuItem } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { mfrFillOf } from "@/components/manufacturing/kit";
import { Field } from "@/components/projects/details/contributors/parts";
import { ChoiceRow } from "@/components/settings/settings-choice";
import {
  ADMIN_NAME,
  KIND_WORD,
  MOVE_WORD,
  STATUS_WORD,
  movesOf,
  moveSubOf,
  outcomeProblem,
  outcomeWords,
  personOf,
  providerWords,
  statusNoteOf,
  type AdminDispute,
  type CaseFile,
  type CaseMessage,
  type DisputeEvent,
  type DisputeStatus,
  type OutcomeKind,
  type Person,
  type Provider,
  type Side,
  type StatusMove,
} from "@/lib/admin/disputes";
import { MEDIATOR } from "@/lib/manufacturing/dispute";
import { centsOf, dateTimeText, sizeText, usd } from "@/lib/manufacturing/money";
import { cn } from "@/lib/utils";
import { adminHref } from "../nav";
import { FileViewer } from "../reports/report-parts";
import type { AdminDisputesApi } from "./use-admin-disputes";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const CAPTION = "text-sm leading-sm text-text-secondary";

export const DISPUTES_HREF = adminHref("service-provider/disputes");
export const disputeHref = (id: string) => `${DISPUTES_HREF}/${encodeURIComponent(id)}`;
export const userHref = (id: string) => `${adminHref("users/management")}?user=${encodeURIComponent(id)}`;
export const providerHref = (id: string) => `${adminHref("service-provider/providers")}?provider=${encodeURIComponent(id)}`;

// ── Status ───────────────────────────────────────────────────────────────────

const TONE: Record<DisputeStatus, BadgeTone> = { new: "brand", got_reply: "info", in_progress: "warning", pending: "neutral", resolved: "success" };

export function StatusBadge({ status }: { status: DisputeStatus }) {
  return <Badge tone={TONE[status]}>{STATUS_WORD[status]}</Badge>;
}

/** The status and, under it, the line that matters now. */
export function StatusCell({ c }: { c: AdminDispute }) {
  const today = useToday();
  const note = today && statusNoteOf(c, today);
  return (
    <span className="inline-flex flex-col items-end gap-2 [@container(min-width:720px)]:items-start">
      <StatusBadge status={c.status} />
      {note && <span className="max-w-[180px] text-sm leading-sm text-text-secondary">{note}</span>}
    </span>
  );
}

// ── People ───────────────────────────────────────────────────────────────────

/** A person's avatar fill: a manufacturer's own, a little darker where it is green or orange (as Send to
 *  Manufacture draws it). */
export const fillOf = (p: Person | Provider) => ("kind" in p && p.kind === "manufacturer" ? mfrFillOf(p.color) : p.color);
/** "User", "Freelancer" or "Manufacturer". */
export const roleOf = (c: Pick<AdminDispute, "provider">, side: Side) => (side === "user" ? "User" : KIND_WORD[c.provider.kind]);

/** Who opened it: their name, and User / Freelancer / Manufacturer under it. */
export function PartyCell({ c }: { c: AdminDispute }) {
  const p = personOf(c, c.openedBy);
  return (
    <AvatarLabelGroup
      initials={p.initials}
      color={fillOf(p)}
      name={<span className="font-medium">{p.name}</span>}
      supporting={roleOf(c, c.openedBy)}
      className="min-w-[180px] max-w-[240px]"
    />
  );
}

/** A side's name as a link to where the admin keeps them: User Management or Service Providers. */
export function PersonLink({ c, side }: { c: AdminDispute; side: Side }) {
  const p = personOf(c, side);
  return (
    <Link
      href={side === "user" ? userHref(p.id) : providerHref(p.id)}
      className="rounded-sm text-text-primary outline-none hover:text-text-brand focus-visible:ring-2 focus-visible:ring-border-focus [overflow-wrap:anywhere]"
    >
      {p.name}
    </Link>
  );
}

// ── Files ────────────────────────────────────────────────────────────────────

const isPicture = (f: CaseFile) => !!f.url && f.type.startsWith("image/");
const kindOf = (f: CaseFile) => (f.name.split(".").pop() ?? "").toUpperCase();

/** A message's files: the pictures as thumbnails (three to a row, as the Figma draws them) that open
 *  full size, then every other file by name, kind and size. The samples keep no file data, so those
 *  rows name the file only. */
export function CaseFiles({ files, label }: { files: readonly CaseFile[]; label: string }) {
  const [open, setOpen] = React.useState<number | null>(null);
  const pictures = files.filter(isPicture);
  const others = files.filter((f) => !isPicture(f));
  if (!files.length) return null;
  return (
    <div className="flex flex-col gap-4">
      {pictures.length > 0 && (
        <ul role="list" className="m-0 grid list-none grid-cols-2 gap-4 p-0 [@container(min-width:480px)]:grid-cols-3">
          {pictures.map((f, i) => (
            <li key={`${f.name}-${i}`} className="min-w-0">
              <button
                type="button"
                onClick={() => setOpen(i)}
                aria-label={`Open ${f.name}`}
                className="block aspect-[16/9] w-full cursor-pointer overflow-hidden rounded-lg border border-solid border-border bg-bg-subtle p-0 outline-none hover:border-border-strong focus-visible:ring-2 focus-visible:ring-border-focus"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.url} alt="" className="size-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <ul role="list" className="m-0 flex list-none flex-col gap-3 p-0">
          {others.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex min-w-0 items-center gap-4 rounded-lg bg-bg-subtle px-5 py-4">
              <Icon icon={File02Icon} size={20} className="shrink-0 text-text-secondary" />
              <span className="min-w-0 flex-1 text-md leading-md text-text-primary [overflow-wrap:anywhere]">{f.name}</span>
              <span className={cn(CAPTION, "shrink-0 whitespace-nowrap")}>{`${kindOf(f)} · ${sizeText(f.size)}`}</span>
            </li>
          ))}
        </ul>
      )}
      {open !== null && <FileViewer files={pictures.map((f) => f.url!)} index={open} onIndex={setOpen} onClose={() => setOpen(null)} label={label} />}
    </div>
  );
}

// ── A message ────────────────────────────────────────────────────────────────

/** Who wrote a message: a side, IDEEZA's case manager, or the admin — with their role and the time. */
export function Author({ c, m }: { c: AdminDispute; m: CaseMessage }) {
  const ideeza = m.from === "ideeza";
  const by = m.by ?? MEDIATOR.name;
  const name = ideeza ? by : personOf(c, m.from as Side).name;
  const initials = ideeza ? (by === MEDIATOR.name ? MEDIATOR.initials : "SA") : personOf(c, m.from as Side).initials;
  const color = ideeza ? "var(--color-bg-brand)" : fillOf(personOf(c, m.from as Side));
  const role = ideeza ? (by === ADMIN_NAME ? "IDEEZA" : "IDEEZA Dispute Center") : roleOf(c, m.from as Side);
  return (
    <div className="flex min-w-0 items-center gap-5">
      <Avatar initials={initials} color={color} size="md" />
      <div className="flex min-w-0 flex-col">
        <span className="text-md font-semibold leading-md text-text-primary [overflow-wrap:anywhere]">{name}</span>
        <span className={CAPTION}>
          {role} · <time dateTime={new Date(m.at).toISOString()}>{dateTimeText(m.at)}</time>
        </span>
      </div>
    </div>
  );
}

export function MessageWords({ m }: { m: CaseMessage }) {
  return (
    <>
      <p className="m-0 whitespace-pre-line text-md leading-md text-text-primary [overflow-wrap:anywhere]">{m.text}</p>
      {m.points?.length ? (
        <ul className="m-0 flex list-disc flex-col gap-2 pl-8 text-md leading-md text-text-primary">
          {m.points.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      ) : null}
      {m.outro && <p className="m-0 whitespace-pre-line text-md leading-md text-text-primary [overflow-wrap:anywhere]">{m.outro}</p>}
    </>
  );
}

export function Message({ c, m }: { c: AdminDispute; m: CaseMessage }) {
  return (
    <article className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Author c={c} m={m} />
        {m.decision && <Badge tone={m.decision === "agree" ? "success" : "neutral"}>{m.decision === "agree" ? "Agreed" : "Disagreed"}</Badge>}
      </div>
      <MessageWords m={m} />
      <CaseFiles files={m.files} label={`A file from ${m.from === "ideeza" ? "IDEEZA" : personOf(c, m.from as Side).name}`} />
    </article>
  );
}

// ── The ⋮ menu ───────────────────────────────────────────────────────────────

export function DisputeMenu({ c, onStatus }: { c: AdminDispute; onStatus: () => void }) {
  const items: MenuItem[] = [
    { id: "details", label: "View details", href: disputeHref(c.id) },
    { id: "status", label: "Change status", onSelect: onStatus },
  ];
  return (
    <Menu
      label={`Manage ${c.id}`}
      items={items}
      align="end"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`More for ${c.id}`}
          className="inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

// ── Change status (the Figma's pop-up) ───────────────────────────────────────

const OUTCOMES: readonly OutcomeKind[] = ["refund", "release", "split"];

export function ChangeStatusDialog({ c, onClose, onSave }: { c: AdminDispute; onClose: () => void; onSave: (e: DisputeEvent) => boolean }) {
  const id = React.useId();
  const moves = movesOf(c);
  const [move, setMove] = React.useState<StatusMove | null>(moves.length === 1 ? moves[0]! : null);
  const [kind, setKind] = React.useState<OutcomeKind | null>(null);
  const [amount, setAmount] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const refundCents = centsOf(amount);
  const to = providerWords(c.provider);
  const problem = !move ? "Pick a status." : move === "resolve" ? outcomeProblem(c, { kind, refundCents }) : null;

  const save = () => {
    setTried(true);
    if (problem || !move) return;
    const at = Date.now();
    const e: DisputeEvent =
      move === "resolve" ? { kind: "resolve", at, outcome: { kind: kind!, refundCents: kind === "refund" ? c.amountCents : kind === "split" ? refundCents! : 0 } } : { kind: move, at };
    if (!onSave(e)) setFailed(true);
  };

  const options = OUTCOMES.map((k) => ({
    value: k,
    label: k === "refund" ? `Refund ${c.user.name} in full` : k === "release" ? `Pay ${c.provider.name} in full` : "Split it",
    hint:
      k === "refund"
        ? `${usd(c.amountCents)} goes back to ${c.user.first}.`
        : k === "release"
          ? `${usd(c.amountCents)} is paid to ${to}.`
          : `Part goes back to ${c.user.first}, the rest is paid to ${to}.`,
  }));

  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Want to change the status?"
      description={`${c.id}. Its status now: ${STATUS_WORD[c.status]}.`}
      size="md"
      sheet
      footer={
        <div className="flex w-full flex-wrap justify-end gap-4">
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={save}>
            Save
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-8">
        {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the change wasn&rsquo;t saved.</Banner>}
        <SelectMenu<StatusMove>
          label="Update status"
          placeholder="Pick a status"
          value={move}
          onChange={(v) => {
            setMove(v);
            setTried(false);
          }}
          options={moves.map((m) => ({ value: m, label: MOVE_WORD[m], sub: moveSubOf(c, m) }))}
          error={tried && !move ? "Pick a status." : undefined}
        />
        {move === "resolve" && (
          <fieldset className="relative m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
            <legend className="mb-2 p-0 text-md leading-md text-[color:var(--color-input-label)]">{`Where the ${usd(c.amountCents)} goes`}</legend>
            <div role="radiogroup" aria-label={`Where the ${usd(c.amountCents)} goes`} className="relative flex flex-col gap-1">
              {options.map((o) => (
                <ChoiceRow key={o.value} name={`${id}-outcome`} option={o} checked={kind === o.value} onChange={(v) => setKind(v)} />
              ))}
            </div>
            {kind === "split" && (
              <div className="pl-14">
                <Field
                  label={`Refund to ${c.user.first}`}
                  htmlFor={`${id}-amount`}
                  error={tried ? outcomeProblem(c, { kind, refundCents }) : null}
                  errorId={`${id}-amount-err`}
                  hint={refundCents && refundCents < c.amountCents ? `${usd(c.amountCents - refundCents)} is paid to ${to}.` : `Less than ${usd(c.amountCents)}.`}
                >
                  <TextInput
                    id={`${id}-amount`}
                    size="lg"
                    inputMode="decimal"
                    prefixText="$"
                    value={amount}
                    onValueChange={setAmount}
                    placeholder="0.00"
                    invalid={tried && !!outcomeProblem(c, { kind, refundCents })}
                    aria-describedby={tried && outcomeProblem(c, { kind, refundCents }) ? `${id}-amount-err` : undefined}
                    autoFocus
                  />
                </Field>
              </div>
            )}
            {tried && !kind && <span className="text-sm leading-sm text-text-error">Pick where the money goes.</span>}
            <p className={cn(CAPTION, "m-0 pt-2")}>IDEEZA tells both sides in the case, and it closes.</p>
          </fieldset>
        )}
      </div>
    </ModalFrame>
  );
}

// ── The actions, one way for the list and the case's page ────────────────────

export function useDisputeActions({ api }: { api: AdminDisputesApi }) {
  const toast = usePostToast();
  const [statusOf, setStatusOf] = React.useState<AdminDispute | null>(null);

  /** Add one thing to a case, say so, and offer Undo (the case's record as it was). */
  const apply = (c: AdminDispute, e: DisputeEvent, words: string): boolean => {
    const before = api.store?.events[c.id] ?? null;
    if (!api.addEvent(c.id, e)) return false;
    toast(words, () => api.setEvents(c.id, before));
    return true;
  };

  const save = (c: AdminDispute, e: DisputeEvent) => {
    const words =
      e.kind === "resolve" ? `${c.id} is resolved: ${outcomeWords(c, e.outcome)}.` : e.kind === "progress" ? `${c.id} is in progress.` : `${c.id} is open again.`;
    const ok = apply(c, e, words);
    if (ok) setStatusOf(null);
    return ok;
  };

  const send = (c: AdminDispute, text: string): boolean =>
    apply(c, { kind: "message", id: `adm_${Date.now().toString(36)}`, at: Date.now(), text: text.trim() }, `Message sent to ${c.user.first} and ${providerWords(c.provider)}.`);

  const dialogs = statusOf ? <ChangeStatusDialog c={statusOf} onClose={() => setStatusOf(null)} onSave={(e) => save(statusOf, e)} /> : null;
  return { changeStatus: setStatusOf, send, dialogs };
}
