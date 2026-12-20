"use client";

// Blockchain Network's "Create New Blockchain Network" drawer (Figma 2324:459881, 2370:13111, 2373:13194)
// and the same drawer to edit one (the Figma draws no edit frame: its title and button say Edit / Save
// changes). The DS Drawer docked at the right (a full screen on a phone), its header staying on top while
// the form scrolls (the Figma's frame 7), as Investor › Contact's Add investor:
// - General: the Figma's ten fields in its order, two columns from a 480 px drawer — Block chain network
//   Name, Symbol, Chain Id, ERC 721, ERC 721 Marketplace, Block Explorer Name, Block Explorer URL, Public
//   NFT Price, Slug, Active Chain Name — with real examples for the Figma's "eg." placeholders.
// - ERC-20 Tokens (the Figma's "ERC Token" / "ERC"): a grey block of ERC-20 Token entries, each with its
//   remove ✕ and ERC-20 Name · ERC Symbol · ERC Address, then "Add New ERC-20 Token".
// - "Join to Exclusive Group", then the Figma's one full-width button (no Cancel: ✕ closes). It stays
//   held while something is missing, saying what; pressed then, every field says its own problem
//   (lib/admin/chains.ts networkProblemsOf) and the first one takes focus.

import * as React from "react";
import { Cancel01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, Drawer, IconButton, TextInput } from "@/components/ideeza";
import { CheckRow } from "@/components/messages/choice";
import { Field } from "@/components/projects/details/contributors/parts";
import { blankToken, hasProblems, networkProblemsOf, type ChainNetwork, type NetworkDraft, type NetworkField, type NetworkProblems, type TokenDraft } from "@/lib/admin/chains";
import { cn } from "@/lib/utils";
import { HELD, TAP } from "./chain-parts";

const H3 = "m-0 text-md font-semibold leading-md text-text-primary";
/** Two fields side by side from a 480 px drawer, one under the other below it. */
const PAIR = "grid grid-cols-1 gap-8 [@container(min-width:480px)]:grid-cols-2";

type FieldSpec = { key: NetworkField; label: string; placeholder: string; inputMode?: "numeric" | "decimal" | "url"; mono?: boolean };

/** The Figma's General fields, in its order. */
const GENERAL: readonly FieldSpec[] = [
  { key: "name", label: "Block chain network Name", placeholder: "e.g. Base Sepolia (Testnet)" },
  { key: "symbol", label: "Symbol", placeholder: "e.g. ETH" },
  { key: "chainId", label: "Chain Id", placeholder: "e.g. 84532", inputMode: "numeric" },
  { key: "erc721", label: "ERC 721", placeholder: "e.g. 0x5f27…b256", mono: true },
  { key: "erc721Market", label: "ERC 721 Marketplace", placeholder: "e.g. 0x5f27…b256", mono: true },
  { key: "explorerName", label: "Block Explorer Name", placeholder: "e.g. Basescan" },
  { key: "explorerUrl", label: "Block Explorer URL", placeholder: "e.g. https://sepolia.basescan.org", inputMode: "url" },
  { key: "publicNftPrice", label: "Public NFT Price", placeholder: "e.g. 0.1", inputMode: "decimal" },
  { key: "slug", label: "Slug", placeholder: "e.g. base-sepolia" },
  { key: "activeChain", label: "Active Chain Name", placeholder: "e.g. base-sepolia-testnet" },
];

const TOKEN_FIELDS: readonly { key: "name" | "symbol" | "address"; label: string; placeholder: string }[] = [
  { key: "name", label: "ERC-20 Name", placeholder: "e.g. USD Coin" },
  { key: "symbol", label: "ERC Symbol", placeholder: "e.g. USDC" },
  { key: "address", label: "ERC Address", placeholder: "e.g. 0x5f27…b256" },
];

/** The first problem, in the form's order (what the held button says). */
function firstProblemOf(p: NetworkProblems, tokens: readonly TokenDraft[]): string | null {
  for (const f of GENERAL) if (p[f.key]) return `${f.label}: ${p[f.key]}`;
  for (const [i, t] of tokens.entries()) {
    const tp = p.tokens?.[t.id];
    if (!tp) continue;
    for (const f of TOKEN_FIELDS) if (tp[f.key]) return `ERC-20 Token ${i + 1}, ${f.label}: ${tp[f.key]}`;
  }
  return null;
}

export function NetworkFormDrawer({
  initial,
  editing,
  rows,
  onSave,
  onClose,
}: {
  initial: NetworkDraft;
  /** The network being edited, or null to create one. */
  editing: ChainNetwork | null;
  /** Every network (a name, chain id and slug are each one network's). */
  rows: readonly ChainNetwork[];
  /** False when the browser refused the write: the drawer stays open and says so. */
  onSave: (d: NetworkDraft) => boolean;
  onClose: () => void;
}) {
  const id = React.useId();
  const [draft, setDraft] = React.useState<NetworkDraft>(initial);
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const nextToken = React.useRef(initial.tokens.length + 1);
  const formRef = React.useRef<HTMLFormElement>(null);

  const problems = networkProblemsOf(draft, rows, editing?.id ?? null);
  const ok = !hasProblems(problems);
  const reason = ok ? null : tried ? "Fix the fields marked above." : (firstProblemOf(problems, draft.tokens) ?? "Fill in every field.");
  const set = <K extends keyof NetworkDraft>(k: K, v: NetworkDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const setToken = (tid: string, patch: Partial<TokenDraft>) => setDraft((d) => ({ ...d, tokens: d.tokens.map((t) => (t.id === tid ? { ...t, ...patch } : t)) }));
  const words = editing ? { title: "Edit Blockchain Network", submit: "Save changes" } : { title: "Create New Blockchain Network", submit: "Create New Blockchain Network" };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!ok) {
      // The first field that says what is wrong takes focus (and comes into view), after the errors render.
      window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    if (!onSave(draft)) setFailed(true);
  };

  const input = (fid: string, label: string, value: string, onValue: (v: string) => void, err: string | undefined, props: React.ComponentProps<typeof TextInput>, hint?: string) => (
    <Field key={fid} label={label} htmlFor={fid} error={err} errorId={`${fid}-err`} hint={hint}>
      <TextInput
        id={fid}
        size="lg"
        value={value}
        onValueChange={onValue}
        autoComplete="off"
        spellCheck={false}
        invalid={!!err}
        aria-invalid={!!err || undefined}
        aria-describedby={err ? `${fid}-err` : undefined}
        {...props}
      />
    </Field>
  );

  return (
    <Drawer
      open
      onClose={onClose}
      title={words.title}
      footer={
        <div className="flex w-full flex-col gap-3">
          <Button
            type="submit"
            form={`${id}-form`}
            hierarchy="primary"
            size="xl"
            className={cn(TAP, HELD, "w-full")}
            aria-disabled={!ok || undefined}
            aria-describedby={reason ? `${id}-reason` : undefined}
          >
            {words.submit}
          </Button>
          {reason && (
            <span id={`${id}-reason`} className={cn("text-sm leading-sm", tried ? "text-[color:var(--color-input-error-text)]" : "text-text-secondary")}>
              {reason}
            </span>
          )}
        </div>
      }
    >
      <form id={`${id}-form`} ref={formRef} onSubmit={save} noValidate className="relative flex flex-col gap-12 [container-type:inline-size]">
        {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the network wasn&rsquo;t saved.</Banner>}

        <section className="flex flex-col gap-8">
          <h3 className={H3}>General</h3>
          <div className={PAIR}>
            {GENERAL.map((f) =>
              input(
                `${id}-${f.key}`,
                f.label,
                draft[f.key],
                (v) => set(f.key, v),
                tried ? problems[f.key] : undefined,
                { placeholder: f.placeholder, inputMode: f.inputMode, className: f.mono ? "font-mono" : undefined, maxLength: f.mono ? 42 : 80 },
                f.key === "publicNftPrice" ? `In ${draft.symbol.trim().toUpperCase() || "the network's coin"}.` : undefined,
              ),
            )}
          </div>
        </section>

        <section className="flex flex-col gap-8">
          <h3 className={H3}>ERC-20 Tokens</h3>
          <div className="flex flex-col gap-8 rounded-xl border border-solid border-border-subtle bg-bg-subtle px-8 py-8">
            {draft.tokens.length === 0 && <p className="m-0 text-md leading-md text-text-secondary">No ERC-20 tokens on this network yet.</p>}
            {draft.tokens.map((t, i) => {
              const tp = tried ? problems.tokens?.[t.id] : undefined;
              return (
                <div key={t.id} role="group" aria-labelledby={`${id}-${t.id}-title`} className="flex min-w-0 flex-col gap-6">
                  <div className="flex items-center justify-between gap-4">
                    <span id={`${id}-${t.id}-title`} className="text-md font-medium leading-md text-text-primary">{`ERC-20 Token ${i + 1}`}</span>
                    <IconButton
                      type="button"
                      hierarchy="ghost"
                      size="sm"
                      icon={<Icon icon={Cancel01Icon} size={16} />}
                      aria-label={`Remove ERC-20 Token ${i + 1}${t.symbol.trim() ? `, ${t.symbol.trim().toUpperCase()}` : ""}`}
                      className={cn(TAP, "text-[color:var(--color-icon-error)]")}
                      onClick={() => set("tokens", draft.tokens.filter((x) => x.id !== t.id))}
                    />
                  </div>
                  {TOKEN_FIELDS.map((f) =>
                    input(`${id}-${t.id}-${f.key}`, f.label, t[f.key], (v) => setToken(t.id, { [f.key]: v }), tp?.[f.key], {
                      placeholder: f.placeholder,
                      className: f.key === "address" ? "font-mono" : undefined,
                      maxLength: f.key === "address" ? 42 : 60,
                    }),
                  )}
                </div>
              );
            })}
            <Button
              type="button"
              hierarchy="secondary"
              size="md"
              className={cn(TAP, "w-full")}
              iconLeading={<Icon icon={PlusSignIcon} size={16} />}
              onClick={() => {
                const t = blankToken(nextToken.current);
                nextToken.current += 1;
                set("tokens", [...draft.tokens, t]);
              }}
            >
              Add New ERC-20 Token
            </Button>
          </div>
        </section>

        <CheckRow checked={draft.exclusiveGroup} onChange={(v) => set("exclusiveGroup", v)} label="Join to Exclusive Group" />
      </form>
    </Drawer>
  );
}
