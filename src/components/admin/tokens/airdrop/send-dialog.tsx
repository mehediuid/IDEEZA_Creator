"use client";

// Tokens › Airdrop › Send Airdrops (Figma 196:82764 … 207:34289) and Deposit to Contract (12864:20469), in the
// panel's dialog and form parts. The popup keeps its height and scrolls between its fixed head and foot
// (the Figma's "Form Fixed Size" 12768:211284 / 12768:212798).
// - Two tabs, System User · Outside User (the Figma's "Out Side User"), each with its Blockchain (the networks
//   on Blockchain Network; an inactive one is greyed with why) and its own cards.
// - System User card: Name (type and pick an IDEEZA user from the suggestions; the pick fills their
//   wallet), Wallet Address, Amount Of Airdrop (points), Amount Of $IDZ Token (the same number, read only:
//   "1 Airdrop point = 1 $IDZ"). These people claim from IDEEZA in the app.
// - Outside User: Admin Wallet Address (the connected wallet, read only; Connect Wallet while none is),
//   Deployed Contract Address (the airdrop contract on that network: "Create Contract Address" until there
//   is one), "Deposited Token" (what the contract still holds) with "Deposit Token" → Deposit to Contract
//   (at most what IDEEZA's wallet holds on that network). Card: Name, Email, Phone Number, Address
//   (optional), Wallet Address, Amount of IDZ Token. They claim from the contract, so Send is held while the
//   cards ask for more than it holds.
// - "+ Send Another Airdrops" adds a card (✕ on each once there are two; up to 20). Cancel · Send on the
//   right; Send held, with why, until the tab is right. Creating the contract and depositing act on the
//   chain, so they connect the wallet first when none is.

import * as React from "react";
import { Cancel01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, IconButton, ModalFrame, PillTabs, SelectMenu, TextInput } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import {
  CARDS_MAX,
  EMPTY_OUTSIDE_CARD,
  EMPTY_SYSTEM_CARD,
  contractBalanceOf,
  contractOfNetwork,
  outsideCardProblemsOf,
  systemCardProblemsOf,
  systemPeopleOf,
  type AirdropStore,
  type OutsideCard,
  type SystemCard,
} from "@/lib/admin/airdrop";
import type { ChainNetwork } from "@/lib/admin/chains";
import { countWords, idzWords } from "@/lib/admin/tokens";
import { cn } from "@/lib/utils";
import { CopyText, HELD, TAP } from "../../presell/presell-parts";
import { WalletLine } from "../connect-wallet";
import { useTokenWallet } from "../use-token-stores";

export type SendTab = "system" | "outside";
const TABS = [
  { value: "system" as const, label: "System User" },
  { value: "outside" as const, label: "Outside User" },
];

const pointsOf = (t: string) => {
  const v = t.replace(/,/g, "").trim();
  return /^\d+$/.test(v) ? Number(v) : 0;
};

/** Why the open tab can't be sent yet, or null. */
export function sendProblemOf(
  tab: SendTab,
  networkId: string | null,
  system: readonly SystemCard[],
  outside: readonly OutsideCard[],
  store: AirdropStore,
  networks: readonly ChainNetwork[],
): string | null {
  const net = networks.find((n) => n.id === networkId);
  if (!net) return "Select the blockchain first.";
  if (net.status !== "active") return `${net.name} is inactive on Blockchain Network.`;
  if (tab === "system") {
    const i = system.findIndex((c) => Object.keys(systemCardProblemsOf(c)).length > 0);
    return i < 0 ? null : `${system.length > 1 ? `Airdrop ${i + 1}: ` : ""}${Object.values(systemCardProblemsOf(system[i]))[0]}`;
  }
  if (!contractOfNetwork(store, net.id)) return `Create the contract address on ${net.name} first.`;
  const i = outside.findIndex((c) => Object.keys(outsideCardProblemsOf(c)).length > 0);
  if (i >= 0) return `${outside.length > 1 ? `Airdrop ${i + 1}: ` : ""}${Object.values(outsideCardProblemsOf(outside[i]))[0]}`;
  const want = outside.reduce((n, c) => n + pointsOf(c.points), 0);
  const have = contractBalanceOf(store, net.id);
  if (want > have) return `These airdrops need ${idzWords(want)}; the contract holds ${idzWords(have)}. Deposit more first.`;
  return null;
}

export function SendAirdropsDialog({
  store,
  networks,
  covered,
  onSend,
  onCreateContract,
  onDeposit,
  onConnect,
  onClose,
}: {
  store: AirdropStore;
  networks: readonly ChainNetwork[];
  covered: boolean;
  /** False when this browser refused the write. */
  onSend: (tab: SendTab, networkId: string, system: SystemCard[], outside: OutsideCard[]) => boolean;
  onCreateContract: (networkId: string) => void;
  onDeposit: (networkId: string) => void;
  onConnect: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = React.useState<SendTab>("system");
  const [networkId, setNetworkId] = React.useState<string | null>(null);
  const [system, setSystem] = React.useState<SystemCard[]>([EMPTY_SYSTEM_CARD]);
  const [outside, setOutside] = React.useState<OutsideCard[]>([EMPTY_OUTSIDE_CARD]);
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const problem = sendProblemOf(tab, networkId, system, outside, store, networks);
  const cards = tab === "system" ? system.length : outside.length;
  const full = cards >= CARDS_MAX;

  const options = networks.map((n) => ({
    value: n.id,
    label: n.name,
    disabled: n.status !== "active",
    sub: n.status !== "active" ? "Inactive on Blockchain Network" : `Chain ID ${n.chainId}`,
  }));

  const send = () => {
    setTried(true);
    if (problem || !networkId) return;
    if (!onSend(tab, networkId, system, outside)) setFailed(true);
  };

  const addCard = () => {
    if (full) return;
    if (tab === "system") setSystem((c) => [...c, EMPTY_SYSTEM_CARD]);
    else setOutside((c) => [...c, EMPTY_OUTSIDE_CARD]);
  };

  const foot = (
    <div className="flex w-full flex-col items-end gap-3">
      <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
        <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="button"
          hierarchy="primary"
          size="md"
          className={cn(TAP, HELD)}
          aria-disabled={!!problem || undefined}
          aria-describedby={problem ? `${id}-reason` : undefined}
          onClick={send}
        >
          Send
        </Button>
      </div>
      {problem && (
        <span
          id={`${id}-reason`}
          role={tried ? "alert" : undefined}
          className={cn("text-right text-sm leading-sm", tried ? "text-[color:var(--color-input-error-text)]" : "text-text-secondary")}
        >
          {problem}
        </span>
      )}
    </div>
  );

  return (
    <ModalFrame open onClose={onClose} title="Send Airdrops" size="sm" sheet covered={covered} footer={foot} bodyClassName="md:max-h-[560px]">
      <div className="flex flex-col gap-8">
        {failed && (
          <Banner tone="error">This browser&rsquo;s storage is full, so the airdrops weren&rsquo;t sent. Free some space in it, then send again.</Banner>
        )}
        <PillTabs<SendTab>
          label="Who the airdrops go to"
          items={TABS}
          value={tab}
          onChange={(v) => {
            setTab(v);
            setTried(false);
          }}
          panelId={`${id}-panel`}
          idOf={(v) => `${id}-tab-${v}`}
          className="[&>*]:flex-1"
        />
        <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${tab}`} className="flex flex-col gap-8">
          <SelectMenu<string>
            id={`${id}-chain`}
            label="Blockchain"
            placeholder="Select blockchain"
            value={networkId}
            onChange={setNetworkId}
            options={options}
          />

          {tab === "outside" && (
            <ContractRows store={store} networkId={networkId} networks={networks} onCreate={onCreateContract} onDeposit={onDeposit} onConnect={onConnect} />
          )}

          {tab === "system"
            ? system.map((c, i) => (
                <SystemCardFields
                  key={i}
                  n={i + 1}
                  card={c}
                  removable={system.length > 1}
                  tried={tried}
                  onChange={(next) => setSystem((all) => all.map((x, j) => (j === i ? next : x)))}
                  onRemove={() => setSystem((all) => all.filter((_, j) => j !== i))}
                />
              ))
            : outside.map((c, i) => (
                <OutsideCardFields
                  key={i}
                  n={i + 1}
                  card={c}
                  removable={outside.length > 1}
                  tried={tried}
                  onChange={(next) => setOutside((all) => all.map((x, j) => (j === i ? next : x)))}
                  onRemove={() => setOutside((all) => all.filter((_, j) => j !== i))}
                />
              ))}

          <div className="flex flex-col gap-2">
            <Button
              type="button"
              hierarchy="outline-brand"
              size="md"
              className={cn("w-full", TAP, HELD)}
              iconLeading={<Icon icon={PlusSignIcon} size={16} />}
              aria-disabled={full || undefined}
              aria-describedby={full ? `${id}-full` : undefined}
              onClick={addCard}
            >
              Send Another Airdrops
            </Button>
            {full && (
              <span id={`${id}-full`} className="text-sm leading-sm text-text-secondary">
                Up to {CARDS_MAX} airdrops at a time. Send these, then add more.
              </span>
            )}
          </div>
        </div>
      </div>
    </ModalFrame>
  );
}

// ── The contract rows (Outside User) ────────────────────────────────────────

function ContractRows({
  store,
  networkId,
  networks,
  onCreate,
  onDeposit,
  onConnect,
}: {
  store: AirdropStore;
  networkId: string | null;
  networks: readonly ChainNetwork[];
  onCreate: (networkId: string) => void;
  onDeposit: (networkId: string) => void;
  onConnect: () => void;
}) {
  const { connected, address } = useTokenWallet();
  const id = React.useId();
  const net = networks.find((n) => n.id === networkId) ?? null;
  const contract = net ? contractOfNetwork(store, net.id) : null;
  const held = !net ? "Select the blockchain first." : net.status !== "active" ? `${net.name} is inactive on Blockchain Network.` : null;
  return (
    <>
      <Field label="Admin Wallet Address" htmlFor={connected && address ? `${id}-admin` : undefined}>
        {connected && address ? (
          <TextInput id={`${id}-admin`} size="lg" value={address} readOnly className="font-mono" containerClassName="bg-bg-subtle" />
        ) : (
          <span className="flex items-center gap-4 text-md leading-md text-text-secondary">
            <WalletLine onConnect={onConnect} />
            <span>The wallet the contract is made and filled from.</span>
          </span>
        )}
      </Field>
      {contract ? (
        <div className="flex flex-col gap-3">
          <Field label="Deployed Contract Address" htmlFor={`${id}-contract`}>
            <TextInput id={`${id}-contract`} size="lg" value={contract.address} readOnly className="font-mono" containerClassName="bg-bg-subtle" />
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-md leading-md text-text-primary">
              <span>
                Deposited Token: <span className="font-medium tabular-nums">{idzWords(contractBalanceOf(store, contract.networkId))}</span>
              </span>
              <CopyText value={contract.address} what="Contract address" />
            </span>
            <Button type="button" hierarchy="tonal" size="sm" className={TAP} onClick={() => onDeposit(contract.networkId)}>
              Deposit Token
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="text-md leading-md text-[color:var(--color-input-label)]">Deployed Contract Address</span>
            <Button
              type="button"
              hierarchy="tonal"
              size="sm"
              className={cn(TAP, HELD)}
              aria-disabled={!!held || undefined}
              aria-describedby={held ? `${id}-held` : `${id}-note`}
              onClick={() => net && !held && onCreate(net.id)}
            >
              Create Contract Address
            </Button>
          </div>
          <span id={held ? `${id}-held` : `${id}-note`} className="text-sm leading-sm text-[color:var(--color-input-helper)]">
            {held ?? `No airdrop contract on ${net?.name} yet. People outside IDEEZA claim from it.`}
          </span>
        </div>
      )}
    </>
  );
}

// ── The cards ────────────────────────────────────────────────────────────────

function CardFrame({ n, removable, onRemove, children }: { n: number; removable: boolean; onRemove: () => void; children: React.ReactNode }) {
  return (
    <fieldset className="relative m-0 flex min-w-0 flex-col gap-6 rounded-xl border border-solid border-border px-8 pb-8 pt-6">
      <legend className="sr-only">Airdrop {n}</legend>
      {removable && (
        <IconButton
          type="button"
          hierarchy="ghost"
          size="sm"
          icon={<Icon icon={Cancel01Icon} size={18} />}
          aria-label={`Remove airdrop ${n}`}
          className={cn("absolute right-4 top-4", TAP)}
          onClick={onRemove}
        />
      )}
      {children}
    </fieldset>
  );
}

function SystemCardFields({
  n,
  card,
  removable,
  tried,
  onChange,
  onRemove,
}: {
  n: number;
  card: SystemCard;
  removable: boolean;
  tried: boolean;
  onChange: (c: SystemCard) => void;
  onRemove: () => void;
}) {
  const id = React.useId();
  const [touched, setTouched] = React.useState<Partial<Record<"name" | "wallet" | "points", boolean>>>({});
  const problems = systemCardProblemsOf(card);
  const shown = (k: "name" | "wallet" | "points") => (tried || touched[k] ? problems[k] : undefined);
  const touch = (k: "name" | "wallet" | "points") => setTouched((t) => ({ ...t, [k]: true }));
  const points = pointsOf(card.points);
  return (
    <CardFrame n={n} removable={removable} onRemove={onRemove}>
      <NameSuggest card={card} error={shown("name")} onBlur={() => touch("name")} onChange={onChange} />
      <Field label="Wallet Address" htmlFor={`${id}-wallet`} error={shown("wallet")} errorId={`${id}-wallet-err`}>
        <TextInput
          id={`${id}-wallet`}
          size="lg"
          value={card.wallet}
          onValueChange={(v) => onChange({ ...card, wallet: v })}
          onBlur={() => touch("wallet")}
          placeholder="Type user wallet address"
          className="font-mono"
          spellCheck={false}
          autoComplete="off"
          invalid={!!shown("wallet")}
          aria-invalid={!!shown("wallet") || undefined}
          aria-describedby={shown("wallet") ? `${id}-wallet-err` : undefined}
        />
      </Field>
      <Field label="Amount Of Airdrop" htmlFor={`${id}-points`} error={shown("points")} errorId={`${id}-points-err`}>
        <TextInput
          id={`${id}-points`}
          size="lg"
          inputMode="numeric"
          value={card.points}
          onValueChange={(v) => onChange({ ...card, points: v })}
          onBlur={() => touch("points")}
          placeholder="Type amount of airdrop point"
          suffix="Points"
          invalid={!!shown("points")}
          aria-invalid={!!shown("points") || undefined}
          aria-describedby={shown("points") ? `${id}-points-err` : undefined}
        />
      </Field>
      <Field label="Amount Of $IDZ Token" htmlFor={`${id}-idz`} hint="1 Airdrop point = 1 $IDZ" hintId={`${id}-rate`}>
        <TextInput
          id={`${id}-idz`}
          size="lg"
          value={points ? countWords(points) : ""}
          readOnly
          placeholder="e.g. 100"
          suffix="$IDZ"
          aria-describedby={`${id}-rate`}
          containerClassName="bg-bg-subtle"
        />
      </Field>
    </CardFrame>
  );
}

const PEOPLE_SHOWN = 6;

/** Name: type, then pick an IDEEZA user from the suggestions (the Figma's list under the field); the pick
 *  fills their wallet. A combobox: ↓ ↑ move, Enter picks, Esc closes. */
function NameSuggest({ card, error, onBlur, onChange }: { card: SystemCard; error?: string; onBlur: () => void; onChange: (c: SystemCard) => void }) {
  const people = React.useMemo(() => systemPeopleOf(), []);
  const id = React.useId();
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const q = card.name.trim().toLowerCase();
  const matches = React.useMemo(() => {
    const hits = q ? people.filter((p) => p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)) : people;
    return hits.slice(0, PEOPLE_SHOWN);
  }, [people, q]);
  const shown = open && matches.length > 0 && card.person === null;
  const pick = (p: (typeof people)[number]) => {
    onChange({ ...card, person: p.person, name: p.name, wallet: p.wallet });
    setOpen(false);
  };
  return (
    <Field
      label="Name"
      htmlFor={`${id}-name`}
      error={error}
      errorId={`${id}-name-err`}
      hint={card.person !== null ? people.find((p) => p.person === card.person)?.email : undefined}
      hintId={`${id}-name-hint`}
    >
      <div className="relative">
        <TextInput
          id={`${id}-name`}
          size="lg"
          role="combobox"
          aria-expanded={shown}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={shown ? `${id}-opt-${active}` : undefined}
          value={card.name}
          onValueChange={(v) => {
            onChange({ ...card, name: v, person: null });
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            setOpen(false);
            onBlur();
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setActive((a) => Math.min(a + 1, matches.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter" && shown) {
              e.preventDefault();
              const p = matches[active];
              if (p) pick(p);
            } else if (e.key === "Escape" && shown) {
              e.preventDefault();
              setOpen(false);
            }
          }}
          placeholder="Type user name"
          autoComplete="off"
          invalid={!!error}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? `${id}-name-err` : card.person !== null ? `${id}-name-hint` : undefined}
        />
        {shown && (
          <ul
            id={`${id}-list`}
            role="listbox"
            aria-label="IDEEZA users"
            className="absolute inset-x-0 top-full z-dropdown mt-2 flex flex-col overflow-hidden rounded-lg border border-solid border-border bg-bg-surface p-2 shadow-3"
          >
            {matches.map((p, i) => (
              <li
                key={p.person}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(p);
                }}
                onMouseEnter={() => setActive(i)}
                className={cn("flex cursor-pointer flex-col rounded-md px-5 py-3", i === active && "bg-bg-subtle")}
              >
                <span className="text-md leading-md text-text-primary">{p.name}</span>
                <span className="text-sm leading-sm text-text-secondary">{p.email}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Field>
  );
}

function OutsideCardFields({
  n,
  card,
  removable,
  tried,
  onChange,
  onRemove,
}: {
  n: number;
  card: OutsideCard;
  removable: boolean;
  tried: boolean;
  onChange: (c: OutsideCard) => void;
  onRemove: () => void;
}) {
  const id = React.useId();
  const [touched, setTouched] = React.useState<Partial<Record<keyof OutsideCard, boolean>>>({});
  const problems = outsideCardProblemsOf(card);
  const shown = (k: keyof OutsideCard) => (tried || touched[k] ? problems[k] : undefined);
  const field = (k: keyof OutsideCard, label: string, placeholder: string, extra?: Partial<React.ComponentProps<typeof TextInput>>) => (
    <Field label={label} htmlFor={`${id}-${k}`} error={shown(k)} errorId={`${id}-${k}-err`}>
      <TextInput
        id={`${id}-${k}`}
        size="lg"
        value={card[k]}
        onValueChange={(v) => onChange({ ...card, [k]: v })}
        onBlur={() => setTouched((t) => ({ ...t, [k]: true }))}
        placeholder={placeholder}
        autoComplete="off"
        invalid={!!shown(k)}
        aria-invalid={!!shown(k) || undefined}
        aria-describedby={shown(k) ? `${id}-${k}-err` : undefined}
        {...extra}
      />
    </Field>
  );
  return (
    <CardFrame n={n} removable={removable} onRemove={onRemove}>
      {field("name", "Name", "Type user name")}
      {field("email", "Email", "Type user email address", { type: "email", inputMode: "email" })}
      {field("phone", "Phone Number", "e.g. +8812454654564", { type: "tel", inputMode: "tel" })}
      {field("address", "Address (optional)", "Type user address")}
      {field("wallet", "Wallet Address", "Type user wallet address", { className: "font-mono", spellCheck: false })}
      {field("points", "Amount of IDZ Token", "e.g. 100", { inputMode: "numeric", suffix: "$IDZ" })}
    </CardFrame>
  );
}

// ── Deposit to Contract ──────────────────────────────────────────────────────

export function DepositDialog({
  network,
  room,
  covered,
  onConfirm,
  onClose,
}: {
  network: ChainNetwork;
  /** What IDEEZA's wallet holds on this network (treasuryOf). */
  room: number;
  covered: boolean;
  onConfirm: (amount: number) => boolean;
  onClose: () => void;
}) {
  const [text, setText] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const v = text.replace(/,/g, "").trim();
  const problem = !v
    ? "Type how many $IDZ to deposit."
    : !/^\d+$/.test(v) || Number(v) <= 0
      ? "A whole number of tokens above 0."
      : Number(v) > room
        ? `IDEEZA's wallet holds ${idzWords(room)} on ${network.name}.`
        : null;
  const shown = tried ? problem : null;
  const confirm = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (problem) return;
    if (!onConfirm(Number(v))) setFailed(true);
  };
  return (
    <ModalFrame open onClose={onClose} title="Deposit to Contract" size="sm" sheet covered={covered}>
      <form onSubmit={confirm} noValidate className="flex flex-col gap-8">
        <Field
          label="Enter the amount you want to deposit into the contract"
          htmlFor={`${id}-amount`}
          error={shown ?? (failed ? "This browser's storage is full, so the deposit wasn't kept." : null)}
          errorId={`${id}-err`}
          hint={`IDEEZA's wallet holds ${idzWords(room)} on ${network.name}.`}
          hintId={`${id}-hint`}
        >
          <TextInput
            id={`${id}-amount`}
            size="lg"
            inputMode="numeric"
            value={text}
            onValueChange={setText}
            placeholder="Enter amount"
            suffix="$IDZ"
            invalid={!!shown}
            aria-invalid={!!shown || undefined}
            aria-describedby={shown ? `${id}-err` : `${id}-hint`}
            autoFocus
          />
        </Field>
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
              Confirm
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
