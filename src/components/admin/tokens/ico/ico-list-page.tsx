"use client";

// Tokens › ICO › ICO Deploy (Figma Super Admin V2 › ICO 102:20815: the list 59:17070, its loading 250:87768
// and blank 1453:344076 frames, the row menus 66:15679, Pause 12930:42904, Resume 12930:44614 and Delete
// 12851:81195; Create New Campaign from 12851:81169), in the panel's own parts, laid out as Products ›
// Campaign's list.
// Shared decisions: money in dollars, tokens as counts with $IDZ; every change said in a toast with Undo
// (Close Contract asks first and has none: a closed contract can't open again); a control that can't act
// now is greyed with why; 14 rows a page, DS Skeleton while loading, a no-match line with Clear filters, the
// Figma's blank card in a DS StateCard; one brand-filled button (Add New Campaign).
// - Header "ICO Deploy", "Sample campaigns", Add New Campaign (none on the blank page, as drawn: the card
//   holds it).
// - Search by name; the table (freelance DataTable): Name · Max token sale · Token Sold · Deposited Token ·
//   Raised Amount · Referrals · Whitelist · Status (Ongoing / Expired, the pause mark while paused) · ⋮
//   (Edit · View Details · Pause or Resume · Delete, as drawn). A row opens Campaign Details.
// - Pause and Resume open the Figma's "Manage ICO Contract" (Cancel · Pause · Close Contract, or Cancel ·
//   Close Contract · Resume); Close Contract confirms first. Delete asks "Delete Campaign?" and is held
//   while buyers hold tokens from the contract or tokens are deposited in it. An ended campaign can't be
//   edited, paused or resumed (greyed, with why).

import * as React from "react";
import { Add01Icon, Delete02Icon, Folder02Icon, HelpCircleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, ConfirmDialog, IntentBadge, ModalFrame, Page, PageHeader, SearchInput, Skeleton, StateCard, type MenuItem } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import {
  closedIco,
  figuresOf,
  icoCampaignsOf,
  icoDeleteHoldOf,
  icoStatusOf,
  isPaused,
  pausedIco,
  resumedIco,
  withIco,
  withoutIco,
  type IcoCampaign,
  type IcoFigures,
} from "@/lib/admin/ico";
import { coinsOf, countWords, idzWords, usdWords } from "@/lib/admin/tokens";
import { RowMenu, usePagedBy } from "../../chain/chain-parts";
import { networkHoldOf } from "@/lib/admin/chains";
import { useNetworks } from "../../chain/use-chain-stores";
import { useCoins, useMinute } from "../use-token-stores";
import { CampaignFormDialog } from "./campaign-form";
import { CAMPAIGNS_PER_PAGE, IcoStatusCell, TAP, campaignHref, stampNow, useIcoChange } from "./ico-parts";

const TITLE = "ICO Deploy";
const HEADER_META = <Badge tone="neutral">Sample campaigns</Badge>;
const ENDED = "The sale has ended, so it can't change.";

type Row = { c: IcoCampaign; f: IcoFigures };

export function IcoDeployPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Deploy />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

const COLUMNS = (now: number): readonly Column<Row>[] => [
  { key: "name", label: "Name", cell: (r) => <span className="font-medium">{r.c.name}</span>, className: "min-w-[180px]" },
  { key: "max", label: "Max token sale", numeric: true, cell: (r) => countWords(r.c.maxSale) },
  { key: "sold", label: "Token Sold", numeric: true, cell: (r) => countWords(r.f.sold) },
  { key: "deposited", label: "Deposited Token", numeric: true, cell: (r) => <span className="whitespace-nowrap">{idzWords(r.f.deposited)}</span> },
  { key: "raised", label: "Raised Amount", numeric: true, cell: (r) => usdWords(r.f.raised) },
  { key: "referrals", label: "Referrals", numeric: true, cell: (r) => countWords(r.f.referrals) },
  { key: "whitelist", label: "Whitelist", numeric: true, cell: (r) => countWords(r.f.whitelist) },
  { key: "status", label: "Status", cell: (r) => <IcoStatusCell c={r.c} now={now} /> },
];

type Manage = { id: string; intent: "pause" | "resume" } | null;

function Deploy() {
  const now = useMinute();
  const { store, change } = useIcoChange();
  const networks = useNetworks().rows;
  const coinsStore = useCoins().store;
  const [q, setQ] = React.useState("");
  const [form, setForm] = React.useState<{ editing: IcoCampaign | null } | null>(null);
  const [manage, setManage] = React.useState<Manage>(null);
  const [closing, setClosing] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<string | null>(null);

  const rows = React.useMemo<Row[] | null>(
    () => (store && now !== null ? icoCampaignsOf(store).map((c) => ({ c, f: figuresOf(c, store, now) })) : null),
    [store, now],
  );
  const listed = React.useMemo(() => {
    if (!rows) return [];
    const t = q.trim().toLowerCase();
    return t ? rows.filter((r) => r.c.name.toLowerCase().includes(t)) : rows;
  }, [rows, q]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, CAMPAIGNS_PER_PAGE, q);
  const columns = React.useMemo(() => (now === null ? [] : COLUMNS(now)), [now]);

  if (!store || !rows || now === null || !networks || !coinsStore) return <Loading />;
  const coins = coinsOf(coinsStore);
  const byId = (id: string | null) => (id ? (rows.find((r) => r.c.id === id) ?? null) : null);
  const networkName = (id: string) => networks.find((n) => n.id === id)?.name ?? "its blockchain";

  const save = (c: IcoCampaign): boolean => {
    const editing = form?.editing ?? null;
    const ok = change(
      (s) => withIco(s, c),
      editing ? `Changes to ${c.name} are saved.` : `${c.name} is deployed on ${networkName(c.networkId)}. Add a phase and deposit $IDZ to start selling.`,
    );
    if (ok) setForm(null);
    return ok;
  };

  const menuOf = (r: Row) => {
    const ended = icoStatusOf(r.c, now) === "expired";
    const paused = isPaused(r.c, now);
    const held = networkHoldOf(networks, r.c.networkId);
    const hold = icoDeleteHoldOf(r.f);
    const items: MenuItem[] = [
      { id: "edit", label: "Edit", disabled: ended, hint: ended ? ENDED : undefined, onSelect: () => setForm({ editing: r.c }) },
      { id: "details", label: "View Details", href: campaignHref(r.c.id) },
      paused
        ? { id: "resume", label: "Resume", disabled: !!held, hint: held ?? undefined, onSelect: () => setManage({ id: r.c.id, intent: "resume" }) }
        : {
            id: "pause",
            label: "Pause",
            disabled: ended,
            hint: ended ? "The sale has ended, so there is nothing to pause." : undefined,
            onSelect: () => setManage({ id: r.c.id, intent: "pause" }),
          },
      { id: "delete", label: "Delete", danger: !hold, disabled: !!hold, hint: hold ?? undefined, onSelect: () => setDeleting(r.c.id) },
    ];
    return <RowMenu label={`Actions for ${r.c.name}`} items={items} />;
  };

  const managed = byId(manage?.id ?? null);
  const closed = byId(closing);
  const deleted = byId(deleting);

  return (
    <>
      <PageHeader
        title={TITLE}
        meta={HEADER_META}
        actions={
          rows.length > 0 ? (
            <Button
              type="button"
              hierarchy="primary"
              size="md"
              className={TAP}
              iconLeading={<Icon icon={Add01Icon} size={16} />}
              onClick={() => setForm({ editing: null })}
            >
              Add New Campaign
            </Button>
          ) : undefined
        }
      />
      {rows.length === 0 ? (
        <div className="flex justify-center rounded-xl border border-solid border-border-subtle px-8 py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={Folder02Icon} size={32} />}
            title="No campaigns yet"
            body="Please create a new campaign."
            action={
              <Button
                type="button"
                hierarchy="secondary"
                size="md"
                className={TAP}
                iconLeading={<Icon icon={Add01Icon} size={16} />}
                onClick={() => setForm({ editing: null })}
              >
                Add New Campaign
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8 [container-type:inline-size]">
          <SearchInput
            value={q}
            onValueChange={setQ}
            onClear={() => setQ("")}
            placeholder="Search by name"
            aria-label="Search campaigns by name"
            containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
          />
          {listed.length > 0 ? (
            <>
              <DataTable<Row>
                caption="ICO campaigns"
                columns={columns}
                rows={pageRows}
                rowKey={(r) => r.c.id}
                hrefOf={(r) => campaignHref(r.c.id)}
                rowLabel={(r) => `${r.c.name}, campaign details`}
                menuOf={menuOf}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">No campaigns match &ldquo;{q.trim()}&rdquo;.</p>
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setQ("")}>
                Clear filters
              </Button>
            </div>
          )}
        </div>
      )}

      {form && (
        <CampaignFormDialog
          editing={form.editing}
          rows={rows.map((r) => r.c)}
          sold={form.editing ? (byId(form.editing.id)?.f.sold ?? 0) : 0}
          networks={networks}
          coins={coins}
          now={now}
          onSave={save}
          onClose={() => setForm(null)}
        />
      )}

      {managed && manage && (
        <ManageDialog
          intent={manage.intent}
          onCancel={() => setManage(null)}
          onToggle={() => {
            const c = managed.c;
            const ok =
              manage.intent === "pause"
                ? change((s) => withIco(s, pausedIco(c, stampNow())), `${c.name} is paused: nobody can buy until you resume it.`)
                : change((s) => withIco(s, resumedIco(c, stampNow())), `${c.name} is selling again.`);
            if (ok) setManage(null);
          }}
          onClose={() => {
            setClosing(managed.c.id);
            setManage(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!closed}
        title="Close this contract?"
        confirmLabel="Close Contract"
        icon={HelpCircleIcon}
        onCancel={() => setClosing(null)}
        onConfirm={() => {
          if (!closed) return;
          const c = closed.c;
          if (change((s) => withIco(s, closedIco(c, stampNow())), `${c.name}'s contract is closed. Buyers claim what they bought once the lockup ends.`, false))
            setClosing(null);
        }}
      >
        {closed
          ? `${closed.c.name} stops selling for good. Buyers keep what they bought and claim it once the lockup ends. A closed contract can't open again, so this can't be undone.`
          : null}
      </ConfirmDialog>

      <ConfirmDialog
        open={!!deleted}
        title="Delete Campaign?"
        confirmLabel="Yes, Delete"
        icon={Delete02Icon}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleted) return;
          const c = deleted.c;
          if (change((s) => withoutIco(s, c.id), `${c.name} is deleted from your campaign list.`)) setDeleting(null);
        }}
      >
        Are you sure you want to delete this campaign from your list? If you delete it now, it is deleted from your campaign list.
      </ConfirmDialog>
    </>
  );
}

// ── Manage ICO Contract (the Figma's Pause / Resume popup) ───────────────────

function ManageDialog({
  intent,
  onCancel,
  onToggle,
  onClose,
}: {
  intent: "pause" | "resume";
  onCancel: () => void;
  onToggle: () => void;
  onClose: () => void;
}) {
  const cancelRef = React.useRef<HTMLButtonElement>(null);
  const bodyId = React.useId();
  const toggle = (
    <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={onToggle}>
      {intent === "pause" ? "Pause" : "Resume"}
    </Button>
  );
  const close = (
    <Button type="button" hierarchy="danger" size="md" className={TAP} onClick={onClose}>
      Close Contract
    </Button>
  );
  return (
    <ModalFrame
      open
      onClose={onCancel}
      title="Manage ICO Contract"
      describedBy={bodyId}
      size="xs"
      initialFocus={cancelRef}
      icon={<IntentBadge tone="primary" icon={HelpCircleIcon} />}
      bodyContinuesHeader
      footer={
        // The Figma's order: Cancel · Pause · Close Contract, or Cancel · Close Contract · Resume.
        <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
          <Button ref={cancelRef} type="button" hierarchy="secondary" size="md" className={TAP} onClick={onCancel}>
            Cancel
          </Button>
          {intent === "pause" ? (
            <>
              {toggle}
              {close}
            </>
          ) : (
            <>
              {close}
              {toggle}
            </>
          )}
        </div>
      }
    >
      <p id={bodyId} className="m-0 pr-4 text-md leading-md text-text-secondary">
        Please choose what you want to do with this ICO contract. You can pause, resume or close it based on its current state.
      </p>
    </ModalFrame>
  );
}

// ── Loading ──────────────────────────────────────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={HEADER_META} />
      <div aria-busy="true" aria-label="Loading the campaigns" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-[180px] rounded-lg" />
        </div>
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: CAMPAIGNS_PER_PAGE }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}
