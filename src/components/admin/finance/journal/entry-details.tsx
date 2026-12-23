"use client";

// An entry's details (Figma Super Admin V2 › Journal — Redesign › View Details: Posted · read-only,
// Draft · Edit/Post/Delete, Reversed · linked pair, Pending approval · Approve/Reject), a DS ModalFrame
// over the list (a bottom sheet under 768 px), opened by the entry's number or its menu (?entry=<id>,
// so Back closes it):
// - its number and status, then the Figma's grey strip of facts: Entry Date · Type · Currency / FX ·
//   Source · Posted by / Created by / Submitted by · Posted at / Last saved / Submitted at;
// - a banner when there is something to know: reversed by (and the reversing entry's way back), an
//   Admin's entry waiting for you, your own entry waiting for someone else, a draft you sent back, or why
//   Post didn't go through;
// - its lines (Serial No · Account · Debit · Credit · Description · Counterparty) and their Total;
// - Memo and Attachments;
// - the Figma's buttons by status: posted Close · Reverse Entry; draft Delete Draft · Edit · Post;
//   pending Reject · Approve & Post (an Admin's) or Move back to draft (yours); reversed Close · View
//   Reversing Entry.

import * as React from "react";
import Link from "next/link";
import { Attachment01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, ModalFrame, linkVariants } from "@/components/ideeza";
import {
  CURRENCY_WORDS,
  MAKER_WORD,
  TYPE_WORD,
  approvalOf,
  centsWords,
  dayWords,
  entryTotalOf,
  momentWords,
  postHeldOf,
  reverseHeldOf,
  type Entry,
  type EntryAction,
} from "@/lib/admin/journal";
import { cn } from "@/lib/utils";
import { StatusBadge } from "../journal-table";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

const FORM_TITLE: Record<Entry["type"], string> = { Journal: "Journal Entry", Receive: "Receive Entry", Expense: "Expense Entry", Bill: "Bill" };

const sizeWords = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** The grey strip: the Figma's six facts, each as its status has it. */
function factsOf(e: Entry): [string, string][] {
  const by = (m: Entry["maker"]) => (m === "books" ? "IDEEZA's books" : m === "super-admin" ? "Super Admin (you)" : MAKER_WORD[m]);
  const out: [string, string][] = [
    ["Entry Date", dayWords(e.day)],
    ["Type", TYPE_WORD[e.type]],
    ["Currency / FX", CURRENCY_WORDS],
    ["Source", e.source === "automatic" ? "Automatic" : e.reverses ? "Reversal" : "Manual"],
  ];
  if (e.status === "posted" || e.status === "reversed") {
    out.push(["Posted by", e.source === "automatic" ? "IDEEZA's books" : e.maker === "admin" ? "Super Admin (you), approving an Admin's entry" : by(e.maker)]);
    out.push(["Posted at", e.postedAt ? momentWords(e.postedAt) : `At the end of ${dayWords(e.day)}`]);
  } else if (e.status === "pending") {
    out.push(["Submitted by", by(e.maker)]);
    out.push(["Submitted at", e.submittedAt ? momentWords(e.submittedAt) : "–"]);
  } else {
    out.push(["Created by", by(e.maker)]);
    out.push(["Last saved", e.savedAt ? momentWords(e.savedAt) : "–"]);
  }
  return out;
}

function Lines({ e }: { e: Entry }) {
  const total = entryTotalOf(e);
  const wrong = total.debit !== total.credit;
  const money = (c: number) => (c ? <span className="tabular-nums">{centsWords(c)}</span> : <span className="text-text-tertiary">–</span>);
  return (
    <div className="[container-type:inline-size]">
      <div className="hidden overflow-x-auto rounded-xl border border-solid border-border [@container(min-width:640px)]:block">
        <table className="w-full border-collapse text-left text-md leading-md">
          <caption className="sr-only">{`Lines of ${e.number ?? FORM_TITLE[e.type]}`}</caption>
          <thead className="bg-bg-subtle">
            <tr>
              {["Serial No", "Account", "Debit", "Credit", "Description", "Counterparty"].map((h) => (
                <th key={h} scope="col" className={cn("whitespace-nowrap px-8 py-5 text-sm font-semibold leading-sm text-text-secondary", (h === "Debit" || h === "Credit") && "text-right")}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {e.lines.map((l, i) => (
              <tr key={i} className="border-0 border-t border-solid border-border-subtle">
                <td className="px-8 py-4 tabular-nums text-text-secondary">{String(i + 1).padStart(2, "0")}</td>
                <th scope="row" className="px-8 py-4 font-regular text-text-primary">
                  {l.account || <span className="text-text-tertiary">No account yet</span>}
                </th>
                <td className="whitespace-nowrap px-8 py-4 text-right">{money(l.debit)}</td>
                <td className="whitespace-nowrap px-8 py-4 text-right">{money(l.credit)}</td>
                <td className="px-8 py-4 text-text-secondary">{l.description || "–"}</td>
                <td className="px-8 py-4 text-text-primary">{l.counterparty || <span className="text-text-tertiary">–</span>}</td>
              </tr>
            ))}
            {!e.lines.length && (
              <tr className="border-0 border-t border-solid border-border-subtle">
                <td colSpan={6} className="px-8 py-6 text-text-secondary">
                  No line has an amount yet.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="border-0 border-t border-solid border-border-subtle bg-bg-subtle">
              <th scope="row" colSpan={2} className="px-8 py-4 font-semibold text-text-primary">
                Total
              </th>
              <td className={cn("whitespace-nowrap px-8 py-4 text-right font-semibold tabular-nums", wrong ? "text-text-error" : "text-text-primary")}>{centsWords(total.debit)}</td>
              <td className={cn("whitespace-nowrap px-8 py-4 text-right font-semibold tabular-nums", wrong ? "text-text-error" : "text-text-primary")}>{centsWords(total.credit)}</td>
              <td colSpan={2} className="px-8 py-4 text-sm leading-sm text-text-secondary">
                {wrong ? "Debits and credits don't agree yet." : <span className="sr-only">Debits and credits agree.</span>}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <ul role="list" aria-label={`Lines of ${e.number ?? FORM_TITLE[e.type]}`} className="m-0 flex flex-col gap-4 p-0 [@container(min-width:640px)]:hidden">
        {e.lines.map((l, i) => (
          <li key={i} className="flex flex-col gap-1 rounded-xl border border-solid border-border-subtle px-6 py-5">
            <span className="flex items-baseline justify-between gap-4 text-md leading-md text-text-primary">
              <span>{`${String(i + 1).padStart(2, "0")} · ${l.account || "No account yet"}`}</span>
              <span className="shrink-0 tabular-nums">
                <span className="text-sm leading-sm text-text-secondary">{l.debit ? "Debit " : "Credit "}</span>
                {centsWords(l.debit || l.credit)}
              </span>
            </span>
            {(l.description || l.counterparty) && <span className="text-sm leading-sm text-text-tertiary">{[l.description, l.counterparty].filter(Boolean).join(" · ")}</span>}
          </li>
        ))}
        <li className={cn("flex justify-between gap-4 px-6 text-md font-semibold leading-md", wrong ? "text-text-error" : "text-text-primary")}>
          <span>Total</span>
          <span className="tabular-nums">{wrong ? `${centsWords(total.debit)} · ${centsWords(total.credit)}` : `${centsWords(total.debit)} debit and credit`}</span>
        </li>
      </ul>
    </div>
  );
}

function Files({ e }: { e: Entry }) {
  return (
    <section aria-label={`Attachments (${e.files.length})`} className="flex min-w-0 flex-col gap-3">
      <h3 className="m-0 text-md font-semibold leading-md text-text-primary">{`Attachments (${e.files.length})`}</h3>
      {e.files.length ? (
        <ul role="list" className="m-0 flex flex-wrap gap-4 p-0">
          {e.files.map((f, i) => (
            <li key={i}>
              {f.url ? (
                <a
                  href={f.url}
                  download={f.name}
                  className="inline-flex max-w-[280px] items-center gap-3 rounded-lg border border-solid border-border px-5 py-3 text-sm leading-sm text-text-primary outline-none hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus"
                >
                  <Icon icon={Attachment01Icon} size={16} className="shrink-0 text-[color:var(--color-icon-default)]" />
                  <span className="truncate">{f.name}</span>
                  <span className="shrink-0 text-text-tertiary">{sizeWords(f.size)}</span>
                </a>
              ) : (
                <span className="inline-flex max-w-[280px] items-center gap-3 rounded-lg border border-solid border-border-subtle px-5 py-3 text-sm leading-sm text-text-secondary">
                  <Icon icon={Attachment01Icon} size={16} className="shrink-0 text-[color:var(--color-icon-default)]" />
                  <span className="truncate">{f.name}</span>
                  <span className="shrink-0 text-text-tertiary">Too big to keep here</span>
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-md leading-md text-text-secondary">None.</p>
      )}
    </section>
  );
}

export function EntryDetails({
  entry,
  covered,
  hrefOf,
  onOpen,
  problem,
  onAction,
  onClose,
}: {
  entry: Entry;
  covered: boolean;
  /** Another entry's details (the reversed pair's way across). */
  hrefOf: (id: string) => string;
  /** Show another entry here instead (the reversed pair's footer button). */
  onOpen: (id: string) => void;
  /** Why Post from here didn't go through (the form's check), shown at the top. */
  problem: string | null;
  onAction: (a: EntryAction) => void;
  onClose: () => void;
}) {
  const e = entry;
  const approval = approvalOf(e);
  // A change from here (Approve, Post, Move back to draft) swaps the footer's buttons, and the one that had
  // focus goes; focus stays in the dialog (on its body) so Escape and Tab still work.
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const shownState = `${e.status}|${e.number}`;
  const lastState = React.useRef(shownState);
  React.useEffect(() => {
    if (lastState.current === shownState) return;
    lastState.current = shownState;
    const body = bodyRef.current;
    const panel = body?.closest('[role="dialog"]');
    if (body && panel && !panel.contains(document.activeElement)) body.focus({ preventScroll: true });
  }, [shownState]);
  const held = e.status === "draft" && e.form ? postHeldOf(e.form, e.maker === "books" ? "super-admin" : e.maker) : null;
  const reverseHeld = reverseHeldOf(e);
  const btn = (label: string, action: EntryAction, hierarchy: "primary" | "secondary" | "danger" = "secondary", disabled = false) => (
    <Button key={action} type="button" hierarchy={hierarchy} size="md" className={cn(TAP, "max-md:w-full")} disabled={disabled} onClick={() => onAction(action)}>
      {label}
    </Button>
  );
  const close = (
    <Button key="close" type="button" hierarchy="secondary" size="md" className={cn(TAP, "max-md:w-full")} onClick={onClose}>
      Close
    </Button>
  );

  let start: React.ReactNode = null;
  let end: React.ReactNode[] = [close];
  if (e.status === "posted") end = [close, ...(reverseHeld ? [] : [btn("Reverse Entry", "reverse")])];
  else if (e.status === "reversed" && e.reversedBy) {
    const to = e.reversedBy.id;
    end = [
      close,
      <Button key="view" type="button" hierarchy="secondary" size="md" className={cn(TAP, "max-md:w-full")} onClick={() => onOpen(to)}>
        View Reversing Entry
      </Button>,
    ];
  }
  else if (e.status === "draft") {
    start = btn("Delete Draft", "delete");
    end = [btn("Edit", "edit"), ...(held ? [btn("Submit for approval", "submit")] : []), btn("Post", "post", "primary", !!held)];
  } else if (e.status === "pending") end = approval?.canApprove ? [btn("Reject", "reject"), btn("Approve & Post", "approve", "primary")] : [close, btn("Move back to draft", "withdraw")];

  return (
    <ModalFrame
      open
      onClose={onClose}
      covered={covered}
      title={`${FORM_TITLE[e.type]} — ${e.number ?? "not numbered yet"}`}
      description={e.number ? undefined : "It gets its number when it is posted."}
      size="lg"
      sheet
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-6 max-md:flex-col-reverse max-md:items-stretch">
          <div className="max-md:w-full">{start}</div>
          <div className="flex flex-wrap items-center justify-end gap-6 max-md:flex-col-reverse max-md:items-stretch">{end}</div>
        </div>
      }
    >
      <div ref={bodyRef} tabIndex={-1} className="flex flex-col gap-10 outline-none">
        <div className="flex flex-wrap items-center gap-4">
          <StatusBadge status={e.status} />
          {e.name && <span className="text-md leading-md text-text-secondary">{e.name}</span>}
        </div>
        {problem && (
          <Banner tone="error" title="Something's not quite right">
            {`${problem} Edit the entry to fix it.`}
          </Banner>
        )}
        {e.reversedBy && (
          <Banner tone="info">
            <span>{`This entry was reversed by ${e.reversedBy.number} on ${dayWords(e.reversedBy.day)}. Reason: ${e.reversedBy.reason}. Both entries stay in the books and cancel each other out. `}</span>
            <Link href={hrefOf(e.reversedBy.id)} scroll={false} replace className={linkVariants({ size: "md" })}>
              {`View ${e.reversedBy.number}`}
            </Link>
          </Banner>
        )}
        {e.reverses && (
          <Banner tone="info">
            <span>{`This entry reverses ${e.reverses.number}: its debits and credits swapped. `}</span>
            <Link href={hrefOf(e.reverses.id)} scroll={false} replace className={linkVariants({ size: "md" })}>
              {`View ${e.reverses.number}`}
            </Link>
          </Banner>
        )}
        {approval && <Banner tone={approval.canApprove ? "attention" : "info"}>{approval.words}</Banner>}
        {e.status === "draft" && e.rejected && <Banner tone="info">{`You sent this back on ${dayWords(new Date(e.rejected.at).toISOString().slice(0, 10))}: ${e.rejected.reason}`}</Banner>}
        {held && <Banner tone="info">{held}</Banner>}
        {e.status === "posted" && reverseHeld && e.reverses && <p className="sr-only">{reverseHeld}</p>}

        <dl className="m-0 grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-x-8 gap-y-5 rounded-xl bg-bg-subtle px-8 py-6">
          {factsOf(e).map(([k, v]) => (
            <div key={k} className="flex min-w-0 flex-col gap-1">
              <dt className="text-sm leading-sm text-text-tertiary">{k}</dt>
              <dd className="m-0 text-md leading-md text-text-primary">{v}</dd>
            </div>
          ))}
        </dl>

        <Lines e={e} />

        <div className="grid gap-10 [container-type:inline-size] md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <section aria-label="Memo" className="flex min-w-0 flex-col gap-3">
            <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Memo</h3>
            <p className="m-0 whitespace-pre-wrap text-md leading-md text-text-secondary">{e.memo || (e.source === "automatic" ? "Recorded by IDEEZA's books." : "None.")}</p>
          </section>
          <Files e={e} />
        </div>
      </div>
    </ModalFrame>
  );
}
