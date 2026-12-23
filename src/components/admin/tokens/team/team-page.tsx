"use client";

// Tokens › Team & Advisors (Figma Super Admin V2 › Team & Advisors 12858:34660: the list 34661, loading 34753,
// empty 35069; Add New Vesting 35075, Team Vesting Details 35921, Edit Vesting 36963), in the panel's own
// parts, laid out as Withdraw Request's list.
// - Header "Team & Advisors", "Sample vestings". Toolbar as the Figma's: "Search by Chain ID or user name"
//   (also a role, a blockchain's name, a wallet) and "Add Vesting" (the page's one brand fill) on the right.
// - The table (freelance DataTable): Name (with the person's role under it) · Total Allocated · Released ·
//   Next Release (the day and its share of the allocation, the Figma's "20%" pill; "All released" when
//   nothing waits). 14 a page; a row opens Team Vesting Details (?vesting=<id>); ?add=1 opens Add New
//   Vesting and ?edit=<id> Edit Vesting, so Token Analytics can link to them. DS Skeleton rows while the
//   records are read; the no-match line with Clear filters; the Figma's empty card (a DS StateCard, its
//   placeholder words made real) with a secondary Add Vesting.
// Shared decisions: tokens in countWords / idzWords, days in the Figma's day form (Bangladesh time); every
// change said in a toast with Undo; a control that can't act now greyed with why; Release (on the chain)
// connects the wallet first. Sample vestings: IDEEZA's heads and legal advisors, and four outside advisors.

import * as React from "react";
import { PlusSignIcon, UserStar01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { networkById } from "@/lib/admin/chains";
import { cn } from "@/lib/utils";
import { membersOf, vestingFiguresOf, vestingsOf, withVesting, type Vesting, type VestingFigures } from "@/lib/admin/team-vesting";
import { countWords, dayWords, fieldsOf, idzWords } from "@/lib/admin/tokens";
import { useNetworks } from "../../chain/use-chain-stores";
import { worldOf } from "@/lib/admin/payroll-actions";
import { usePayroll } from "../../finance/journal/use-journal";
import { useTreasury } from "../stake/use-treasury";
import { useMinute, useVesting } from "../use-token-stores";
import { TAP, VESTINGS_PER_PAGE, usePagedBy, useTeamDialog } from "./team-parts";
import { VestingDetails } from "./vesting-details";
import { VestingForm } from "./vesting-form";

const TITLE = "Team & Advisors";
const HEADER_META = <Badge tone="neutral">Sample vestings</Badge>;

/** due: the next part can be released now (its Release Date has passed). */
type Row = Vesting & { f: VestingFigures; chain: string; due: boolean };

export function TeamPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Vestings />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

const COLUMNS: readonly Column<Row>[] = [
  {
    key: "name",
    label: "Name",
    cell: (v) => (
      <span className="flex min-w-0 flex-col">
        <span className="font-medium text-text-primary">{v.member.name}</span>
        <span className="text-sm leading-sm text-text-secondary">{v.member.role}</span>
      </span>
    ),
    className: "min-w-[200px]",
  },
  { key: "total", label: "Total Allocated", cell: (v) => <span className="whitespace-nowrap tabular-nums">{countWords(v.f.total)}</span> },
  { key: "released", label: "Released", cell: (v) => <span className="whitespace-nowrap tabular-nums">{countWords(v.f.released)}</span> },
  {
    key: "next",
    label: "Next Release",
    cell: (v) =>
      v.f.next ? (
        <span className="inline-flex flex-wrap items-center gap-3">
          <span className="whitespace-nowrap tabular-nums">{dayWords(v.f.next.at)}</span>
          <Badge tone="neutral">{`${v.f.next.pct}%`}</Badge>
          {v.due && <Badge tone="brand">Due</Badge>}
        </span>
      ) : (
        <span className="text-text-tertiary">All released</span>
      ),
  },
];

function Vestings() {
  const toast = usePostToast();
  const now = useMinute();
  const { store, update, restore } = useVesting();
  const payroll = usePayroll().store;
  const nets = useNetworks().rows;
  const treasury = useTreasury(now);
  const dialog = useTeamDialog();
  const [q, setQ] = React.useState("");

  const today = now !== null ? fieldsOf(now).day : null;
  const members = React.useMemo(() => (today && payroll ? membersOf(today, worldOf(payroll)) : []), [today, payroll]);
  const vestings = React.useMemo(() => (store && today && payroll ? vestingsOf(store, today, worldOf(payroll)) : null), [store, today, payroll]);
  const rows: Row[] | null = React.useMemo(
    () =>
      vestings && nets && now !== null
        ? vestings.map((v) => {
            const n = networkById(nets, v.networkId);
            const f = vestingFiguresOf(v, now);
            return { ...v, f, chain: n ? `${n.name} ${n.chainId}` : "", due: !!f.next && f.next.at <= now };
          })
        : null,
    [vestings, nets, now],
  );
  const listed = React.useMemo(() => {
    if (!rows) return [];
    const t = q.trim().toLowerCase();
    return t ? rows.filter((v) => [v.member.name, v.member.role, v.chain, v.wallet].some((x) => x.toLowerCase().includes(t))) : rows;
  }, [rows, q]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, VESTINGS_PER_PAGE, q);

  if (!rows || !vestings || !nets || now === null || !store) return <Loading />;

  const save = (v: Vesting, editing: boolean) => {
    const before = store;
    if (!update((s) => withVesting(s, v))) return false;
    dialog.go(editing ? "vesting" : null, v.id);
    const f = vestingFiguresOf(v, now);
    toast(
      editing
        ? `${v.member.name}'s vesting is saved.`
        : `Vesting added for ${v.member.name}: ${idzWords(f.total)} in ${v.blocks.length} ${v.blocks.length === 1 ? "part" : "parts"}.`,
      () => {
        restore(before);
      },
    );
    return true;
  };

  const open = dialog.open;
  const shown = open && open.kind !== "add" ? (vestings.find((v) => v.id === open.id) ?? null) : null;
  const add = (hierarchy: "primary" | "secondary") => (
    <Button
      type="button"
      hierarchy={hierarchy}
      size="md"
      className={cn(TAP, hierarchy === "primary" && "ml-auto")}
      iconLeading={<Icon icon={PlusSignIcon} size={16} />}
      onClick={() => dialog.go("add")}
    >
      Add Vesting
    </Button>
  );

  return (
    <>
      <PageHeader title={TITLE} meta={HEADER_META} />
      {rows.length === 0 ? (
        <div className="flex justify-center py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={UserStar01Icon} size={32} />}
            title="No vestings yet"
            body="Add a vesting to set aside $IDZ for someone on the team or an advisor, released in parts."
            action={add("secondary")}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
            <SearchInput
              value={q}
              onValueChange={setQ}
              onClear={() => setQ("")}
              placeholder="Search by Chain ID or user name"
              aria-label="Search by Chain ID or user name"
              containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
            />
            {add("primary")}
          </div>
          {listed.length > 0 ? (
            <>
              <DataTable<Row>
                caption="Team and advisor vestings"
                columns={COLUMNS}
                rows={pageRows}
                rowKey={(v) => v.id}
                hrefOf={(v) => dialog.hrefOf("vesting", v.id)}
                linkScroll={false}
                rowLabel={(v) => `${v.member.name}, ${idzWords(v.f.total)} allocated, ${idzWords(v.f.released)} released, team vesting details`}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">No vestings match “{q.trim()}”.</p>
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setQ("")}>
                Clear filters
              </Button>
            </div>
          )}
        </div>
      )}

      {open?.kind === "details" && shown && (
        <VestingDetails
          key={shown.id}
          v={shown}
          now={now}
          network={networkById(nets, shown.networkId)}
          balance={treasury ? treasury(shown.networkId) : null}
          onEdit={() => dialog.go("edit", shown.id)}
          onClose={() => dialog.go(null)}
        />
      )}
      {open?.kind === "add" && (
        <VestingForm editing={null} rows={vestings} members={members} now={now} onSave={(v) => save(v, false)} onClose={() => dialog.go(null)} />
      )}
      {open?.kind === "edit" && shown && (
        <VestingForm
          key={shown.id}
          editing={shown}
          rows={vestings}
          members={members}
          now={now}
          onSave={(v) => save(v, true)}
          onClose={() => dialog.go("vesting", shown.id)}
        />
      )}
      {open && open.kind !== "add" && !shown && <NotFound onClose={() => dialog.go(null)} />}
    </>
  );
}

/** A ?vesting= or ?edit= for a vesting that isn't on the list: said once, and the address put back. */
function NotFound({ onClose }: { onClose: () => void }) {
  const toast = usePostToast();
  const done = React.useRef(false);
  React.useEffect(() => {
    if (done.current) return;
    done.current = true;
    toast("That vesting isn't on the list: the link may be wrong, or it was removed.");
    onClose();
  }, [toast, onClose]);
  return null;
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={HEADER_META} />
      <div aria-busy="true" aria-label="Loading vestings" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-[140px] rounded-lg" />
        </div>
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: VESTINGS_PER_PAGE }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}
