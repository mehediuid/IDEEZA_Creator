"use client";

// Finance › Income Sources: the parts every page of it shares, from the panel's own pieces.
// - TxStatusBadge: Success (green), Failed (red, its own reason in the DS Tooltip on hover or focus,
//   the Figma's "Card expired / Insufficient funds / Bank decline" made the payment's own), Refunded (grey).
//   One colour per state on every page (the Figma's list and history disagreed).
// - AmountText: the money as the Figma draws it: red when it failed, grey with a minus when it went back.
// - PersonCell (the DS Avatar Label Group), MethodText (the card, PayPal or wallet it was paid with).
// - TxMenu: the Figma's ⋮ menu for the page (lib/admin/income-actions.ts menuOf), an item that can't be
//   used greyed with its reason.
// - NoteDialog (the Figma's Add Note: "Note Description", Add Now held until something is written) and
//   RefundDialog (the Figma's "Refund Money?": the reasons as tick rows, Other opens a box, Refund held
//   until a reason is ticked; it says what goes back and that the Journal records it).
// - ExportMenu: the download icon with PDF · CSV · XLSX.
// - useTxActions: one way to do every menu item on every page, said in a toast with Undo.
// - The details dialogs' shared look (subscription, credit, part, provider and market details):
//   FactColumns (the facts as the freelance kit's Facts rows, three columns split by hairlines from a
//   720 px dialog body, one column narrower, the person on top of the first), DetailsSection (a section's
//   heading, its one-line count under it and the download menu at the heading row's end, a hairline
//   above every section after the first), TxIdCell (a history row's id, "This payment" under the one
//   opened), InvoiceButton (a history row's Download Invoice), NoteWords, refundFactsOf, EmailText (an
//   email that breaks only after its @) and DetailsFoot (the page's menu items as quiet buttons on the
//   right, greyed with their reason when they can't be used).

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Download04Icon, MoreVerticalIcon, Note01Icon, RotateLeft01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Badge, Button, IconButton, IntentBadge, Menu, ModalFrame, Textarea, type BadgeTone, type MenuItem } from "@/components/ideeza";
import { Facts } from "@/components/freelance/kit";
import { EmailWords } from "@/components/admin/providers/provider-parts";
import { CheckRow } from "@/components/messages/choice";
import { usePostToast } from "@/components/innovations/toast";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { TRIGGER, TRIGGER_IDLE } from "@/components/blog/list/popover";
import { downloadBlob } from "@/lib/data/export-browser";
import type { DayKey } from "@/lib/blog/date-range";
import { PAY_KIND_WORD, TX_STATUS_WORD, personOf, rowById, type IncomeSource, type PayMethod, type Person } from "@/lib/admin/income";
import {
  EXPORT_WORD,
  NOTE_MAX,
  OTHER,
  OTHER_MAX,
  REFUND_REASONS,
  centsWords,
  invoiceNameOf,
  invoiceOf,
  dateWords,
  menuOf,
  refundEntryOf,
  refundLineOf,
  refundProblemOf,
  refundReasonsWords,
  shownOf,
  withArchived,
  withNote,
  withRefund,
  type ExportKind,
  type IncomeStore,
  type IncomePage,
  type ShownTx,
  type TxAction,
} from "@/lib/admin/income-actions";
import { cn } from "@/lib/utils";
import { useJournal } from "../journal/use-journal";
import { useIncome } from "./use-income";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

// ── Status, money, people ────────────────────────────────────────────────────

const TONE: Record<ShownTx["shown"], BadgeTone> = { success: "success", failed: "error", refunded: "neutral" };

export function TxStatusBadge({ x }: { x: ShownTx }) {
  const reason = x.shown === "failed" ? (x.failReason ?? "The payment didn't go through") : null;
  const { setAnchor, show, hide, node } = useHoverTip(reason ?? "");
  if (!reason) return <Badge tone={TONE[x.shown]}>{TX_STATUS_WORD[x.shown]}</Badge>;
  return (
    <span
      ref={setAnchor}
      tabIndex={0}
      onPointerEnter={show}
      onPointerLeave={() => hide()}
      onFocus={show}
      onBlur={() => hide(true)}
      className="relative z-sticky inline-flex rounded-md outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
    >
      <Badge tone={TONE[x.shown]}>{TX_STATUS_WORD[x.shown]}</Badge>
      <span className="sr-only">{`: ${reason}`}</span>
      {node}
    </span>
  );
}

/** The money as it stands: red when the payment failed, grey with a minus when it went back. */
export function AmountText({ x, cents }: { x: ShownTx; cents: number }) {
  if (x.shown === "refunded") return <span className="whitespace-nowrap tabular-nums text-text-tertiary">{centsWords(-cents)}</span>;
  if (x.shown === "failed") return <span className="whitespace-nowrap tabular-nums text-text-error">{centsWords(cents)}</span>;
  return <span className="whitespace-nowrap tabular-nums text-text-primary">{centsWords(cents)}</span>;
}

/** A person, their photo's initials and their email. */
export function PersonCell({ person, sub }: { person: Person; sub?: React.ReactNode }) {
  return <AvatarLabelGroup name={person.name} supporting={sub ?? person.email} initials={person.initials} size="sm" className="max-w-full" />;
}
export const personCellOf = (id: number) => <PersonCell person={personOf(id)} />;

/** "VISA •••• 4567" · "PayPal ma***@example.com" · "USDT 0x3f2a…9b1c". */
export function MethodText({ m }: { m: PayMethod }) {
  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-3 whitespace-nowrap">
      <span className="rounded-sm border border-border px-2 text-xs font-semibold leading-xs text-text-secondary">{PAY_KIND_WORD[m.kind]}</span>
      <span className="truncate tabular-nums text-text-primary">{m.words}</span>
    </span>
  );
}

// ── The ⋮ menu ───────────────────────────────────────────────────────────────

export function TxMenu({ x, page, onAction, label }: { x: ShownTx; page: IncomePage; onAction: (a: TxAction) => void; label?: string }) {
  const items: MenuItem[] = menuOf(x, page).map((m) => ({
    id: m.action,
    label: m.label,
    hint: m.held ?? undefined,
    disabled: !!m.held,
    danger: m.action === "refund",
    divider: m.action === "refund" || m.action === "archive" || m.action === "unarchive",
    onSelect: () => onAction(m.action),
  }));
  return (
    <Menu
      label={`Manage ${x.id}`}
      items={items}
      align="end"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={label ?? `More for ${x.id}, ${personOf(x.person).name}`}
          className="relative z-sticky inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

// ── Download ─────────────────────────────────────────────────────────────────

export function ExportMenu({ label, onExport, disabled }: { label: string; onExport: (kind: ExportKind) => void; disabled?: boolean }) {
  return (
    <Menu
      label={label}
      align="end"
      items={(["pdf", "csv", "xlsx"] as const).map((k) => ({
        id: k,
        label: EXPORT_WORD[k],
        hint: k === "pdf" ? "To read or print" : k === "csv" ? "Plain text, for any spreadsheet" : "An Excel workbook",
        disabled,
        onSelect: () => onExport(k),
      }))}
      trigger={(props) => (
        <button {...props} type="button" aria-label={label} className={cn(TRIGGER, TRIGGER_IDLE, "px-5")}>
          <Icon icon={Download04Icon} size={20} className="text-[color:var(--color-icon-default)]" />
        </button>
      )}
    />
  );
}

const MIME: Record<ExportKind, string> = {
  pdf: "application/pdf",
  csv: "text/csv;charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
/** Save a file the page made. */
export const saveFile = (bytes: Uint8Array, kind: ExportKind, name: string) => downloadBlob(new Blob([bytes as BlobPart], { type: MIME[kind] }), name);

// ── Add Note ─────────────────────────────────────────────────────────────────

function Foot({ children }: { children: React.ReactNode }) {
  return <div className="ml-auto flex flex-wrap items-center justify-end gap-6">{children}</div>;
}

export function NoteDialog({ x, onSave, onClose }: { x: ShownTx; onSave: (text: string) => boolean; onClose: () => void }) {
  const [text, setText] = React.useState(x.note ?? "");
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const editing = !!x.note;
  const empty = !text.trim();
  return (
    <ModalFrame
      open
      onClose={onClose}
      title={editing ? "Edit Note" : "Add Note"}
      description={`For ${x.id}, ${personOf(x.person).name}. Only admins see it.`}
      icon={<IntentBadge tone="primary" icon={Note01Icon} />}
      size="sm"
      sheet
      footer={
        <Foot>
          {editing && (
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => (onSave("") ? onClose() : setFailed(true))}>
              Remove note
            </Button>
          )}
          <Button
            type="button"
            hierarchy="primary"
            size="md"
            className={cn(TAP, HELD)}
            aria-disabled={empty || undefined}
            aria-describedby={empty ? `${id}-held` : undefined}
            onClick={() => {
              if (empty) return;
              if (!onSave(text)) setFailed(true);
            }}
          >
            {editing ? "Save note" : "Add Now"}
          </Button>
        </Foot>
      }
    >
      <div className="flex flex-col gap-4">
        <label htmlFor={`${id}-text`} className="text-md font-medium leading-md text-text-primary">
          Note Description
        </label>
        <Textarea id={`${id}-text`} value={text} onValueChange={setText} placeholder="Write a short note" maxLength={NOTE_MAX} rows={5} autoFocus />
        <span id={`${id}-held`} className="text-sm leading-sm text-text-secondary">
          {failed ? "This browser's storage is full, so the note wasn't saved." : empty ? "Write the note to add it." : `${text.length} of ${NOTE_MAX}`}
        </span>
      </div>
    </ModalFrame>
  );
}

// ── Refund Money? ────────────────────────────────────────────────────────────

export function RefundDialog({ x, onRefund, onClose }: { x: ShownTx; onRefund: (reasons: string[], other: string) => boolean; onClose: () => void }) {
  const list = REFUND_REASONS[x.source === "parts" ? "parts" : "subscription"];
  const [reasons, setReasons] = React.useState<string[]>([]);
  const [other, setOther] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const problem = refundProblemOf(reasons, other);
  const tick = (r: string, on: boolean) => setReasons((rs) => (on ? [...rs, r] : rs.filter((v) => v !== r)));
  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Refund Money?"
      description="Process this refund and record it in IDEEZA. Add a reason for the refund before confirming."
      icon={<IntentBadge tone="danger" icon={RotateLeft01Icon} />}
      size="sm"
      sheet
      footer={
        <Foot>
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            hierarchy="danger"
            size="md"
            className={cn(TAP, HELD)}
            aria-disabled={!!problem || undefined}
            aria-describedby={problem && tried ? `${id}-problem` : undefined}
            onClick={() => {
              setTried(true);
              if (problem) return;
              if (!onRefund(reasons, other)) setFailed(true);
            }}
          >
            Refund
          </Button>
        </Foot>
      }
    >
      <div className="flex flex-col gap-6">
        <p className="m-0 text-md leading-md text-text-secondary">{refundLineOf(x)}</p>
        <fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
          <legend className="sr-only">Reasons for the refund</legend>
          {list.map((r) => (
            <CheckRow key={r} checked={reasons.includes(r)} onChange={(on) => tick(r, on)} label={r} />
          ))}
        </fieldset>
        {reasons.includes(OTHER) && (
          <Textarea
            aria-label="The other reason, in your words"
            placeholder="Tell us the other reason"
            value={other}
            onValueChange={setOther}
            maxLength={OTHER_MAX}
            rows={3}
            invalid={tried && !other.trim()}
            autoFocus
          />
        )}
        {(failed || (tried && problem)) && (
          <span id={`${id}-problem`} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
            {failed ? "This browser's storage is full, so the refund wasn't made." : problem}
          </span>
        )}
      </div>
    </ModalFrame>
  );
}

// ── Every menu item, one way ─────────────────────────────────────────────────

type Open = { kind: "note" | "refund"; id: string };

/** Add Note, Download Invoice, Archive and Refund for any page (View Details is the page's own: it calls
 *  `onDetails`). Each change is said in a toast with Undo. A refund posts its Expense in the Journal and
 *  Undo takes both back. */
export function useTxActions({ rows, today, onDetails }: { rows: readonly ShownTx[] | null; today: DayKey | null; onDetails: (x: ShownTx) => void }) {
  const toast = usePostToast();
  const income = useIncome();
  const journal = useJournal();
  const [open, setOpen] = React.useState<Open | null>(null);
  // The row a dialog is for, as it is now (a note just saved shows at once): from the page's rows, or by
  // its id when it isn't among them (a details link outside the period, another buyer's history).
  const target = React.useMemo(() => {
    if (!open) return null;
    const listed = rows?.find((x) => x.id === open.id);
    if (listed) return listed;
    const found = today && income.store ? rowById(open.id, today) : null;
    return found && income.store ? shownOf(found, income.store) : null;
  }, [open, rows, today, income.store]);

  const act = React.useCallback(
    (x: ShownTx, a: TxAction) => {
      if (a === "details") return onDetails(x);
      if (a === "note" || a === "refund") return setOpen({ kind: a, id: x.id });
      if (a === "invoice") return saveFile(invoiceOf(x), "pdf", invoiceNameOf(x));
      const before = income.store;
      if (!before) return;
      const on = a === "archive";
      if (!income.update((s) => withArchived(s, x.id, on, Date.now()))) return toast("This browser's storage is full, so the change wasn't saved.");
      toast(on ? `${x.id} is archived. Find it under Activity Type: Archived.` : `${x.id} is back in the list.`, () => income.restore(before));
    },
    [income, onDetails, toast],
  );

  let dialogs: React.ReactNode = null;
  if (target && open?.kind === "note") {
    dialogs = (
      <NoteDialog
        key={target.id}
        x={target}
        onClose={() => setOpen(null)}
        onSave={(text) => {
          const before = income.store;
          if (!before || !income.update((s) => withNote(s, target.id, text, Date.now()))) return false;
          setOpen(null);
          toast(text.trim() ? (target.note ? "Note saved." : `Note added to ${target.id}.`) : "Note removed.", () => income.restore(before));
          return true;
        }}
      />
    );
  } else if (target && today && open?.kind === "refund") {
    dialogs = (
      <RefundDialog
        key={target.id}
        x={target}
        onClose={() => setOpen(null)}
        onRefund={(reasons, other) => {
          const before = income.store;
          const books = journal.store;
          if (!before || !books) return false;
          const at = Date.now();
          const entry = refundEntryOf(target, reasons, other, today, at);
          if (!journal.save(entry)) return false;
          if (!income.update((s) => withRefund(s, target.id, { reasons, other: other.trim(), at, entry: entry.id }))) {
            journal.remove(entry.id);
            return false;
          }
          setOpen(null);
          toast(`${centsWords(target.amount)} refunded to ${personOf(target.person).name}. The Journal records it as an Expense.`, () => {
            income.restore(before);
            journal.remove(entry.id);
          });
          return true;
        }}
      />
    );
  }
  return { act, dialogs };
}

// ── The details dialogs' shared look ─────────────────────────────────────────

/** An email that breaks only after its "@" ("tariq.mensah4388@" / "example.com"), never mid-word (the
 *  Service Providers list's own). */
export const EmailText = EmailWords;

/** One label → value row of the freelance kit's Facts. */
export type FactRow = [React.ReactNode, React.ReactNode];

// Written out whole (Tailwind only builds what it finds in the source). From a 720 px body: the first
// column keeps 16 px before the hairline, the middle 16 px on each side, the last 16 px after it; below,
// one column with a hairline above each one after the first.
const FACT_GRID: Record<2 | 3, string> = {
  2: "grid grid-cols-1 gap-6 [@container(min-width:720px)]:grid-cols-2 [@container(min-width:720px)]:gap-0",
  3: "grid grid-cols-1 gap-6 [@container(min-width:720px)]:grid-cols-3 [@container(min-width:720px)]:gap-0",
};
const FACT_COLUMN = "flex min-w-0 flex-col gap-6";
const FACT_FIRST = "[@container(min-width:720px)]:pr-8";
const FACT_RULED =
  "border-t border-solid border-border-subtle pt-6 [@container(min-width:720px)]:border-l [@container(min-width:720px)]:border-t-0 [@container(min-width:720px)]:pt-0";
const FACT_MIDDLE = "[@container(min-width:720px)]:px-8";
const FACT_LAST = "[@container(min-width:720px)]:pl-8";

/** A details dialog's facts: each column the freelance kit's Facts (label secondary on the left, value
 *  primary on the right), side by side from a 720 px dialog body with a hairline between, one column
 *  below it; `lead` (the person) on top of the first column. */
export function FactColumns({ lead, columns, label }: { lead?: React.ReactNode; columns: readonly (readonly FactRow[])[]; label: string }) {
  const n = columns.length >= 3 ? 3 : 2;
  return (
    <div role="group" aria-label={label} className="[container-type:inline-size]">
      <div className={FACT_GRID[n]}>
        {columns.map((rows, i) => (
          <div key={i} className={cn(FACT_COLUMN, i === 0 ? FACT_FIRST : FACT_RULED, i > 0 && (i === columns.length - 1 ? FACT_LAST : FACT_MIDDLE))}>
            {i === 0 && lead}
            <Facts rows={[...rows]} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** The person a payment is about, on top of the first column of facts. */
export function PersonLead({ person }: { person: Person }) {
  return <AvatarLabelGroup name={person.name} supporting={person.email} initials={person.initials} size="md" className="max-w-full" />;
}

/** A person as a fact's value: their name, their email under it (breaking only after its @). */
export function PersonWords({ name, email }: { name: string; email: string }) {
  return (
    <span className="flex flex-col items-end gap-1">
      <span>{name}</span>
      <span className="text-sm font-regular leading-sm text-text-tertiary">
        <EmailText email={email} />
      </span>
    </span>
  );
}

/** A note as a fact's value: its words, or a quiet "None". */
export function NoteWords({ note }: { note: string | null | undefined }) {
  if (!note) return <span className="font-regular text-text-tertiary">None</span>;
  return <span className="whitespace-pre-line break-words font-regular">{note}</span>;
}

/** The day a moment falls on, here. */
export const dayOfMs = (ms: number): DayKey => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** "Refunded" → its day and why, once refunded here; nothing otherwise. */
export function refundFactsOf(x: ShownTx): FactRow[] {
  if (!x.refund) return [];
  return [
    [
      "Refunded",
      <span key="r" className="font-regular">
        {`${dateWords(dayOfMs(x.refund.at))}: ${refundReasonsWords(x.refund.reasons, x.refund.other)}`}
      </span>,
    ],
  ];
}

/** A section of a details dialog: its heading with a one-line count under it on the left and its download
 *  menu at the end of the heading row; `ruled` draws the hairline above every section after the first. */
export function DetailsSection({
  title,
  line,
  action,
  ruled = false,
  children,
}: {
  title: string;
  line?: React.ReactNode;
  action?: React.ReactNode;
  ruled?: boolean;
  children?: React.ReactNode;
}) {
  const id = React.useId();
  return (
    <section aria-labelledby={id} className={cn("flex flex-col gap-6", ruled && "border-t border-solid border-border-subtle pt-10")}>
      <div className="flex items-center justify-between gap-6">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 id={id} className="m-0 text-lg font-semibold leading-lg text-text-primary">
            {title}
          </h3>
          {line && <p className="m-0 text-sm leading-sm text-text-secondary">{line}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A history row's id, with "This payment" (or `word`) under the one the dialog opened on. */
export function TxIdCell({ id, current, word = "This payment" }: { id: string; current: boolean; word?: string }) {
  return (
    <span className="flex flex-col gap-1">
      <span className="whitespace-nowrap tabular-nums text-text-primary">{id}</span>
      {current && <span className="text-sm leading-sm text-text-tertiary">{word}</span>}
    </span>
  );
}

/** A history row's invoice: the DS tooltip "Download Invoice" on hover or focus; greyed with its reason
 *  when there is none (a failed payment). */
export function InvoiceButton({ x, page }: { x: ShownTx; page: IncomePage }) {
  const held = menuOf(x, page).find((m) => m.action === "invoice")?.held ?? null;
  const { setAnchor, show, hide, node } = useHoverTip(held ?? "Download Invoice");
  return (
    <>
      <IconButton
        ref={setAnchor}
        hierarchy="ghost"
        size="sm"
        icon={<Icon icon={Download04Icon} size={16} />}
        aria-label={held ? `Download Invoice for ${x.id}: ${held}` : `Download Invoice for ${x.id}`}
        aria-disabled={held ? true : undefined}
        onPointerEnter={show}
        onPointerLeave={() => hide()}
        onFocus={show}
        onBlur={() => hide(true)}
        onClick={() => {
          if (!held) saveFile(invoiceOf(x), "pdf", invoiceNameOf(x));
        }}
        className={cn(
          "relative z-sticky text-[color:var(--color-icon-default)] max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]",
          HELD,
        )}
      />
      {node}
    </>
  );
}

type MenuEntry = ReturnType<typeof menuOf>[number];

/** A details dialog's foot: the page's menu items other than View Details, as quiet buttons on the right,
 *  each greyed with its reason (in the DS tooltip and for screen readers) when it can't be used. */
export function DetailsFoot({ items, onPress }: { items: readonly MenuEntry[]; onPress: (m: MenuEntry) => void }) {
  const shown = items.filter((m) => m.action !== "details");
  if (!shown.length) return null;
  return (
    <Foot>
      {shown.map((m) => (
        <FootButton key={m.action} label={m.label} held={m.held} onPress={() => onPress(m)} />
      ))}
    </Foot>
  );
}

function FootButton({ label, held, onPress }: { label: string; held: string | null; onPress: () => void }) {
  const { setAnchor, show, hide, node } = useHoverTip(held ?? "", "center", { wrap: true });
  return (
    <>
      <span ref={setAnchor} className="inline-flex" onPointerEnter={held ? show : undefined} onPointerLeave={held ? () => hide() : undefined}>
        <Button
          type="button"
          hierarchy="secondary"
          size="md"
          className={cn(TAP, HELD)}
          aria-disabled={held ? true : undefined}
          onFocus={held ? show : undefined}
          onBlur={held ? () => hide(true) : undefined}
          onClick={() => {
            if (!held) onPress();
          }}
        >
          {label}
          {held && <span className="sr-only">{`: ${held}`}</span>}
        </Button>
      </span>
      {held && node}
    </>
  );
}

// ── Details, opened from the address ─────────────────────────────────────────

/** What every details dialog is given (subscription-details.tsx, credit-details.tsx, part-details.tsx,
 *  provider-details.tsx, market-details.tsx; tx-details.tsx picks one by the row's source). */
export type DetailsProps<S extends IncomeSource = IncomeSource> = {
  x: Extract<ShownTx, { source: S }>;
  today: DayKey;
  /** The page it opened on: its menu items in the dialog follow that page's menu. */
  page: IncomePage;
  onClose: () => void;
  /** A menu item done from inside the dialog (Add Note, Download Invoice, Refund…). */
  onAction: (a: TxAction) => void;
  /** Another dialog (Add Note, Refund) is open over it: pass to ModalFrame's `covered` so its focus trap
   *  and Escape wait. */
  covered?: boolean;
};

/** ?tx=<id> opens a row's details on any Income Sources page (Back closes it); closing goes back when this
 *  page opened it, else drops it in place. The row is found by its id, so a link to one outside the
 *  page's period still opens it. */
export function useTxInAddress(store: IncomeStore | null, today: DayKey | null) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const id = search.get("tx");
  const [seenWithout, setSeenWithout] = React.useState(!id);
  if (!id && !seenWithout) setSeenWithout(true);
  const openedHere = !!id && seenWithout;
  const hrefWith = React.useCallback(
    (txId: string | null) => {
      const sp = new URLSearchParams(search.toString());
      if (txId) sp.set("tx", txId);
      else sp.delete("tx");
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, search],
  );
  const row = React.useMemo(() => {
    if (!id || !today || !store) return null;
    const x = rowById(id, today);
    return x ? shownOf(x, store) : null;
  }, [id, today, store]);
  return {
    id,
    /** The row the address names, with the admin's record on it; null when there is none (or it's unknown). */
    row,
    hrefWith,
    open: (txId: string) => router.push(hrefWith(txId), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith(null), { scroll: false })),
  };
}
