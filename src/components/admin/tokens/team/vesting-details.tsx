"use client";

// "Team Vesting Details" (Figma Super Admin V2 › Team & Advisors 12858:35921 / 36085 / 36828, opened by a row),
// "New Cliff Date Required" (36222, its calendar 36374 and time 36526) and "Confirm Token Release" (36679), in
// the panel's own parts: DS ModalFrame (a sheet on a phone), the kit's Facts, DS Badges, ConfirmDialog.
// - Name, Total Allocated, Release Amount (released so far; lib/admin/team-vesting.ts vestingFiguresOf);
//   then every part by its place ("1st Release", "2nd Release"…; the Figma named two parts "1st"), its
//   amount and dates, and its marker: Claimed, Not Claimed, Release Tokens (released? no: due now), or
//   Upcoming; then "Expired Vestings" (a part never released by its End Date) with a red Delete (said in a
//   toast with Undo).
// - Edit Vesting · Release. Release acts on the next part that is due; it is held with why when none is,
//   when IDEEZA's wallet ("Current Balance") holds too little on the network, or the network is inactive.
//   Release acts on the chain: without a connected wallet, "Connect a Wallet" first. A Linear part whose
//   cliff has passed asks for a new cliff first (New Cliff Date + New Cliff Time, from now on and before its
//   End Date), then "Confirm Token Release", then it's released, said in a toast with Undo.

import * as React from "react";
import { HelpCircleIcon } from "@hugeicons/core-free-icons";
import { Button, ConfirmDialog, IntentBadge, ModalFrame, TextInput } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import { Facts } from "@/components/freelance/kit";
import { usePostToast } from "@/components/innovations/toast";
import type { ChainNetwork } from "@/lib/admin/chains";
import {
  blockStatusOf,
  needsNewCliff,
  ordinal,
  releasedBlock,
  vestingFiguresOf,
  withVesting,
  withoutBlock,
  type VestBlock,
  type Vesting,
  type VestingStore,
} from "@/lib/admin/team-vesting";
import { dayWords, fieldsOf, idzWords, momentOfFields } from "@/lib/admin/tokens";
import { cn } from "@/lib/utils";
import { ConnectWalletDialog } from "../connect-wallet";
import { useTokenWallet, useVesting } from "../use-token-stores";
import { BlockStatusBadge, HELD, TAP } from "./team-parts";

/** Why Release can't go now, or null, and the part it would release. */
export function releaseOf(v: Vesting, now: number, network: ChainNetwork | null, balance: number | null): { block: VestBlock | null; hold: string | null } {
  const due = v.blocks.filter((b) => blockStatusOf(b, now) === "due").sort((a, b) => a.releaseAt - b.releaseAt)[0] ?? null;
  if (!due) {
    const next = v.blocks.filter((b) => blockStatusOf(b, now) === "upcoming").sort((a, b) => a.releaseAt - b.releaseAt)[0];
    return {
      block: null,
      hold: next ? `Nothing is due yet: the next part can be released from ${dayWords(next.releaseAt)}.` : "Nothing is due: every part is released or expired.",
    };
  }
  if (network && network.status !== "active") return { block: due, hold: `${network.name} is inactive on Blockchain Network.` };
  if (balance !== null && balance < due.allocation)
    return {
      block: due,
      hold: `This part needs ${idzWords(due.allocation)}; IDEEZA's wallet holds ${idzWords(balance)} on ${network?.name ?? "this network"}.`,
    };
  return { block: due, hold: null };
}

type Step = "wallet" | "cliff" | "confirm" | null;
/** The page counts to the minute, so a release is stamped at its minute and shows as Claimed at once. */
const minuteOf = (at: number) => Math.floor(at / 60000) * 60000;

export function VestingDetails({
  v,
  now,
  network,
  balance,
  covered,
  onEdit,
  onClose,
}: {
  v: Vesting;
  now: number;
  network: ChainNetwork | null;
  balance: number | null;
  covered?: boolean;
  onEdit: () => void;
  onClose: () => void;
}) {
  const toast = usePostToast();
  const { store, update, restore } = useVesting();
  const wallet = useTokenWallet();
  const [step, setStep] = React.useState<Step>(null);
  const [cliff, setCliff] = React.useState<number | null>(null);
  const id = React.useId();
  const f = vestingFiguresOf(v, now);
  const { block, hold } = releaseOf(v, now, network, balance);
  const numbered = v.blocks.map((b, i) => ({ b, n: i + 1, status: blockStatusOf(b, now) }));
  const live = numbered.filter((x) => x.status !== "expired").sort((a, b) => a.b.releaseAt - b.b.releaseAt);
  const expired = numbered.filter((x) => x.status === "expired");
  const n = block ? v.blocks.indexOf(block) + 1 : 0;

  const keep = (change: (s: VestingStore) => VestingStore, words: string) => {
    if (!store) return false;
    const before = store;
    if (!update(change)) {
      toast("This browser's storage is full, so the change wasn't kept.");
      return false;
    }
    toast(words, () => {
      restore(before);
    });
    return true;
  };

  const afterWallet = () => {
    if (!block) return setStep(null);
    setStep(needsNewCliff(block, Date.now()) ? "cliff" : "confirm");
  };
  const start = () => {
    if (hold || !block) return;
    setCliff(null);
    if (wallet.connected !== true) setStep("wallet");
    else afterWallet();
  };
  const release = () => {
    if (!block) return setStep(null);
    setStep(null);
    keep(
      (s) => withVesting(s, releasedBlock(v, block.id, minuteOf(Date.now()), cliff)),
      `${idzWords(block.allocation)} released to ${v.member.name}: the ${ordinal(n)} release${cliff ? `, claimable from ${dayWords(cliff)}` : ""}.`,
    );
  };
  const remove = (b: VestBlock, k: number) =>
    keep(
      (s) => withVesting(s, withoutBlock(v, b.id)),
      `The expired ${ordinal(k)} release (${idzWords(b.allocation)}) is deleted from ${v.member.name}'s vesting.`,
    );

  return (
    <>
      <ModalFrame
        open
        onClose={onClose}
        covered={covered || step !== null}
        title="Team Vesting Details"
        size="sm"
        sheet
        footer={
          <div className="flex w-full flex-col items-end gap-3">
            <div className="flex flex-wrap items-center justify-end gap-6">
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onEdit}>
                Edit Vesting
              </Button>
              <Button
                type="button"
                hierarchy="primary"
                size="md"
                className={cn(TAP, HELD)}
                aria-disabled={!!hold || undefined}
                aria-describedby={hold ? `${id}-hold` : undefined}
                onClick={start}
              >
                Release
              </Button>
            </div>
            {hold && (
              <span id={`${id}-hold`} className="text-right text-sm leading-sm text-text-secondary">
                {hold}
              </span>
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-8">
          <Facts
            rows={[
              [
                "Name",
                <span key="n" className="flex flex-col">
                  <span>{v.member.name}</span>
                  <span className="text-sm leading-sm text-text-secondary">{v.member.role}</span>
                </span>,
              ],
              ["Total Allocated", idzWords(f.total)],
              ["Release Amount", idzWords(f.released)],
            ]}
          />
          {live.length > 0 && (
            <ul aria-label="Releases" className="m-0 flex list-none flex-col gap-6 border-t border-solid border-border-subtle p-0 pt-8">
              {live.map(({ b, n: k, status }) => (
                <li key={b.id} className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-md font-semibold leading-md text-text-primary">{ordinal(k)} Release</span>
                    <BlockStatusBadge status={status} />
                  </div>
                  <span className="flex flex-wrap gap-x-6 gap-y-1 text-sm leading-sm text-text-secondary">
                    <span className="tabular-nums">{idzWords(b.allocation)}</span>
                    <span>Release Date: {dayWords(b.releaseAt)}</span>
                    {b.cliffAt !== null && <span>Cliff: {dayWords(b.cliffAt)}</span>}
                    <span>End Date: {dayWords(b.endAt)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {expired.length > 0 && (
            <section aria-labelledby={`${id}-expired`} className="flex flex-col gap-4 border-t border-solid border-border-subtle pt-8">
              <h3 id={`${id}-expired`} className="m-0 text-md font-semibold leading-md text-text-error">
                Expired Vestings
              </h3>
              {expired.map(({ b, n: k }) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-solid border-border-subtle px-6 py-5">
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-md font-medium leading-md text-text-primary">{ordinal(k)} Release</span>
                    <span className="text-sm leading-sm text-text-error">
                      {idzWords(b.allocation)} · End Date: {dayWords(b.endAt)}
                    </span>
                  </span>
                  <Button
                    type="button"
                    hierarchy="danger"
                    size="sm"
                    className={TAP}
                    onClick={() => remove(b, k)}
                    aria-label={`Delete the expired ${ordinal(k)} release`}
                  >
                    Delete
                  </Button>
                </div>
              ))}
            </section>
          )}
        </div>
      </ModalFrame>

      <ConnectWalletDialog
        open={step === "wallet"}
        onClose={() => setStep((s) => (s === "wallet" ? null : s))}
        onConnected={afterWallet}
        action="Releasing tokens acts on the blockchain: connect the wallet that holds IDEEZA's $IDZ."
      />
      {step === "cliff" && block && (
        <NewCliffDialog
          block={block}
          now={now}
          onCancel={() => setStep(null)}
          onRelease={(at) => {
            setCliff(at);
            setStep("confirm");
          }}
        />
      )}
      <ConfirmDialog
        open={step === "confirm" && !!block}
        title="Confirm Token Release"
        confirmLabel="Release"
        tone="primary"
        icon={HelpCircleIcon}
        onConfirm={release}
        onCancel={() => setStep(null)}
      >
        {block
          ? `Are you sure you want to deposit and release the tokens? ${idzWords(block.allocation)} go into the vesting contract for ${v.member.name}'s ${ordinal(n)} release${
              (cliff ?? block.cliffAt) !== null ? `, claimable from ${dayWords((cliff ?? block.cliffAt)!)}` : ""
            }.`
          : ""}
      </ConfirmDialog>
    </>
  );
}

/** "New Cliff Date Required": a day and a time from now on, before the part's End Date. */
function NewCliffDialog({ block, now, onCancel, onRelease }: { block: VestBlock; now: number; onCancel: () => void; onRelease: (at: number) => void }) {
  const [day, setDay] = React.useState("");
  const [time, setTime] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const id = React.useId();
  const at = momentOfFields(day, time);
  const problem =
    at === null
      ? "Pick the new cliff's day and time."
      : at < now
        ? "Pick a moment from now on."
        : at >= block.endAt
          ? `The cliff comes before the End Date, ${dayWords(block.endAt)}.`
          : null;
  return (
    <ModalFrame
      open
      onClose={onCancel}
      title="New Cliff Date Required"
      description="The cliff date has expired. Please select a new one to deposit and release the tokens."
      icon={<IntentBadge tone="primary" icon={HelpCircleIcon} />}
      size="xs"
      sheet
      footer={
        <div className="flex w-full flex-col items-end gap-3">
          <div className="flex flex-wrap items-center justify-end gap-6">
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onCancel}>
              Cancel
            </Button>
            <Button
              type="button"
              hierarchy="primary"
              size="md"
              className={cn(TAP, HELD)}
              aria-disabled={!!problem || undefined}
              aria-describedby={problem ? `${id}-reason` : undefined}
              onClick={() => {
                setTried(true);
                if (!problem && at !== null) onRelease(at);
              }}
            >
              Release
            </Button>
          </div>
          {problem && (
            <span id={`${id}-reason`} className="text-right text-sm leading-sm text-text-secondary">
              {problem}
            </span>
          )}
        </div>
      }
    >
      <div className="[container-type:inline-size]">
        <div className="grid grid-cols-1 gap-6 [@container(min-width:320px)]:grid-cols-2">
          <Field label="New Cliff Date" htmlFor={`${id}-day`} error={tried && problem ? problem : undefined} errorId={`${id}-err`}>
            <TextInput
              id={`${id}-day`}
              size="lg"
              type="date"
              value={day}
              min={fieldsOf(now).day}
              onValueChange={(v) => setDay(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "")}
              invalid={tried && !!problem}
              aria-describedby={tried && problem ? `${id}-err` : undefined}
            />
          </Field>
          <Field label="New Cliff Time" htmlFor={`${id}-time`}>
            <TextInput id={`${id}-time`} size="lg" type="time" value={time} onValueChange={setTime} invalid={tried && !!problem} />
          </Field>
        </div>
      </div>
    </ModalFrame>
  );
}
