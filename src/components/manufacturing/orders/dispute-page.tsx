"use client";

// The Dispute Center (plan H05, H06, V3D02, F36): opened from Manage Dispute on a Disputed order.
// In the app's own shell, with the order's own parties, dates, reason and amount (F36):
// - "Dispute Center Case ID#567648" and its status, Pending while IDEEZA decides (D12: the
//   decision isn't simulated);
// - the thread: each message's person and role (you, the manufacturer's contact, IDEEZA), date,
//   text and files; the case's reason heads the opening message;
// - the reply: Describe + Attachment (jpg, png, csv, docx) with an add slot, Cancel · Submit, and
//   "IDEEZA answers within 7 business days.";
// - the case facts: the order, the manufacturer, Dispute ID, Date & Time, Dispute Reason, Dispute
//   Amount, and every file of the thread as a tile that previews (pictures) and downloads.
// The facts rail goes under the thread below 1024 px.

import * as React from "react";
import Link from "next/link";
import { Add01Icon, Attachment01Icon, Cancel01Icon, Download04Icon, File02Icon, PackageSearchIcon, ViewIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { useMe } from "@/components/dashboard/sidebar-account";
import { IdeezaLogo } from "@/components/brand/ideeza-logo";
import { Avatar, Badge, Button, ModalFrame, PageHeader, StateCard, Textarea, WITH_RAIL, buttonVariants, linkVariants } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { DISPUTE_ANSWER_LINE, DISPUTE_FILES_MAX, DISPUTE_FILE_TYPES } from "@/lib/manufacturing/catalog";
import { manufacturerOf, type Manufacturer } from "@/lib/manufacturing/manufacturers";
import { dateTimeText, sizeText, usd } from "@/lib/manufacturing/money";
import { caseNumberOf, disputeFilesOf, extOf, isImageFile, type DisputeFileView } from "@/lib/manufacturing/orders-view";
import { hubHref, orderHref } from "@/lib/manufacturing/routes";
import { disputeReplyProblem, orderOf, replyDispute, type DisputeFile } from "@/lib/manufacturing/rules";
import { changeManufacturing, useManufacturing } from "@/lib/manufacturing/store";
import type { DisputeMessage, Order } from "@/lib/manufacturing/types";
import { cn } from "@/lib/utils";
import { ManufacturingFrame } from "../manufacturing-frame";
import { MfrAvatar, SampleTag } from "../kit";
import { DISPUTE_ACCEPT, disputeFileOf } from "./dispute-files";

const TAP = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const CARD = "flex min-w-0 flex-col gap-8 rounded-xl border border-solid border-border bg-bg-surface px-8 py-8 [@container(min-width:720px)]:px-10";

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
        breadcrumb={<Breadcrumb trail={[{ label: "Manufacturing", href: hubHref("active") }, { label: "Dispute Details" }]} />}
        title={`Dispute Center Case ID#${num}`}
        meta={<Badge tone="warning">Pending</Badge>}
      />
      <div className={WITH_RAIL}>
        <section aria-label="Dispute thread" className={CARD}>
          <ol className="m-0 flex flex-col p-0">
            {dispute.messages.map((msg, i) => (
              <li key={msg.id} className="flex flex-col gap-4 border-b border-solid border-border py-8 first:pt-0">
                <Author message={msg} m={m} />
                {i === 0 && <h2 className="m-0 text-lg font-semibold leading-lg text-text-primary">{dispute.reason}</h2>}
                <p className="m-0 whitespace-pre-line text-md leading-md text-text-primary [overflow-wrap:anywhere]">{msg.text}</p>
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
          <Reply order={order} />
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

/** Who wrote a message: you, the manufacturer's contact, or IDEEZA — with the date. */
function Author({ message, m }: { message: DisputeMessage; m: Manufacturer | null }) {
  const me = useMe();
  const who =
    message.author === "you"
      ? { avatar: <Avatar initials={me.initials} src={me.photo} size="md" />, name: `${me.name} (You)` }
      : message.author === "manufacturer"
        ? { avatar: m ? <Avatar initials={m.initials} color={m.tone} size="md" /> : <Avatar initials="M" size="md" />, name: m ? `${m.contact} (${m.name})` : "The manufacturer" }
        : {
            avatar: (
              <span aria-hidden className="inline-flex size-[40px] shrink-0 items-center justify-center rounded-full border border-solid border-border bg-bg-surface">
                <IdeezaLogo mark decorative height={20} />
              </span>
            ),
            name: "IDEEZA",
          };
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
    <div className="flex w-[88px] flex-col gap-2">
      <div className="relative size-[88px] overflow-hidden rounded-lg border border-solid border-border bg-bg-subtle">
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
          <span className="absolute bottom-[4px] right-[4px] flex gap-1">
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

function Reply({ order }: { order: Order }) {
  const toast = usePostToast();
  const [text, setText] = React.useState("");
  const [picked, setPicked] = React.useState<DisputeFile[]>([]);
  const [tried, setTried] = React.useState(false);
  const [refused, setRefused] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const problem = disputeReplyProblem(text, picked);
  const shown = refused ?? (tried ? problem : null);
  const textId = React.useId();
  const typesId = React.useId();
  const errorId = React.useId();

  const add = async (list: FileList | null) => {
    if (!list?.length) return;
    setBusy(true);
    setRefused(null);
    const room = Math.max(0, DISPUTE_FILES_MAX - picked.length);
    const read = await Promise.all(Array.from(list).slice(0, room).map(disputeFileOf));
    setBusy(false);
    const bad = read.find((r): r is string => typeof r === "string");
    if (bad) setRefused(bad);
    else if (list.length > room) setRefused(`Up to ${DISPUTE_FILES_MAX} files.`);
    setPicked((p) => [...p, ...read.filter((r): r is DisputeFile => typeof r !== "string")]);
    if (inputRef.current) inputRef.current.value = "";
  };

  const clear = () => {
    setText("");
    setPicked([]);
    setTried(false);
    setRefused(null);
  };

  const submit = () => {
    setTried(true);
    setRefused(null);
    if (problem) return;
    const r = changeManufacturing((d) => replyDispute(d, order.id, text, picked, Date.now()));
    if (!r.ok) {
      setRefused(r.reason);
      return;
    }
    clear();
    toast("Reply sent to the Dispute Center");
  };

  return (
    <form
      aria-label="Reply"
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
        <Textarea id={textId} rows={5} maxLength={4000} placeholder="Write here" value={text} onValueChange={setText} />
      </div>
      <div className="flex flex-col gap-4">
        <p id={typesId} className="m-0 flex flex-wrap items-baseline gap-x-3 text-md font-semibold leading-md text-text-primary">
          Attachment <span className="text-sm font-regular leading-sm text-text-secondary">{`(File type: ${DISPUTE_FILE_TYPES.join(", ")})`}</span>
        </p>
        <ul role="list" aria-labelledby={typesId} className="m-0 flex flex-wrap gap-4 p-0">
          {picked.map((f, i) => (
            <li key={`${f.name}-${i}`} className="relative">
              <span className="flex size-[96px] flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border border-solid border-border bg-bg-subtle px-2 text-center">
                {f.url && isImageFile(f) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={f.url} alt="" className="size-full object-cover" />
                ) : (
                  <>
                    <span aria-hidden className="text-text-secondary">
                      <Icon icon={File02Icon} size={20} />
                    </span>
                    <span className="line-clamp-2 break-all text-xs leading-xs text-text-primary">{f.name}</span>
                  </>
                )}
              </span>
              <button
                type="button"
                aria-label={`Remove ${f.name}`}
                onClick={() => setPicked((p) => p.filter((_, j) => j !== i))}
                className="absolute -right-[6px] -top-[6px] inline-flex size-[24px] items-center justify-center rounded-full border border-solid border-border bg-bg-surface text-text-secondary shadow-1 outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus"
              >
                <Icon icon={Cancel01Icon} size={12} />
              </button>
            </li>
          ))}
          {picked.length < DISPUTE_FILES_MAX && (
            <li>
              <button
                type="button"
                disabled={busy}
                onClick={() => inputRef.current?.click()}
                className="flex size-[96px] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border-strong bg-bg-subtle text-text-secondary outline-none transition-colors duration-fast hover:border-border-brand hover:text-text-brand focus-visible:ring-2 focus-visible:ring-border-focus disabled:cursor-wait"
              >
                <Icon icon={Add01Icon} size={20} />
                <span className="text-xs leading-xs">{busy ? "Adding…" : "Add file"}</span>
              </button>
            </li>
          )}
        </ul>
        <input ref={inputRef} type="file" multiple accept={DISPUTE_ACCEPT} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => void add(e.target.files)} />
      </div>
      {shown && (
        <p id={errorId} role="alert" className="m-0 text-md leading-md text-text-error">
          {shown}
        </p>
      )}
      <div className="grid grid-cols-2 gap-6">
        <Button type="button" hierarchy="secondary" size="lg" className={cn("w-full", TAP)} onClick={clear}>
          Cancel
        </Button>
        <Button
          type="submit"
          hierarchy="primary"
          size="lg"
          aria-disabled={!!problem || undefined}
          aria-describedby={shown ? errorId : undefined}
          className={cn("w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-60", TAP)}
        >
          Submit
        </Button>
      </div>
      <p className="m-0 text-sm leading-sm text-text-secondary">{DISPUTE_ANSWER_LINE}</p>
    </form>
  );
}
