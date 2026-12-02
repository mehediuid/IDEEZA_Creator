"use client";

// The Dispute Center (plan H05, H06, V3D02, F36): opened from Manage Dispute on a Disputed order.
// In the app's own shell, with the order's own parties, dates, reason and amount (F36):
// - "Dispute Center Case ID#567648" and its status, Pending while IDEEZA decides (D12: the
//   decision isn't simulated);
// - the thread, as the Figma's Dispute Details runs it and the owner set it (2026-11-30,
//   lib/manufacturing/dispute.ts): your claim opens it with the case's reason as its heading;
//   IDEEZA's case manager (Domale Bell) writes to you both with the rules; the manufacturer agrees
//   or disagrees with its side; IDEEZA asks you "do you agree?"; you agree (the case closes) or
//   disagree with your words and evidence, and IDEEZA takes it back — at most DISPUTE_ROUNDS
//   rounds, then the lawyer's fee to share: both agree → an international court, either says no →
//   dismissed. Each message has its person and role, date, words, list, files and, when it is an
//   answer, Agreed / Disagreed;
// - your turn under the thread: Agree (asks first) · Disagree (Describe + Attachment, jpg, png,
//   csv, docx, shared with Request Refund, Cancel · Submit); the lawyer's fee: Agree · Don't agree
//   (each asks first); otherwise who it waits for, or how the case ended; breadcrumb Active
//   Orders › ORD-… › Dispute;
// - the case facts: the order, the manufacturer, Dispute ID, Date & Time, Dispute Reason, Dispute
//   Amount, Round n of 3, where it stands, and every file of the thread as a tile that previews
//   (pictures) and downloads.
// The facts rail goes under the thread below 1024 px.

import * as React from "react";
import Link from "next/link";
import { Attachment01Icon, Download04Icon, File02Icon, PackageSearchIcon, ViewIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { useMe } from "@/components/dashboard/sidebar-account";
import { Avatar, Badge, Button, ConfirmDialog, ModalFrame, PageHeader, StateCard, Textarea, WITH_RAIL, buttonVariants, linkVariants, type BadgeTone } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { DISPUTE_ROUNDS, MEDIATOR, disputeStateWordsOf, fillYou, isClosed, roundOf, stageOf } from "@/lib/manufacturing/dispute";
import { manufacturerOf, type Manufacturer } from "@/lib/manufacturing/manufacturers";
import { dateTimeText, sizeText, usd } from "@/lib/manufacturing/money";
import { caseNumberOf, disputeFilesOf, extOf, isImageFile, type DisputeFileView } from "@/lib/manufacturing/orders-view";
import { hubHref, orderHref } from "@/lib/manufacturing/routes";
import { answerDispute, answerLawyer, disputeReplyProblem, orderOf, type DisputeFile } from "@/lib/manufacturing/rules";
import { changeManufacturing, useManufacturing } from "@/lib/manufacturing/store";
import type { DisputeMessage, Order } from "@/lib/manufacturing/types";
import { cn } from "@/lib/utils";
import { ManufacturingFrame } from "../manufacturing-frame";
import { MfrAvatar, SampleTag, mfrFillOf } from "../kit";
import { AttachmentField } from "./attachment-field";

const TAP = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const CARD = "flex min-w-0 flex-col gap-8 rounded-xl border border-solid border-border bg-bg-surface px-8 py-8 [@container(min-width:720px)]:px-10";

/** Your first name, or null when the account has none (useMe then says "You"). */
function useFirstName(): string | null {
  const me = useMe();
  return me.name === "You" ? null : me.name.split(" ")[0] || null;
}

/** A message's words with your first name where the case names you. */
function MessageBody({ msg }: { msg: DisputeMessage }) {
  const first = useFirstName();
  const fill = (t: string) => fillYou(t, first);
  return (
    <>
      <p className="m-0 whitespace-pre-line text-md leading-md text-text-primary [overflow-wrap:anywhere]">{fill(msg.text)}</p>
      {msg.points?.length ? (
        <ul className="m-0 flex list-disc flex-col gap-2 pl-8 text-md leading-md text-text-primary">
          {msg.points.map((x, i) => (
            <li key={i}>{fill(x)}</li>
          ))}
        </ul>
      ) : null}
      {msg.outro && <p className="m-0 whitespace-pre-line text-md leading-md text-text-primary [overflow-wrap:anywhere]">{fill(msg.outro)}</p>}
    </>
  );
}

export function DisputePage({ orderId }: { orderId: string }) {
  return (
    <ManufacturingFrame>
      <DisputeBody orderId={orderId} />
    </ManufacturingFrame>
  );
}

function DisputeBody({ orderId }: { orderId: string }) {
  const { data } = useManufacturing();
  const order = orderOf(data, orderId);
  if (!order?.dispute) {
    return (
      <div className="flex justify-center pt-12">
        <StateCard
          tone="empty"
          titleAs="h1"
          icon={<Icon icon={PackageSearchIcon} size={32} />}
          title={order ? "This order has no dispute" : "This order isn't here"}
          body={order ? "A dispute opens when a refund request isn't agreed." : "It may have been made in another browser, or with another account."}
          action={
            <Link href={order ? orderHref(order.id) : hubHref("active")} className={buttonVariants({ hierarchy: "primary", size: "md", className: TAP })}>
              {order ? "Go to the order" : "Go to Manufacturing"}
            </Link>
          }
        />
      </div>
    );
  }
  return <DisputeView order={order} dispute={order.dispute} />;
}

type Preview = DisputeFileView | null;

function DisputeView({ order, dispute }: { order: Order; dispute: NonNullable<Order["dispute"]> }) {
  const m = manufacturerOf(order.manufacturerId);
  const files = disputeFilesOf(dispute.messages);
  const [preview, setPreview] = React.useState<Preview>(null);
  const num = caseNumberOf(dispute.caseId);
  return (
    <>
      <PageHeader
        breadcrumb={<Breadcrumb trail={[{ label: "Active Orders", href: hubHref("active") }, { label: order.id, href: orderHref(order.id) }, { label: "Dispute" }]} />}
        title={`Dispute Center Case ID#${num}`}
        meta={<Badge tone={STAGE_TONE[stageOf(dispute)]}>{disputeStateWordsOf(dispute, m)}</Badge>}
      />
      <div className={WITH_RAIL}>
        <section aria-label="Dispute thread" className={CARD}>
          <ol className="m-0 flex flex-col p-0">
            {dispute.messages.map((msg, i) => (
              <li key={msg.id} className="flex flex-col gap-4 border-b border-solid border-border py-8 first:pt-0">
                <Author message={msg} m={m} />
                {msg.decision && (
                  <span className="-mt-2 flex">
                    <Badge tone={msg.decision === "agree" ? "success" : "error"}>{msg.decision === "agree" ? "Agreed" : "Disagreed"}</Badge>
                  </span>
                )}
                {i === 0 && <h2 className="m-0 text-lg font-semibold leading-lg text-text-primary">{dispute.reason}</h2>}
                <MessageBody msg={msg} />
                {msg.files.length > 0 && (
                  <ul role="list" aria-label="Files" className="m-0 flex flex-wrap gap-x-8 gap-y-2 p-0">
                    {msg.files.map((f, j) => (
                      <li key={j}>
                        <FileLink file={files.find((x) => x.key === `${msg.id}:${j}`)!} onPreview={setPreview} />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
          <Turn order={order} m={m} />
        </section>

        <aside aria-label="Case facts" className={cn(CARD, "gap-10")}>
          <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-5">
            <Fact label="Order">
              <Link href={orderHref(order.id)} className={linkVariants()}>
                {`${order.id} · ${order.projectName}`}
              </Link>
            </Fact>
            {m && (
              <Fact label="Manufacturer">
                <span className="flex flex-col items-start gap-2">
                  <MfrAvatar m={m} size="xs" meta={false} />
                  <SampleTag />
                </span>
              </Fact>
            )}
            <Fact label="Dispute ID">{`ID#${num}`}</Fact>
            <Fact label="Date & Time">{dateTimeText(dispute.openedAt)}</Fact>
            <Fact label="Dispute Reason">{dispute.reason}</Fact>
            <Fact label="Dispute Amount">{usd(dispute.cents)}</Fact>
            <Fact label="Round">{`${Math.min(roundOf(dispute), DISPUTE_ROUNDS)} of ${DISPUTE_ROUNDS}`}</Fact>
            <Fact label="Where it stands">{disputeStateWordsOf(dispute, m)}</Fact>
          </dl>
          <section aria-labelledby="case-files-h" className="flex flex-col gap-6 rounded-lg border border-solid border-border px-6 py-6">
            <h2 id="case-files-h" className="m-0 text-md font-semibold leading-md text-text-primary">
              Attachment
            </h2>
            {files.length ? (
              <ul role="list" className="m-0 flex flex-wrap gap-4 p-0">
                {files.map((f) => (
                  <li key={f.key}>
                    <FileTile file={f} onPreview={setPreview} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-sm leading-sm text-text-secondary">No files yet.</p>
            )}
          </section>
        </aside>
      </div>

      <ModalFrame open={!!preview?.url} onClose={() => setPreview(null)} size="md" sheet title={preview?.name ?? ""}>
        {preview?.url && (
          <div className="flex flex-col gap-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview.url} alt={preview.name} className="max-h-[70vh] w-full rounded-lg object-contain" />
            <a href={preview.url} download={preview.name} className={buttonVariants({ hierarchy: "secondary", size: "md", className: cn("w-fit", TAP) })}>
              <Icon icon={Download04Icon} size={16} />
              Download
            </a>
          </div>
        )}
      </ModalFrame>
    </>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-sm leading-md text-text-secondary">{label}</dt>
      <dd className="m-0 min-w-0 text-md leading-md text-text-primary [overflow-wrap:anywhere]">{children}</dd>
    </>
  );
}

/** Who wrote a message: you, the manufacturer's contact, or IDEEZA's case manager — with the date. */
function Author({ message, m }: { message: DisputeMessage; m: Manufacturer | null }) {
  const me = useMe();
  const who =
    message.author === "you"
      ? { avatar: <Avatar initials={me.initials} src={me.photo} size="md" />, name: me.name === "You" ? "You" : `${me.name} (You)` }
      : message.author === "manufacturer"
        ? { avatar: m ? <Avatar initials={m.initials} color={mfrFillOf(m.tone)} size="md" /> : <Avatar initials="M" size="md" />, name: m ? `${m.contact} (${m.name})` : "The manufacturer" }
        : { avatar: <Avatar initials={MEDIATOR.initials} size="md" />, name: `${MEDIATOR.name} (IDEEZA)` };
  return (
    <div className="flex items-center gap-5">
      {who.avatar}
      <div className="flex min-w-0 flex-col">
        <span className="text-md font-semibold leading-md text-text-primary [overflow-wrap:anywhere]">{who.name}</span>
        <time dateTime={new Date(message.at).toISOString()} className="text-sm leading-sm text-text-secondary">
          {dateTimeText(message.at)}
        </time>
      </div>
    </div>
  );
}

/** A file in a message: a link that previews a picture or downloads the file. */
function FileLink({ file, onPreview }: { file: DisputeFileView; onPreview: (f: DisputeFileView) => void }) {
  const cls = cn(linkVariants(), "min-h-[24px]", TAP);
  const body = (
    <>
      <Icon icon={Attachment01Icon} size={16} />
      <span className="[overflow-wrap:anywhere]">{file.name}</span>
    </>
  );
  if (file.url && isImageFile(file))
    return (
      <button type="button" onClick={() => onPreview(file)} className={cls}>
        {body}
      </button>
    );
  if (file.url)
    return (
      <a href={file.url} download={file.name} className={cls}>
        {body}
      </a>
    );
  return (
    <span className="inline-flex items-center gap-2 text-md leading-md text-text-secondary">
      <Icon icon={Attachment01Icon} size={16} />
      {`${file.name} · ${sizeText(file.size)}`}
    </span>
  );
}

const TILE_BTN =
  "inline-flex size-[28px] items-center justify-center rounded-md bg-bg-surface text-text-primary shadow-1 outline-none hover:text-text-brand focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:size-[var(--touch-min)]";

/** A case file's tile: a picture's thumbnail, else its kind; preview (pictures) and download. */
function FileTile({ file, onPreview }: { file: DisputeFileView; onPreview: (f: DisputeFileView) => void }) {
  const image = !!file.url && isImageFile(file);
  return (
    <div className="flex w-[80px] flex-col gap-2">
      <div className="relative size-[80px] overflow-hidden rounded-lg border border-solid border-border bg-bg-subtle">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={file.url} alt="" className="size-full object-cover" />
        ) : (
          <span className="flex size-full flex-col items-center justify-center gap-1 text-text-secondary">
            <Icon icon={File02Icon} size={22} />
            <Badge tone="brand">{extOf(file.name)}</Badge>
          </span>
        )}
        {file.url && (
          <span className="absolute bottom-2 right-2 flex gap-1">
            {image && (
              <button type="button" aria-label={`Preview ${file.name}`} onClick={() => onPreview(file)} className={TILE_BTN}>
                <Icon icon={ViewIcon} size={14} />
              </button>
            )}
            <a href={file.url} download={file.name} aria-label={`Download ${file.name}`} className={TILE_BTN}>
              <Icon icon={Download04Icon} size={14} />
            </a>
          </span>
        )}
      </div>
      <span title={file.name} className="truncate text-xs leading-xs text-text-secondary">
        {file.name}
      </span>
    </div>
  );
}

// ─────────────────────────── the reply (H05) ───────────────────────────

const STAGE_TONE: Record<ReturnType<typeof stageOf>, BadgeTone> = {
  respondent: "warning",
  you: "brand",
  lawyer: "warning",
  resolved: "success",
  court: "info",
  dismissed: "neutral",
};

/** A quiet line under the thread: who it waits for, or how the case ended. */
function TurnNote({ children }: { children: React.ReactNode }) {
  return <p className="m-0 rounded-lg bg-bg-subtle px-6 py-5 text-md leading-md text-text-secondary">{children}</p>;
}

/**
 * Your turn under the thread (owner 2026-11-30, dispute.ts): when IDEEZA has asked you, Agree (asks
 * first: the case closes, no refund) or Disagree (your words and evidence, Cancel · Submit); at the
 * lawyer's fee, Agree · Don't agree (each asks first). Otherwise who it waits for, or the ending.
 */
function Turn({ order, m }: { order: Order; m: Manufacturer | null }) {
  const toast = usePostToast();
  const [writing, setWriting] = React.useState(false);
  const [confirm, setConfirm] = React.useState<null | "agree" | "lawyer-yes" | "lawyer-no">(null);
  const d = order.dispute!;
  const stage = stageOf(d);
  const contact = m?.contact.split(" ")[0] ?? "the manufacturer";
  const name = m?.name ?? "the manufacturer";
  const run = (fn: () => { ok: boolean; reason?: string }, done: string) => {
    const r = fn();
    toast(r.ok ? done : (r.reason ?? "That didn't go through."));
    return r.ok;
  };

  if (isClosed(d)) return <TurnNote>This case is closed: {disputeStateWordsOf(d, m).toLowerCase()}.</TurnNote>;
  if (stage === "respondent") return <TurnNote>Waiting for {contact} to agree or disagree. Round {roundOf(d)} of {DISPUTE_ROUNDS}.</TurnNote>;
  if (stage === "lawyer") {
    const fee = d.lawyer?.feeCents ?? 0;
    if (d.lawyer?.you) return <TurnNote>You answered. Waiting for {contact} on the lawyer&apos;s fee.</TurnNote>;
    return (
      <section aria-labelledby="lawyer-h" className="flex flex-col gap-6">
        <h2 id="lawyer-h" className="m-0 text-lg font-semibold leading-lg text-text-primary">
          Share the lawyer&apos;s fee?
        </h2>
        <p className="m-0 text-md leading-md text-text-secondary">
          {usd(fee)} in all, {usd(fee / 2)} for you. If you both agree, the case goes to an international court. If either of you says no, the dispute is dismissed: no refund, and the payment goes to {name}.
        </p>
        <div className="grid grid-cols-2 gap-6">
          <Button type="button" hierarchy="secondary" size="lg" className={cn("w-full", TAP)} onClick={() => setConfirm("lawyer-no")}>
            Don&apos;t agree
          </Button>
          <Button type="button" hierarchy="primary" size="lg" className={cn("w-full", TAP)} onClick={() => setConfirm("lawyer-yes")}>
            Agree to share
          </Button>
        </div>
        <ConfirmDialog
          open={confirm === "lawyer-yes" || confirm === "lawyer-no"}
          title={confirm === "lawyer-yes" ? "Agree to share the lawyer's fee?" : "Say no to the lawyer?"}
          tone={confirm === "lawyer-yes" ? "primary" : "danger"}
          confirmLabel={confirm === "lawyer-yes" ? "Agree to share" : "Don't agree"}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            const yes = confirm === "lawyer-yes";
            setConfirm(null);
            run(() => changeManufacturing((x) => answerLawyer(x, order.id, yes, Date.now())), yes ? "You agreed to share the lawyer's fee" : "You said no to the lawyer");
          }}
        >
          {confirm === "lawyer-yes"
            ? `You pay ${usd(fee / 2)} once ${name} agrees too, and the case goes to an international court.`
            : `The dispute is dismissed: no refund, and the payment goes to ${name}. You can't undo this.`}
        </ConfirmDialog>
      </section>
    );
  }
  // Your turn: agree or disagree with the manufacturer's answer.
  return (
    <section aria-labelledby="turn-h" className="flex flex-col gap-6">
      <h2 id="turn-h" className="m-0 text-lg font-semibold leading-lg text-text-primary">
        Do you agree with {contact}&apos;s answer?
      </h2>
      {writing ? (
        <DisagreeForm
          order={order}
          onCancel={() => setWriting(false)}
          onSent={(sent) => {
            if (sent) setWriting(false);
          }}
        />
      ) : (
        <div className="grid grid-cols-2 gap-6">
          <Button type="button" hierarchy="secondary" size="lg" className={cn("w-full", TAP)} onClick={() => setConfirm("agree")}>
            Agree
          </Button>
          <Button type="button" hierarchy="secondary" size="lg" className={cn("w-full", TAP)} onClick={() => setWriting(true)}>
            Disagree
          </Button>
        </div>
      )}
      <p className="m-0 text-sm leading-sm text-text-secondary">Round {roundOf(d)} of {DISPUTE_ROUNDS}. IDEEZA holds {usd(d.cents)} until the case ends.</p>
      <ConfirmDialog
        open={confirm === "agree"}
        title="Agree and close the case?"
        confirmLabel="Agree"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          run(() => changeManufacturing((x) => answerDispute(x, order.id, { decision: "agree", text: "", files: [] }, Date.now())), "You agreed. The case is closed");
        }}
      >
        {`The case closes: no refund, and the ${usd(d.cents)} goes to ${name}. You can't undo this.`}
      </ConfirmDialog>
    </section>
  );
}

/** Disagree: your words and evidence (Describe + Attachment), Cancel · Submit. */
function DisagreeForm({ order, onCancel, onSent }: { order: Order; onCancel: () => void; onSent: (sent: boolean) => void }) {
  const toast = usePostToast();
  const [text, setText] = React.useState("");
  const [picked, setPicked] = React.useState<DisputeFile[]>([]);
  const [tried, setTried] = React.useState(false);
  const [refused, setRefused] = React.useState<string | null>(null);
  const problem = disputeReplyProblem(text, picked);
  const shown = refused ?? (tried ? problem : null);
  const textId = React.useId();
  const errorId = React.useId();

  const submit = () => {
    setTried(true);
    setRefused(null);
    if (problem) return;
    const r = changeManufacturing((d) => answerDispute(d, order.id, { decision: "disagree", text, files: picked }, Date.now()));
    if (!r.ok) {
      setRefused(r.reason);
      onSent(false);
      return;
    }
    toast("Sent. IDEEZA takes it to the manufacturer");
    onSent(true);
  };

  return (
    <form
      aria-label="Disagree"
      className="flex flex-col gap-8"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="flex flex-col gap-2">
        <label htmlFor={textId} className="w-fit text-md font-semibold leading-md text-text-primary">
          Describe
        </label>
        <Textarea id={textId} rows={5} maxLength={4000} placeholder="Why don't you agree? Add your evidence below." value={text} onValueChange={setText} />
      </div>
      <AttachmentField files={picked} onFiles={setPicked} onProblem={setRefused} />
      {shown && (
        <p id={errorId} role="alert" className="m-0 text-md leading-md text-text-error">
          {shown}
        </p>
      )}
      <div className="grid grid-cols-2 gap-6">
        <Button type="button" hierarchy="secondary" size="lg" className={cn("w-full", TAP)} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          hierarchy="primary"
          size="lg"
          aria-disabled={!!problem || undefined}
          aria-describedby={shown ? errorId : undefined}
          className={cn("w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]", TAP)}
        >
          Submit
        </Button>
      </div>
    </form>
  );
}
