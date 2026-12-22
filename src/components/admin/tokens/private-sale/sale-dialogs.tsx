"use client";

// Tokens › Private Sale's Approve Token (Figma 186:35413 empty, 186:35544 typed) and Private Sale Details
// (6426:389953), in the panel's dialog parts.
// - Approve Token releases tokens to the buyer's wallet: the amount (all that remains, or a part) and the
//   Figma's "Available Token" line, which is the Private Sale share of the supply not yet promised to a
//   sale. Under the field: how many are left to release to this buyer, the most it takes. It acts on the
//   chain, so it sends from the connected wallet (the popups' Wallet Address row); without one, Approve
//   connects first and then goes ahead.
// - Private Sale Details: the Figma's rows in its order (Name, Email, Phone Number, Token Number, Remaining
//   Tokens, Investment, Wallet Address, Status), then what the Figma's form collects but never shows: the
//   coin paid in, the agreement (Attachment) and every release (when, how many, its transaction, copyable;
//   never a link to a block explorer). An investor from Investor › Contact links to their contact.

import * as React from "react";
import Link from "next/link";
import { Download04Icon, File02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, ModalFrame, TextInput } from "@/components/ideeza";
import { Facts } from "@/components/freelance/kit";
import { Field } from "@/components/projects/details/contributors/parts";
import { coinNameOf, remainingOf, type PrivateSale } from "@/lib/admin/private-sale";
import { countWords, dateTimeWords, idzWords } from "@/lib/admin/tokens";
import { cn } from "@/lib/utils";
import { adminHref } from "../../nav";
import { EmailText } from "../../finance/income/income-parts";
import { CopyText, HELD, TAP } from "../../presell/presell-parts";
import { WalletLine } from "../connect-wallet";
import { InvestmentText, SaleStatusBadge } from "./sale-parts";

/** Why an amount to release can't go, or null. */
export function approveProblemOf(text: string, x: PrivateSale): string | null {
  const t = text.replace(/,/g, "").trim();
  if (!t) return "Type how many tokens to release.";
  if (!/^\d+$/.test(t) || Number(t) <= 0) return "A whole number of tokens above 0.";
  const left = remainingOf(x);
  if (Number(t) > left) return `Only ${countWords(left)} are left to release to ${x.name}.`;
  return null;
}

export function ApproveDialog({
  x,
  available,
  covered,
  onApprove,
  onConnect,
  onClose,
}: {
  x: PrivateSale;
  /** availableOf(rows): the Figma's "Available Token". */
  available: number;
  covered: boolean;
  /** False when this browser refused the write. */
  onApprove: (amount: number) => boolean;
  onConnect: () => void;
  onClose: () => void;
}) {
  const left = remainingOf(x);
  const [text, setText] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const problem = approveProblemOf(text, x);
  const shown = tried && text.trim() !== "" ? problem : null;
  const approve = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (problem) return;
    if (!onApprove(Number(text.replace(/,/g, "").trim()))) setFailed(true);
  };
  return (
    <ModalFrame open onClose={onClose} title="Approve Token" description={`Release $IDZ to ${x.name}'s wallet.`} size="sm" sheet covered={covered}>
      <form onSubmit={approve} noValidate className="flex flex-col gap-8">
        <Facts rows={[["Wallet Address", <WalletLine key="w" onConnect={onConnect} />]]} />
        <Field
          label="Approve Token"
          htmlFor={`${id}-amount`}
          error={shown ?? (failed ? "This browser's storage is full, so the release wasn't kept." : null)}
          errorId={`${id}-err`}
          hint={`${countWords(left)} left to release to ${x.name}.`}
          hintId={`${id}-hint`}
        >
          <TextInput
            id={`${id}-amount`}
            size="lg"
            inputMode="numeric"
            value={text}
            onValueChange={setText}
            placeholder={`e.g. ${countWords(Math.min(left, 1200))}`}
            suffix="$IDZ"
            invalid={!!shown}
            aria-invalid={!!shown || undefined}
            aria-describedby={shown ? `${id}-err` : `${id}-hint ${id}-available`}
            autoFocus
          />
        </Field>
        <p id={`${id}-available`} className="m-0 -mt-4 text-right text-md leading-md text-text-secondary">
          Available Token <span className="tabular-nums text-text-primary">{countWords(available)}</span>
        </p>
        <div className="flex flex-col items-end gap-3">
          <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              hierarchy="primary"
              size="md"
              className={cn(TAP, HELD)}
              aria-disabled={!!problem || undefined}
              aria-describedby={problem && !shown ? `${id}-reason` : undefined}
            >
              Approve
            </Button>
          </div>
          {problem && !shown && (
            <span id={`${id}-reason`} className="text-right text-sm leading-sm text-text-secondary">
              {problem}
            </span>
          )}
        </div>
      </form>
    </ModalFrame>
  );
}

export function SaleDetailsDialog({ x, now, onClose }: { x: PrivateSale; now: number; onClose: () => void }) {
  const file = x.file;
  return (
    <ModalFrame open onClose={onClose} title="Private Sale Details" size="sm" sheet>
      <div className="flex flex-col gap-8">
        <div className="rounded-xl border border-solid border-border px-8 py-6">
          <Facts
            rows={[
              [
                "Name",
                <span key="n" className="flex flex-col items-end gap-1">
                  <span>{x.name}</span>
                  {x.investorId && (
                    <Link
                      href={`${adminHref("investor/contact")}?investor=${encodeURIComponent(x.investorId)}`}
                      className="text-sm font-regular leading-sm text-text-brand underline-offset-2 hover:underline"
                    >
                      On Investor › Contact
                    </Link>
                  )}
                </span>,
              ],
              ["Email", <EmailText key="e" email={x.email} />],
              [
                "Phone Number",
                <span key="p" className="whitespace-nowrap tabular-nums">
                  {x.phone}
                </span>,
              ],
              [
                "Token Number",
                <span key="t" className="tabular-nums">
                  {countWords(x.tokens)}
                </span>,
              ],
              [
                "Remaining Tokens",
                <span key="r" className="tabular-nums">
                  {countWords(remainingOf(x))}
                </span>,
              ],
              ["Investment", <InvestmentText key="i" x={x} />],
              ["Paid in", coinNameOf(x.coin)],
              ["Wallet Address", <CopyText key="w" value={x.wallet} what="Wallet address" />],
              ["Status", <SaleStatusBadge key="s" x={x} />],
              [
                "Added",
                <span key="a" className="tabular-nums">
                  {dateTimeWords(Math.min(x.createdAt, now))}
                </span>,
              ],
            ]}
          />
        </div>

        <section aria-labelledby="sale-file" className="flex flex-col gap-4">
          <h3 id="sale-file" className="m-0 text-lg font-semibold leading-lg text-text-primary">
            Attachment
          </h3>
          {file ? (
            <div className="flex items-center gap-5">
              <span
                aria-hidden
                className="flex size-[48px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-solid border-border bg-bg-subtle text-text-secondary"
              >
                {file.dataUrl && file.type.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={file.dataUrl} alt="" className="size-full object-cover" />
                ) : (
                  <Icon icon={File02Icon} size={20} />
                )}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-md leading-md text-text-primary">{file.name}</span>
                <span className="text-sm leading-sm text-text-secondary">
                  {file.dataUrl ? "The signed agreement" : x.sample ? "Sample file: not kept in this browser" : "Too big to keep in this browser"}
                </span>
              </span>
              {file.dataUrl && (
                <a
                  href={file.dataUrl}
                  download={file.name}
                  aria-label={`Download ${file.name}`}
                  className={cn(
                    "inline-flex size-[36px] shrink-0 items-center justify-center rounded-lg border border-solid border-border text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus",
                    "max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]",
                  )}
                >
                  <Icon icon={Download04Icon} size={18} />
                </a>
              )}
            </div>
          ) : (
            <p className="m-0 text-md leading-md text-text-secondary">No agreement attached.</p>
          )}
        </section>

        <section aria-labelledby="sale-releases" className="flex flex-col gap-4">
          <h3 id="sale-releases" className="m-0 text-lg font-semibold leading-lg text-text-primary">
            Released
          </h3>
          {x.releases.length ? (
            <ul role="list" className="m-0 flex flex-col p-0">
              {x.releases.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-solid border-border-subtle py-4 first:border-t-0 first:pt-0"
                >
                  <span className="flex flex-col">
                    <span className="font-medium tabular-nums text-text-primary">{idzWords(r.amount)}</span>
                    <span className="text-sm leading-sm tabular-nums text-text-secondary">{dateTimeWords(r.at)}</span>
                  </span>
                  <CopyText value={r.tx} what="Transaction hash" />
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-md leading-md text-text-secondary">Nothing is released yet. Approve sends the tokens to {x.name}&rsquo;s wallet.</p>
          )}
        </section>
      </div>
    </ModalFrame>
  );
}
