"use client";

// Campaign Details › Whitelist (Figma Super Admin V2 › ICO: Whitelist Wallet 87:22516, Add Wallet 102:19840),
// in the panel's own parts. A whitelisted wallet buys at the phase's Whitelist Price.
// - "Whitelist Wallet" and Add New Whitelist Wallet (secondary: the page's one brand fill is Deposit
//   Tokens; the Figma drew the button two ways, a filled pill and a text link).
// - The wallets as the Figma's cards, four a row on a wide page (three, two, one as it narrows): "Wallet Address", the address short with its
//   copy button, and the red − that takes it off the whitelist (said in a toast with Undo). The Figma draws 9
//   cards and no pager; a campaign's whitelist runs to dozens, so 12 a page with the pager.
// - Add New Whitelist Wallet (a DS ModalFrame, a sheet on a phone): one box for one or more addresses split
//   by commas, the Figma's helper made plain, Back · Add Wallet; lib/admin/ico.ts whitelistInputOf says what
//   won't go (not an address, already on the list).
// - An ended sale's whitelist can't change (greyed, with why); "No whitelisted wallets yet" when empty.

import * as React from "react";
import { Add01Icon, MinusSignIcon, UserCheck01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, IconButton, ModalFrame, StateCard, Textarea } from "@/components/ideeza";
import { Pager } from "@/components/freelance/kit";
import { icoStatusOf, whitelistInputOf, whitelistOf, type IcoStore } from "@/lib/admin/ico";
import { addressWords, countWords } from "@/lib/admin/tokens";
import { cn } from "@/lib/utils";
import { CopyAddress, usePagedBy } from "../../chain/chain-parts";
import { HELD, HeldButton, TAP, WALLETS_PER_PAGE, type TabProps } from "./ico-parts";

const ENDED = "The sale has ended, so its whitelist can't change.";

export function WhitelistTab({ c, store, now, change }: TabProps) {
  const [adding, setAdding] = React.useState(false);
  const wallets = React.useMemo(() => whitelistOf(c, store, now), [c, store, now]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(wallets, WALLETS_PER_PAGE, c.id);
  const ended = icoStatusOf(c, now) === "expired";

  const remove = (a: string) =>
    change(
      (s: IcoStore) => {
        const k = a.toLowerCase();
        return {
          ...s,
          whitelistAdded: { ...s.whitelistAdded, [c.id]: (s.whitelistAdded[c.id] ?? []).filter((x) => x.toLowerCase() !== k) },
          whitelistRemoved: { ...s.whitelistRemoved, [c.id]: [...(s.whitelistRemoved[c.id] ?? []), a] },
        };
      },
      `${addressWords(a)} is off the whitelist of ${c.name}.`,
    );

  const add = (list: string[]) => {
    const keys = new Set(list.map((x) => x.toLowerCase()));
    return change(
      (s) => ({
        ...s,
        whitelistAdded: { ...s.whitelistAdded, [c.id]: [...(s.whitelistAdded[c.id] ?? []), ...list] },
        whitelistRemoved: { ...s.whitelistRemoved, [c.id]: (s.whitelistRemoved[c.id] ?? []).filter((x) => !keys.has(x.toLowerCase())) },
      }),
      list.length === 1
        ? `${addressWords(list[0])} is on the whitelist of ${c.name}.`
        : `${countWords(list.length)} wallets are on the whitelist of ${c.name}.`,
    );
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-6">
        <h2 className="m-0 text-lg font-semibold leading-lg text-text-primary">Whitelist Wallet</h2>
        <HeldButton
          held={ended ? ENDED : null}
          hierarchy="secondary"
          size="md"
          iconLeading={<Icon icon={Add01Icon} size={16} />}
          onClick={() => setAdding(true)}
        >
          Add New Whitelist Wallet
        </HeldButton>
      </div>
      {wallets.length === 0 ? (
        <div className="flex justify-center rounded-xl border border-solid border-border-subtle px-8 py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={UserCheck01Icon} size={32} />}
            title="No whitelisted wallets yet"
            body="A whitelisted wallet buys at the phase's Whitelist Price."
          />
        </div>
      ) : (
        <>
          <div className="[container-type:inline-size]">
            <ul
              role="list"
              aria-label={`The whitelist of ${c.name}`}
              className="m-0 grid list-none grid-cols-1 gap-6 p-0 [@container(min-width:480px)]:grid-cols-2 [@container(min-width:720px)]:grid-cols-3 [@container(min-width:900px)]:grid-cols-4"
            >
              {pageRows.map((a) => (
                <li key={a} className="flex min-w-0 items-start justify-between gap-4 rounded-xl bg-bg-subtle px-6 py-6">
                  <span className="flex min-w-0 flex-col gap-2">
                    <span className="text-sm leading-sm text-text-secondary">Wallet Address</span>
                    <CopyAddress address={a} what="wallet address" />
                  </span>
                  <IconButton
                    type="button"
                    hierarchy="ghost"
                    size="sm"
                    icon={<Icon icon={MinusSignIcon} size={16} />}
                    aria-label={`Take ${addressWords(a)} off the whitelist`}
                    aria-disabled={ended || undefined}
                    title={ended ? ENDED : undefined}
                    className={cn(TAP, HELD, "shrink-0 text-[color:var(--color-icon-error)]")}
                    onClick={ended ? undefined : () => remove(a)}
                  />
                </li>
              ))}
            </ul>
          </div>
          <Pager page={page} pageCount={pageCount} onChange={setPage} />
        </>
      )}
      {adding && (
        <AddWalletDialog
          current={wallets}
          onClose={() => setAdding(false)}
          onAdd={(list) => {
            const ok = add(list);
            if (ok) setAdding(false);
            return ok;
          }}
        />
      )}
    </>
  );
}

function AddWalletDialog({ current, onAdd, onClose }: { current: readonly string[]; onAdd: (wallets: string[]) => boolean; onClose: () => void }) {
  const [text, setText] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const { wallets, problem } = whitelistInputOf(text, current);
  const shown = tried ? problem : null;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (problem) {
      document.getElementById(`${id}-box`)?.focus();
      return;
    }
    if (!onAdd(wallets)) setFailed(true);
  };
  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Add New Whitelist Wallet"
      size="sm"
      sheet
      footer={
        <div className="grid grid-cols-2 gap-6">
          <Button type="button" hierarchy="secondary" size="lg" className={TAP} onClick={onClose}>
            Back
          </Button>
          <Button type="submit" form={`${id}-form`} hierarchy="primary" size="lg" className={cn(TAP, HELD)} aria-disabled={(tried && !!problem) || undefined}>
            Add Wallet
          </Button>
        </div>
      }
    >
      <form id={`${id}-form`} onSubmit={submit} noValidate className="relative flex flex-col gap-3">
        <label htmlFor={`${id}-box`} className="sr-only">
          Wallet addresses
        </label>
        <Textarea
          id={`${id}-box`}
          value={text}
          onValueChange={setText}
          placeholder="Input Wallet Address here"
          rows={7}
          invalid={!!shown}
          aria-invalid={!!shown || undefined}
          aria-describedby={`${id}-help${shown ? ` ${id}-err` : ""}`}
        />
        <span id={`${id}-help`} className="text-sm leading-sm text-text-secondary">
          Type a wallet address. Put a comma (,) between addresses to add more than one.
        </span>
        {shown && (
          <span id={`${id}-err`} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
            {shown}
          </span>
        )}
        {failed && (
          <span role="alert" className="text-sm leading-sm text-text-error">
            This browser&rsquo;s storage is full, so the wallets weren&rsquo;t added. Free some space and try again.
          </span>
        )}
      </form>
    </ModalFrame>
  );
}
