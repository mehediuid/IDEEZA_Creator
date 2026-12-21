"use client";

// "Add New Vesting" (Figma Super Admin V2 › Team & Advisors 12858:35075 … 35794) and "Edit Vesting" (36963:
// "If vesting is Released or Expired, it could not be edited"), in the panel's own parts: a DS ModalFrame (a
// sheet on a phone), contributors Field + DS TextInput / SelectMenu, the type as a DS Menu pill, Cancel · Add
// (Edit: Save) on the right.
// - Team User Name (MemberField: who works at IDEEZA today and the outside advisors; someone with a vesting
//   greyed "Already Vested"), Blockchain (Blockchain Network's rows; an inactive one greyed with why),
//   Wallet Address.
// - "Add Vesting" and each part's type pill, Linear Vesting · Simple Vesting. A Linear part: Vesting
//   Allocation ($IDZ), Release Date, Cliff Date, End Date; a Simple part: Vesting Allocation, Release Date,
//   End Date (no cliff). Each date with its time. "+ Add Another Vesting" (up to BLOCKS_MAX, held with why
//   after), a red Remove on a part once there are two or more.
// - Edit: a released or expired part is greyed and locked (no Remove, its pill greyed), with why. The
//   person and the blockchain stay as they were (a vesting belongs to them); the wallet can change. The
//   Figma's second Edit layout (19: no person, a "5Vesting Scheduled : 5" heading) is the same form.
// The rules are lib/admin/team-vesting.ts vestingProblemsOf (dates in order, from now on for a new part,
// the team's share of the supply). Add stays held, the first thing missing under it, until the form is right.

import * as React from "react";
import { ArrowDown01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, Menu, ModalFrame, SelectMenu, TextInput, type SelectOption } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import {
  BLOCKS_MAX,
  BLOCK_KIND_WORD,
  EMPTY_VESTING_DRAFT,
  blockStatusOf,
  emptyBlock,
  hasVestingProblems,
  isLocked,
  vestingOfDraft,
  vestingProblemsOf,
  type BlockDraft,
  type BlockKind,
  type Member,
  type Vesting,
  type VestingDraft,
} from "@/lib/admin/team-vesting";
import { fieldsOf, momentOfFields } from "@/lib/admin/tokens";
import { cn } from "@/lib/utils";
import { useNetworks } from "../../chain/use-chain-stores";
import { MemberField } from "./member-field";
import { DateTimeField, HELD, TAP, cleanDraft, draftOfVesting, tokensIn } from "./team-parts";

const KINDS: readonly BlockKind[] = ["linear", "simple"];
const H3 = "m-0 text-lg font-semibold leading-lg text-text-primary";
const CARD = "flex flex-col gap-6 rounded-xl border border-solid border-border-subtle px-6 py-6";
const PAIR = "grid grid-cols-1 gap-6 [@container(min-width:440px)]:grid-cols-2";

let blockSeq = 0;
const newKey = () => `new-${++blockSeq}`;

function KindPill({ kind, disabled, onPick, label }: { kind: BlockKind; disabled?: boolean; onPick: (k: BlockKind) => void; label: string }) {
  if (disabled)
    return (
      <Button type="button" hierarchy="secondary" size="sm" disabled iconTrailing={<Icon icon={ArrowDown01Icon} size={16} />}>
        {BLOCK_KIND_WORD[kind]}
      </Button>
    );
  return (
    <Menu
      label={label}
      align="end"
      items={KINDS.map((k) => ({ id: k, label: BLOCK_KIND_WORD[k], selected: k === kind, onSelect: () => onPick(k) }))}
      trigger={(props) => (
        <Button
          {...props}
          type="button"
          hierarchy="secondary"
          size="sm"
          className={TAP}
          aria-label={`${label}: ${BLOCK_KIND_WORD[kind]}`}
          iconTrailing={<Icon icon={ArrowDown01Icon} size={16} />}
        >
          {BLOCK_KIND_WORD[kind]}
        </Button>
      )}
    />
  );
}

export function VestingForm({
  editing,
  rows,
  members,
  now,
  onSave,
  onClose,
}: {
  editing: Vesting | null;
  rows: readonly Vesting[];
  members: readonly Member[];
  now: number;
  /** False when the browser refused the write. */
  onSave: (v: Vesting) => boolean;
  onClose: () => void;
}) {
  const nets = useNetworks().rows;
  const [d, setD] = React.useState<VestingDraft>(() => (editing ? draftOfVesting(editing) : EMPTY_VESTING_DRAFT));
  // A key per part, so a removed part's fields don't pass to the next one.
  const [keys, setKeys] = React.useState<string[]>(() => d.blocks.map((b) => b.id ?? newKey()));
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const today = fieldsOf(now).day;

  const clean = cleanDraft(d);
  const problems = vestingProblemsOf(clean, { rows, editing, now, momentOf: momentOfFields });
  const has = hasVestingProblems(problems);
  const firstWords =
    problems.memberId ??
    problems.networkId ??
    problems.wallet ??
    problems.blocks
      .map((b, i) => {
        const w = b.allocation ?? b.releaseDay ?? b.cliffDay ?? b.endDay;
        return w ? `${d.blocks.length > 1 ? `Part ${i + 1}: ` : ""}${w}` : null;
      })
      .find(Boolean) ??
    problems.total ??
    null;
  const firstId = problems.memberId
    ? `${id}-member`
    : problems.networkId
      ? `${id}-network`
      : problems.wallet
        ? `${id}-wallet`
        : (() => {
            const i = problems.blocks.findIndex((b) => Object.keys(b).length);
            if (i < 0) return null;
            const b = problems.blocks[i];
            const k = b.allocation ? "allocation" : b.releaseDay ? "release" : b.cliffDay ? "cliff" : "end";
            return `${id}-${keys[i]}-${k}`;
          })();

  const lockedOf = (b: BlockDraft) => {
    const prev = b.id && editing ? editing.blocks.find((x) => x.id === b.id) : null;
    return prev && isLocked(prev, now) ? prev : null;
  };
  const setBlock = (i: number, change: Partial<BlockDraft>) => setD((x) => ({ ...x, blocks: x.blocks.map((b, j) => (j === i ? { ...b, ...change } : b)) }));
  const addBlock = () => {
    setD((x) => ({ ...x, blocks: [...x.blocks, emptyBlock(x.blocks[x.blocks.length - 1]?.kind ?? "linear")] }));
    setKeys((k) => [...k, newKey()]);
  };
  const removeBlock = (i: number) => {
    setD((x) => ({ ...x, blocks: x.blocks.filter((_, j) => j !== i) }));
    setKeys((k) => k.filter((_, j) => j !== i));
  };

  const vested = React.useMemo(() => new Set(rows.filter((v) => v.id !== editing?.id).map((v) => v.member.id)), [rows, editing]);
  const networkOptions: SelectOption[] = (nets ?? []).map((n) => ({
    value: n.id,
    label: n.name,
    sub: n.status === "active" ? `Chain ID ${n.chainId}` : "Inactive on Blockchain Network",
    disabled: n.status !== "active" && n.id !== editing?.networkId,
  }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (has) {
      if (firstId) window.requestAnimationFrame(() => document.getElementById(firstId)?.focus());
      return;
    }
    const member = members.find((m) => m.id === d.memberId) ?? editing?.member;
    if (!member) return;
    if (!onSave(vestingOfDraft(clean, member, editing, Date.now(), momentOfFields))) setFailed(true);
  };

  const action = editing ? "Save" : "Add";
  const full = d.blocks.length >= BLOCKS_MAX;
  return (
    <ModalFrame
      open
      onClose={onClose}
      title={editing ? "Edit Vesting" : "Add New Vesting"}
      size="sm"
      sheet
      footer={
        <div className="flex w-full flex-col items-end gap-3">
          <div className="flex flex-wrap items-center justify-end gap-6">
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              form={`${id}-form`}
              hierarchy="primary"
              size="md"
              className={cn(TAP, HELD)}
              aria-disabled={has || undefined}
              aria-describedby={has ? `${id}-reason` : undefined}
            >
              {action}
            </Button>
          </div>
          {has && (
            <span id={`${id}-reason`} className="text-right text-sm leading-sm text-text-secondary">
              {tried && !problems.total ? `Fix the fields marked above to ${editing ? "save" : "add"} the vesting.` : firstWords}
            </span>
          )}
        </div>
      }
    >
      <form id={`${id}-form`} onSubmit={submit} noValidate className="relative flex flex-col gap-8 [container-type:inline-size]">
        {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the vesting wasn&rsquo;t saved.</Banner>}
        <MemberField
          id={`${id}-member`}
          members={members}
          vested={vested}
          value={d.memberId}
          onChange={(memberId) => setD((x) => ({ ...x, memberId }))}
          disabled={!!editing}
          hint={editing ? "A vesting stays with its person." : undefined}
          error={tried ? problems.memberId : undefined}
        />
        <SelectMenu
          id={`${id}-network`}
          label="Blockchain"
          placeholder="Select Network"
          value={d.networkId || null}
          onChange={(networkId) => setD((x) => ({ ...x, networkId }))}
          options={networkOptions}
          disabled={!!editing || !nets}
          hint={editing ? "A vesting stays on its blockchain." : undefined}
          error={tried ? problems.networkId : undefined}
        />
        <Field label="Wallet Address" htmlFor={`${id}-wallet`} error={tried ? problems.wallet : undefined} errorId={`${id}-wallet-err`}>
          <TextInput
            id={`${id}-wallet`}
            size="lg"
            value={d.wallet}
            onValueChange={(wallet) => setD((x) => ({ ...x, wallet }))}
            placeholder="0x…"
            autoComplete="off"
            spellCheck={false}
            invalid={tried && !!problems.wallet}
            aria-invalid={(tried && !!problems.wallet) || undefined}
            aria-describedby={tried && problems.wallet ? `${id}-wallet-err` : undefined}
          />
        </Field>

        <section aria-labelledby={`${id}-parts`} className="flex flex-col gap-6">
          {d.blocks.map((b, i) => {
            const locked = lockedOf(b);
            const p = tried ? (problems.blocks[i] ?? {}) : {};
            const k = keys[i];
            const removable = d.blocks.length > 1 && !locked;
            const name = d.blocks.length > 1 ? `Part ${i + 1}` : "Vesting";
            return (
              <div key={k} className="flex flex-col gap-4">
                <div className={cn("flex flex-wrap items-center gap-4", i === 0 ? "justify-between" : "justify-end")}>
                  {i === 0 && (
                    <h3 id={`${id}-parts`} className={H3}>
                      Add Vesting
                    </h3>
                  )}
                  <KindPill
                    kind={b.kind}
                    disabled={!!locked}
                    label={`${name}, vesting type`}
                    onPick={(kind) => setBlock(i, { kind, ...(kind === "simple" ? { cliffDay: "", cliffTime: "" } : {}) })}
                  />
                </div>
                <div role="group" aria-label={name} className={cn(CARD, "[container-type:inline-size]")}>
                  {locked && (
                    <p className="m-0 text-sm leading-sm text-text-secondary">
                      {blockStatusOf(locked, now) === "expired"
                        ? "Expired: it was never released by its End Date, so it can't be edited."
                        : "Released: it can't be edited."}
                    </p>
                  )}
                  <div className={PAIR}>
                    <Field label="Vesting Allocation" htmlFor={`${id}-${k}-allocation`} error={p.allocation} errorId={`${id}-${k}-allocation-err`}>
                      <TextInput
                        id={`${id}-${k}-allocation`}
                        size="lg"
                        inputMode="numeric"
                        value={b.allocation}
                        onValueChange={(allocation) => setBlock(i, { allocation })}
                        onBlur={() => b.allocation && /^\d+$/.test(tokensIn(b.allocation)) && setBlock(i, { allocation: tokensIn(b.allocation) })}
                        placeholder="eg. 20"
                        suffix="$IDZ"
                        disabled={!!locked}
                        invalid={!!p.allocation}
                        aria-invalid={!!p.allocation || undefined}
                        aria-describedby={p.allocation ? `${id}-${k}-allocation-err` : undefined}
                      />
                    </Field>
                    <DateTimeField
                      id={`${id}-${k}-release`}
                      label="Release Date"
                      day={b.releaseDay}
                      time={b.releaseTime}
                      onDay={(releaseDay) => setBlock(i, { releaseDay })}
                      onTime={(releaseTime) => setBlock(i, { releaseTime })}
                      min={locked ? undefined : today}
                      disabled={!!locked}
                      error={p.releaseDay}
                    />
                  </div>
                  {b.kind === "linear" ? (
                    <div className={PAIR}>
                      <DateTimeField
                        id={`${id}-${k}-cliff`}
                        label="Cliff Date"
                        day={b.cliffDay}
                        time={b.cliffTime}
                        onDay={(cliffDay) => setBlock(i, { cliffDay })}
                        onTime={(cliffTime) => setBlock(i, { cliffTime })}
                        min={locked ? undefined : b.releaseDay || today}
                        disabled={!!locked}
                        error={p.cliffDay}
                      />
                      <DateTimeField
                        id={`${id}-${k}-end`}
                        label="End Date"
                        day={b.endDay}
                        time={b.endTime}
                        onDay={(endDay) => setBlock(i, { endDay })}
                        onTime={(endTime) => setBlock(i, { endTime })}
                        min={locked ? undefined : b.cliffDay || b.releaseDay || today}
                        disabled={!!locked}
                        error={p.endDay}
                      />
                    </div>
                  ) : (
                    <DateTimeField
                      id={`${id}-${k}-end`}
                      label="End Date"
                      day={b.endDay}
                      time={b.endTime}
                      onDay={(endDay) => setBlock(i, { endDay })}
                      onTime={(endTime) => setBlock(i, { endTime })}
                      min={locked ? undefined : b.releaseDay || today}
                      disabled={!!locked}
                      error={p.endDay}
                    />
                  )}
                  {removable && (
                    <div className="flex justify-end">
                      <Button type="button" hierarchy="danger" size="sm" className={TAP} onClick={() => removeBlock(i)} aria-label={`Remove ${name}`}>
                        Remove
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              hierarchy="secondary"
              size="md"
              className={cn("w-full", TAP, HELD)}
              iconLeading={<Icon icon={PlusSignIcon} size={16} />}
              aria-disabled={full || undefined}
              aria-describedby={full ? `${id}-full` : undefined}
              onClick={() => !full && addBlock()}
            >
              Add Another Vesting
            </Button>
            {full && (
              <span id={`${id}-full`} className="text-sm leading-sm text-text-secondary">
                A vesting has up to {BLOCKS_MAX} parts.
              </span>
            )}
          </div>
          {tried && problems.total && (
            <span role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
              {problems.total}
            </span>
          )}
        </section>
      </form>
    </ModalFrame>
  );
}
