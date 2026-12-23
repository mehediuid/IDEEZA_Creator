"use client";

// Campaign Details › Phase (Figma Super Admin V2 › ICO: the empty tab 13013:41195 / 13034:52363, the table
// 73:25340, its All ▾ filter 250:70367, the row menus 74:18798 / 74:19633, Add New Phase 74:20516 and Edit
// Phase 13040:78345), in the panel's own parts.
// - Toolbar: Search by phase name; the status chip (All · Active · Inactive; it names what it filters,
//   "Status", where the Figma wrote only "All"); Add New Phase (secondary: the page's one brand fill is
//   Deposit Tokens).
// - The table: Phase Name · Token Address (the payment coin's address on the campaign's blockchain, short,
//   with copy) · General Price · Whitelist Price (each per $IDZ, in the phase's coin) · Status (Active green,
//   Inactive amber) · ⋮ Edit · the other state (Active on an Inactive phase, Inactive on an Active one: the
//   Figma's first menu offered "Inactive" on an Inactive row). One phase sells at a time: making one Active
//   makes the one that was Inactive. 9 rows a page.
// - Add New Phase / Edit Phase: Phase Name, Preferred Currency (the blockchain's ERC-20 tokens; locked when
//   editing, as drawn), General Price (Per $IDZ), Whitelist Price (Per $IDZ); Cancel · Add Now / Update.
// - Empty: the Figma's box with its words made about phases ("No phases yet", "Please add a new phase.");
//   an ended sale takes no new phase and no change (greyed, with why).

import * as React from "react";
import { Add01Icon, Folder02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, ModalFrame, SearchInput, SelectMenu, StateCard, TextInput, type MenuItem, type SelectOption } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { Field } from "@/components/projects/details/contributors/parts";
import {
  EMPTY_PHASE_DRAFT,
  icoStatusOf,
  phaseOfDraft,
  phaseProblemsOf,
  withIco,
  withPhase,
  withPhaseActive,
  type IcoCampaign,
  type IcoPhase,
  type PhaseDraft,
} from "@/lib/admin/ico";
import { fieldsOf } from "@/lib/admin/tokens";
import { cn } from "@/lib/utils";
import { CopyAddress, RowMenu, usePagedBy } from "../../chain/chain-parts";
import { networkHoldOf } from "@/lib/admin/chains";
import { useNetworks } from "../../chain/use-chain-stores";
import { HELD, HeldButton, PHASES_PER_PAGE, TAP, stampNow, type TabProps } from "./ico-parts";

const ENDED = "The sale has ended, so its phases can't change.";
const STATUS_WORDS = ["Active", "Inactive"] as const;

/** "0.025065 USDT": a price per $IDZ in the phase's coin, up to 6 decimals. */
export const priceWords = (n: number, coin: string) => `${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 })} ${coin}`;

export function PhaseTab({ c, now, change }: TabProps) {
  const networks = useNetworks().rows;
  const [q, setQ] = React.useState("");
  const [status, setStatus] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<{ editing: IcoPhase | null } | null>(null);
  const ended = icoStatusOf(c, now) === "expired";
  const held = ended ? ENDED : networks ? networkHoldOf(networks, c.networkId) : null;
  const network = networks?.find((n) => n.id === c.networkId) ?? null;
  const tokens = network?.tokens ?? [];

  const listed = React.useMemo(() => {
    const t = q.trim().toLowerCase();
    return c.phases.filter((p) => (!t || p.name.toLowerCase().includes(t)) && (!status || (status === "Active") === p.active));
  }, [c.phases, q, status]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, PHASES_PER_PAGE, `${q}|${status}`);

  const addressOf = (p: IcoPhase) => tokens.find((t) => t.symbol === p.currency)?.address ?? null;
  const columns: readonly Column<IcoPhase>[] = [
    { key: "name", label: "Phase Name", cell: (p) => p.name, className: "min-w-[160px]" },
    {
      key: "address",
      label: "Token Address",
      cell: (p) => {
        const a = addressOf(p);
        return a ? <CopyAddress address={a} what={`${p.currency} token address`} /> : <span className="text-text-tertiary">—</span>;
      },
    },
    { key: "general", label: "General Price", cell: (p) => <span className="whitespace-nowrap tabular-nums">{priceWords(p.generalPrice, p.currency)}</span> },
    {
      key: "whitelist",
      label: "Whitelist Price",
      cell: (p) => <span className="whitespace-nowrap tabular-nums">{priceWords(p.whitelistPrice, p.currency)}</span>,
    },
    { key: "status", label: "Status", cell: (p) => <Badge tone={p.active ? "success" : "warning"}>{p.active ? "Active" : "Inactive"}</Badge> },
  ];

  const toggle = (p: IcoPhase) => {
    const was = c.phases.find((x) => x.active && x.id !== p.id) ?? null;
    const next = withPhaseActive(c, p.id, !p.active, fieldsOf(now).day, stampNow());
    const words = p.active
      ? `${p.name} is Inactive: nothing sells in ${c.name} until a phase is Active.`
      : `${p.name} is Active${was ? `; ${was.name} is Inactive now` : ""}.`;
    change((s) => withIco(s, next), words);
  };
  const menuOf = (p: IcoPhase) => {
    const items: MenuItem[] = [
      { id: "edit", label: "Edit", disabled: !!held, hint: held ?? undefined, onSelect: () => setForm({ editing: p }) },
      { id: "toggle", label: p.active ? "Inactive" : "Active", disabled: !!held, hint: held ?? undefined, onSelect: () => toggle(p) },
    ];
    return <RowMenu label={`Actions for ${p.name}`} items={items} />;
  };

  const addHeld = ended ? "The sale has ended, so it takes no new phase." : held;
  const add = (
    <HeldButton held={addHeld} hierarchy="secondary" size="md" iconLeading={<Icon icon={Add01Icon} size={16} />} onClick={() => setForm({ editing: null })}>
      Add New Phase
    </HeldButton>
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
        <SearchInput
          value={q}
          onValueChange={setQ}
          onClear={() => setQ("")}
          placeholder="Search by phase name"
          aria-label="Search by phase name"
          containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
        />
        <div className="flex flex-wrap items-center gap-4">
          <FilterMenu name="Status" mode="one" anyLabel="All" options={STATUS_WORDS} value={status} onChange={setStatus} />
          {add}
        </div>
      </div>
      {c.phases.length === 0 ? (
        <div className="flex justify-center rounded-xl border border-solid border-border-subtle px-8 py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={Folder02Icon} size={32} />}
            title="No phases yet"
            body="Please add a new phase. A phase sets what buyers pay for one $IDZ."
            action={add}
          />
        </div>
      ) : listed.length === 0 ? (
        <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
          <p className="m-0 text-md leading-md text-text-primary">
            {q.trim() ? `No phases match “${q.trim()}”${status ? ` with the status ${status}` : ""}.` : `No ${status} phases.`}
          </p>
          <Button
            type="button"
            hierarchy="secondary"
            size="md"
            className={TAP}
            onClick={() => {
              setQ("");
              setStatus(null);
            }}
          >
            Clear filters
          </Button>
        </div>
      ) : (
        <>
          <DataTable<IcoPhase> caption={`The phases of ${c.name}`} columns={columns} rows={pageRows} rowKey={(p) => p.id} menuOf={menuOf} />
          <Pager page={page} pageCount={pageCount} onChange={setPage} />
        </>
      )}
      {form && (
        <PhaseDialog
          c={c}
          editing={form.editing}
          tokens={tokens.map((t) => ({ value: t.symbol, label: t.symbol, sub: t.name }))}
          onClose={() => setForm(null)}
          onSave={(p) => {
            const ok = change(
              (s) => withIco(s, withPhase(c, p, stampNow())),
              form.editing ? `Changes to ${p.name} are saved.` : `${p.name} is added to ${c.name}. Make it Active to sell in it.`,
            );
            if (ok) setForm(null);
            return ok;
          }}
        />
      )}
    </>
  );
}

type PhaseKey = keyof PhaseDraft;
const ORDER: readonly PhaseKey[] = ["name", "currency", "general", "whitelist"];

function PhaseDialog({
  c,
  editing,
  tokens,
  onSave,
  onClose,
}: {
  c: IcoCampaign;
  editing: IcoPhase | null;
  tokens: SelectOption[];
  onSave: (p: IcoPhase) => boolean;
  onClose: () => void;
}) {
  const [d, setD] = React.useState<PhaseDraft>(() =>
    editing
      ? { name: editing.name, currency: editing.currency, general: String(editing.generalPrice), whitelist: String(editing.whitelistPrice) }
      : EMPTY_PHASE_DRAFT,
  );
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const problems = phaseProblemsOf(d, c, editing?.id ?? null);
  const first = ORDER.find((k) => problems[k]) ?? null;
  const show = (k: PhaseKey) => (tried ? problems[k] : undefined);
  const set = (k: PhaseKey, v: string) => setD((x) => ({ ...x, [k]: v }));
  const fid = (k: PhaseKey) => `${id}-${k}`;
  const options = editing && !tokens.some((t) => t.value === editing.currency) ? [...tokens, { value: editing.currency, label: editing.currency }] : tokens;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (first) {
      window.requestAnimationFrame(() => document.getElementById(fid(first))?.focus());
      return;
    }
    if (!onSave(phaseOfDraft(d, editing, stampNow()))) setFailed(true);
  };
  const price = (k: "general" | "whitelist", label: string, placeholder: string) => (
    <Field label={label} htmlFor={fid(k)} error={show(k)} errorId={`${fid(k)}-err`}>
      <TextInput
        id={fid(k)}
        size="lg"
        inputMode="decimal"
        autoComplete="off"
        value={d[k]}
        onValueChange={(v) => set(k, v)}
        placeholder={placeholder}
        suffix={d.currency || undefined}
        invalid={!!show(k)}
        aria-invalid={!!show(k) || undefined}
        aria-describedby={show(k) ? `${fid(k)}-err` : undefined}
      />
    </Field>
  );

  return (
    <ModalFrame
      open
      onClose={onClose}
      title={editing ? "Edit Phase" : "Add New Phase"}
      size="sm"
      sheet
      footer={
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-6">
            <Button type="button" hierarchy="secondary" size="lg" className={TAP} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              form={`${id}-form`}
              hierarchy="primary"
              size="lg"
              className={cn(TAP, HELD)}
              aria-disabled={!!first || undefined}
              aria-describedby={first ? `${id}-reason` : undefined}
            >
              {editing ? "Update" : "Add Now"}
            </Button>
          </div>
          {first && (
            <span id={`${id}-reason`} className="text-right text-sm leading-sm text-text-secondary">
              {tried ? "Fix the fields marked above." : problems[first]}
            </span>
          )}
        </div>
      }
    >
      <form id={`${id}-form`} onSubmit={submit} noValidate className="relative flex flex-col gap-8">
        {failed && (
          <p role="alert" className="m-0 text-sm leading-sm text-text-error">
            This browser&rsquo;s storage is full, so the phase wasn&rsquo;t saved. Free some space and try again.
          </p>
        )}
        <Field label="Phase Name" htmlFor={fid("name")} error={show("name")} errorId={`${fid("name")}-err`}>
          <TextInput
            id={fid("name")}
            size="lg"
            autoComplete="off"
            maxLength={40}
            value={d.name}
            onValueChange={(v) => set("name", v)}
            placeholder="Type name"
            invalid={!!show("name")}
            aria-invalid={!!show("name") || undefined}
            aria-describedby={show("name") ? `${fid("name")}-err` : undefined}
          />
        </Field>
        <SelectMenu
          id={fid("currency")}
          label="Preferred Currency"
          placeholder="Select Currency"
          value={d.currency || null}
          onChange={(v) => set("currency", v)}
          options={options}
          disabled={!!editing || options.length === 0}
          hint={
            editing
              ? "Buyers in this phase pay in this coin, so it stays."
              : options.length === 0
                ? "This blockchain has no ERC-20 token yet. Add one on Blockchain Network."
                : undefined
          }
          error={show("currency")}
        />
        {price("general", "General Price (Per $IDZ)", "Type General Price")}
        {price("whitelist", "Whitelist Price (Per $IDZ)", "Type Whitelist Price")}
      </form>
    </ModalFrame>
  );
}
