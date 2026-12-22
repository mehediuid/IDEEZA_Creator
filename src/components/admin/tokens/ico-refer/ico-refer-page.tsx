"use client";

// Tokens › ICO Refer › ICO Refer List (Figma Super Admin V2 › ICO Refer 2417:35484: the list 2390:145015, its
// hover 2394:202702, the row menu 2394:203973 and the five filter lists 2394:205301 … 2417:34176), in the
// panel's own parts, laid out as Withdraw Request's list.
// Shared decisions: every change said in a toast with Undo; a control that can't act now is greyed with
// why; 14 rows a page, DS Skeleton while loading, a no-match line with Clear filters, a DS StateCard when
// nobody has referred anyone.
// - One row a person whose referral link brought buyers, over every ICO campaign: User Name (name, email) ·
//   Total Referral (friends who bought: a whole number, the Figma wrote 0.00) · Refer Earned (the points:
//   1 point = 1 $IDZ) · Referral Tier (Silver 1–5 friends, Gold 6–10, Platinum 11 or more; the Figma's
//   column said "Refer Tier", its filter "Referral Tier": one name) · Status (Pending amber, Approved green,
//   Rejected red) · ⋮ Approve · Reject · Delete.
// - Approve and Reject decide the rewards that wait for IDEEZA now (a campaign whose lockup has ended);
//   greyed with why while none waits. Reject isn't in the Figma's menu but Rejected is one of its statuses,
//   so the menu can reach it. Delete takes the row off the list.
// - Toolbar: Search by user name; Total points Earned (All · Highest to lowest · Lowest to highest), Referral
//   Tier (All · Gold · Silver · Platinum), Status (All · Pending · Approved · Rejected), Total Referral (an
//   order like the first: one order holds at a time), Date Range (All · Daily · Weekly · Monthly · Yearly:
//   a referred purchase in the last day, 7 days, 30 days or 365 days; shown always, where the Figma drew it
//   in two of its frames).

import * as React from "react";
import { Share08Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Badge, Button, Page, PageHeader, SearchInput, Skeleton, StateCard, type BadgeTone, type MenuItem } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider } from "@/components/innovations/toast";
import { referListOf, withReferDecision, type ReferDecision, type ReferListRow } from "@/lib/admin/ico";
import { DAY_MS, countWords } from "@/lib/admin/tokens";
import { RowMenu, usePagedBy } from "../../chain/chain-parts";
import { useMinute } from "../use-token-stores";
import { REFER_LIST_PER_PAGE, TAP, stampNow, useIcoChange } from "../ico/ico-parts";

const TITLE = "ICO Refer List";
const HEADER_META = <Badge tone="neutral">Sample referrals</Badge>;

const ORDER = ["Highest to lowest", "Lowest to highest"] as const;
const TIERS = ["Gold", "Silver", "Platinum"] as const;
const STATUSES = ["Pending", "Approved", "Rejected"] as const;
const SPANS = { Daily: 1, Weekly: 7, Monthly: 30, Yearly: 365 } as const;
type Span = keyof typeof SPANS;
const SPAN_WORDS = Object.keys(SPANS) as Span[];
const STATUS_WORD: Record<ReferListRow["status"], (typeof STATUSES)[number]> = { pending: "Pending", approved: "Approved", rejected: "Rejected" };
const TONE: Record<ReferListRow["status"], BadgeTone> = { pending: "warning", approved: "success", rejected: "error" };

type Filters = { q: string; sort: { key: "earned" | "refers"; dir: string } | null; tier: string | null; status: string | null; span: Span | null };
const NO_FILTERS: Filters = { q: "", sort: null, tier: null, status: null, span: null };
const isFiltered = (f: Filters) => !!(f.q.trim() || f.tier || f.status || f.span);

export function IcoReferPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <ReferList />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

const COLUMNS: readonly Column<ReferListRow>[] = [
  {
    key: "user",
    label: "User Name",
    cell: (r) => <AvatarLabelGroup name={r.name} supporting={r.email} initials={r.initials} size="sm" className="max-w-full" />,
    className: "min-w-[200px] max-w-[260px]",
  },
  { key: "refers", label: "Total Referral", numeric: true, cell: (r) => countWords(r.refers) },
  { key: "earned", label: "Refer Earned", numeric: true, cell: (r) => <span className="whitespace-nowrap">{countWords(r.earned)} points</span> },
  { key: "tier", label: "Referral Tier", cell: (r) => r.tier },
  { key: "status", label: "Status", cell: (r) => <Badge tone={TONE[r.status]}>{STATUS_WORD[r.status]}</Badge> },
];

function ReferList() {
  const now = useMinute();
  const { store, change } = useIcoChange();
  const [f, setF] = React.useState<Filters>(NO_FILTERS);
  const rows = React.useMemo(() => (store && now !== null ? referListOf(store, now) : null), [store, now]);
  const listed = React.useMemo(() => {
    if (!rows || now === null) return [];
    const t = f.q.trim().toLowerCase();
    const since = f.span ? now - SPANS[f.span] * DAY_MS : null;
    const out = rows.filter(
      (r) =>
        (!t || r.name.toLowerCase().includes(t)) &&
        (!f.tier || r.tier === f.tier) &&
        (!f.status || STATUS_WORD[r.status] === f.status) &&
        (since === null || r.lastAt >= since),
    );
    const sort = f.sort;
    if (sort) out.sort((a, b) => (sort.dir === "Highest to lowest" ? b[sort.key] - a[sort.key] : a[sort.key] - b[sort.key]));
    return out;
  }, [rows, f, now]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, REFER_LIST_PER_PAGE, JSON.stringify(f));

  if (!rows || now === null) return <Loading />;

  const decide = (r: ReferListRow, decision: ReferDecision) => {
    const names = r.campaigns.filter((x) => r.waiting.includes(x.id)).map((x) => x.name);
    const points = r.campaigns.filter((x) => r.waiting.includes(x.id)).reduce((n, x) => n + x.earned, 0);
    change(
      (s) => withReferDecision(s, r.waiting, r.person, decision, stampNow()),
      decision === "approved"
        ? `${r.name}'s reward in ${names.join(" and ")} is approved: ${countWords(points)} points.`
        : `${r.name}'s reward in ${names.join(" and ")} is rejected.`,
    );
  };
  const menuOf = (r: ReferListRow) => {
    const waitingNames = r.campaigns.filter((x) => r.waiting.includes(x.id)).map((x) => x.name);
    const held = r.waiting.length
      ? null
      : r.campaigns.some((x) => x.status === "ongoing")
        ? "Rewards wait until the campaign's lockup ends."
        : "No reward waits: every one is decided.";
    const items: MenuItem[] = [
      { id: "approve", label: "Approve", disabled: !!held, hint: held ?? `In ${waitingNames.join(" and ")}`, onSelect: () => decide(r, "approved") },
      { id: "reject", label: "Reject", disabled: !!held, hint: held ?? undefined, onSelect: () => decide(r, "rejected") },
      {
        id: "delete",
        label: "Delete",
        danger: true,
        onSelect: () => change((s) => ({ ...s, referDeleted: [...new Set([...s.referDeleted, r.person])] }), `${r.name} is off the ICO Refer list.`),
      },
    ];
    return <RowMenu label={`Actions for ${r.name}`} items={items} />;
  };

  return (
    <>
      <PageHeader title={TITLE} meta={HEADER_META} />
      {rows.length === 0 ? (
        <div className="flex justify-center rounded-xl border border-solid border-border-subtle px-8 py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={Share08Icon} size={32} />}
            title="No referrals yet"
            body="A person shows here once a friend buys $IDZ through their referral link."
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
            <SearchInput
              value={f.q}
              onValueChange={(q) => setF((x) => ({ ...x, q }))}
              onClear={() => setF((x) => ({ ...x, q: "" }))}
              placeholder="Search by user name"
              aria-label="Search by user name"
              containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
            />
            <div className="flex flex-wrap items-center gap-4">
              <FilterMenu
                name="Total points Earned"
                mode="one"
                anyLabel="All"
                options={ORDER}
                value={f.sort?.key === "earned" ? f.sort.dir : null}
                onChange={(v) => setF((x) => ({ ...x, sort: v ? { key: "earned", dir: v } : null }))}
                pickedLabel={(v) => `Points · ${v}`}
              />
              <FilterMenu
                name="Referral Tier"
                mode="one"
                anyLabel="All"
                options={TIERS}
                value={f.tier}
                onChange={(v) => setF((x) => ({ ...x, tier: v }))}
                pickedLabel={(v) => `Tier · ${v}`}
              />
              <FilterMenu
                name="Status"
                mode="one"
                anyLabel="All"
                options={STATUSES}
                value={f.status}
                onChange={(v) => setF((x) => ({ ...x, status: v }))}
                pickedLabel={(v) => `Status · ${v}`}
              />
              <FilterMenu
                name="Total Referral"
                mode="one"
                anyLabel="All"
                options={ORDER}
                value={f.sort?.key === "refers" ? f.sort.dir : null}
                onChange={(v) => setF((x) => ({ ...x, sort: v ? { key: "refers", dir: v } : null }))}
                pickedLabel={(v) => `Referral · ${v}`}
              />
              <FilterMenu
                name="Date Range"
                mode="one"
                anyLabel="All"
                options={SPAN_WORDS}
                value={f.span}
                onChange={(v) => setF((x) => ({ ...x, span: (v as Span | null) ?? null }))}
                pickedLabel={(v) => `Date · ${v}`}
              />
            </div>
          </div>
          {listed.length > 0 ? (
            <>
              <DataTable<ReferListRow>
                caption="People who referred buyers"
                columns={COLUMNS}
                rows={pageRows}
                rowKey={(r) => String(r.person)}
                menuOf={menuOf}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">
                {f.q.trim() ? `No one matches “${f.q.trim()}” with these filters.` : "No one matches these filters."}
              </p>
              {isFiltered(f) && (
                <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setF(NO_FILTERS)}>
                  Clear filters
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={HEADER_META} />
      <div aria-busy="true" aria-label="Loading the referrals" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[560px] rounded-lg" />
        </div>
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: REFER_LIST_PER_PAGE }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}
