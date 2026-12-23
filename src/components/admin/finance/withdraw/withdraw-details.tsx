"use client";

// Payment Details (Figma "Withdraw Request | Payment Details" 15521:114449, its status menu 15521:114676 and
// the hidden "PII-masked" version 15927:604974), drawn with the panel's details look (Income Sources'
// DetailsSection and FactColumns).
// - The top: the creator (photo, name, email), the Requested Amount with its status and the download of this
//   one request (a PDF with every fact, the full wallet address included); under it the Transaction ID and
//   when it was asked for, sent or cancelled (and why).
// - The Figma's bank box is the wallet the creator asked for it to go to (Get paid has crypto wallets only):
//   Wallet Name (the name the creator gave it, "Crypto wallet" unless renamed), Network, Paid In.
// - "Account Holder Information": the Figma's two columns with the creator's own facts. The wallet address
//   is masked as the hidden PII-masked frame masks the account number, with Show and Copy (the admin pays
//   to it); the Figma's SWIFT Code, Bank Account Type, Branch Name and Phone Number have nothing to show
//   for a wallet, so they're left out.
// - The Figma's status dropdown in the header is the foot's moves (ModalFrame has no header slot; every
//   details dialog in the panel puts its actions in the foot): Cancel withdrawal, Mark as In Progress,
//   Mark as Complete (the one brand fill). A sent or cancelled withdrawal has none.

import * as React from "react";
import { Copy01Icon, Download04Icon, ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, IconButton, ModalFrame } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { personOf } from "@/lib/admin/income";
import {
  cancelWords,
  dateTimeWords,
  maskedAddress,
  moveHeldOf,
  namePartsOf,
  networkWords,
  paidInWords,
  requestFileNameOf,
  requestPdfOf,
  usdWords,
  type ShownWithdraw,
  type WithdrawStatus,
} from "@/lib/admin/withdrawals";
import { downloadBlob } from "@/lib/data/export-browser";
import { DetailsSection, EmailText, FactColumns, PersonLead } from "../income/income-parts";
import { MOVE_WORD, TAP, WithdrawStatusBadge } from "./withdraw-parts";

export function WithdrawDetails({
  w,
  onClose,
  onMove,
  covered = false,
}: {
  w: ShownWithdraw;
  onClose: () => void;
  onMove: (to: WithdrawStatus) => void;
  covered?: boolean;
}) {
  const toast = usePostToast();
  const person = personOf(w.person);
  const { first, last } = namePartsOf(person);
  const [revealed, setRevealed] = React.useState(false);

  const download = () => {
    downloadBlob(new Blob([requestPdfOf(w) as BlobPart], { type: "application/pdf" }), requestFileNameOf(w));
    toast(`${requestFileNameOf(w)} is downloading.`);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(w.wallet.address);
      toast("Wallet address copied.");
    } catch {
      toast("This browser didn't allow copying. Show the address and copy it by hand.");
    }
  };

  // The moves still open, quiet first and Mark as Complete last (the one brand fill).
  const moves = (["cancelled", "in-progress", "complete"] as const).filter((to) => !moveHeldOf(w, to));
  const foot = moves.length ? (
    <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
      {moves.map((to) => (
        <Button key={to} type="button" hierarchy={to === "complete" ? "primary" : "secondary"} size="md" className={TAP} onClick={() => onMove(to)}>
          {MOVE_WORD[to]}
        </Button>
      ))}
    </div>
  ) : undefined;

  const when: [string, string][] = [["Requested on", dateTimeWords(w.at)]];
  if (w.startedAt && w.status !== "cancelled") when.push(["In Progress since", dateTimeWords(w.startedAt)]);
  if (w.sentAt) when.push(["Sent on", dateTimeWords(w.sentAt)]);
  if (w.cancel) when.push(["Cancelled on", dateTimeWords(w.cancel.at)]);

  return (
    <ModalFrame open onClose={onClose} title="Payment Details" size="lg" sheet covered={covered} footer={foot}>
      <div className="flex flex-col gap-10">
        {/* The creator, and what they asked for. */}
        <div className="flex flex-wrap items-start justify-between gap-6">
          <PersonLead person={person} />
          <div className="ml-auto flex items-start gap-6">
            <div className="flex flex-col items-end gap-2 text-right">
              <span className="text-2xl font-medium leading-2xl tabular-nums text-text-primary">{usdWords(w.cents)}</span>
              <span className="text-md leading-md text-text-secondary">Requested Amount</span>
              <WithdrawStatusBadge status={w.status} />
            </div>
            <IconButton
              type="button"
              hierarchy="secondary"
              size="md"
              icon={<Icon icon={Download04Icon} size={18} />}
              aria-label={`Download the payment details of ${w.id}`}
              className={TAP}
              onClick={download}
            />
          </div>
        </div>

        <DetailsSection title="Wallet" line={w.cancel ? `Cancelled: ${cancelWords(w.cancel)}` : undefined}>
          <FactColumns
            label="Where it goes and when"
            columns={[
              [
                ["Transaction ID", <span key="id" className="tabular-nums">{w.id}</span>],
                ["Wallet Name", w.wallet.label],
                ["Network", networkWords(w.network)],
                ["Paid In", paidInWords(w)],
              ],
              when.map(([k, v]) => [k, <span key={k} className="tabular-nums">{v}</span>]),
            ]}
          />
        </DetailsSection>

        <DetailsSection ruled title="Account Holder Information">
          <FactColumns
            label="The creator's own facts"
            columns={[
              [
                [
                  "Wallet Address",
                  <span key="addr" className="flex flex-col items-end gap-2">
                    <span className="break-all font-mono text-sm leading-sm">{revealed ? w.wallet.address : maskedAddress(w.wallet.address)}</span>
                    <span className="flex items-center gap-2">
                      <Button
                        type="button"
                        hierarchy="ghost"
                        size="sm"
                        className={TAP}
                        aria-pressed={revealed}
                        onClick={() => setRevealed((v) => !v)}
                        iconLeading={<Icon icon={revealed ? ViewOffSlashIcon : ViewIcon} size={16} />}
                      >
                        {revealed ? "Hide" : "Show"}
                      </Button>
                      <Button type="button" hierarchy="ghost" size="sm" className={TAP} onClick={copy} iconLeading={<Icon icon={Copy01Icon} size={16} />}>
                        Copy
                      </Button>
                    </span>
                  </span>,
                ],
                ["Name of Account", person.name],
                ["First Name", first],
                ["Last Name", last],
                ["Email", <EmailText key="email" email={person.email} />],
              ],
              [
                ["Address", person.address],
                ["City", person.city ?? "None given"],
                ["Post Code", person.postalCode],
                ["Country", person.country],
                ["Identity", "Verified"],
              ],
            ]}
          />
        </DetailsSection>
      </div>
    </ModalFrame>
  );
}
