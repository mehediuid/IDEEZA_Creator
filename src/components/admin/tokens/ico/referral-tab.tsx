"use client";

// Campaign Details › Referral History (Figma Super Admin V2 › ICO: 84:18236 / 84:19230 / 84:20224 with their
// order menus, the row menu 13051:60435, User Referral Details 87:20169), in the panel's own parts.
// - Toolbar: Search by user name; Total Referral · Total Buy · Earn Token, each All · Highest to Lowest ·
//   Lowest to Highest (orders: picking one sets the others back to All, so one order holds at a time).
// - One row a person whose link brought buyers: User Name · Total Refer (friends who bought) · Total Buy
//   Count (their purchases, a count: the Figma wrote "$100 IDZ") · Link Usages · Earned Points & Token (the
//   reward, 1 point = 1 $IDZ, on two lines as drawn) · Action/Status: Ongoing until the lockup ends (the
//   Figma's "On going" spelled as everywhere else), then "Approve Token" while it waits for IDEEZA, Approved
//   or Rejected once decided · ⋮ View Details. Approve Token is said in a toast with Undo. 8 rows a page.
// - User Referral Details (a DS ModalFrame, a sheet on a phone): User Name, User Referred Link (text with
//   its copy button), then every purchase their link brought: Referred Person · Token Amount · Date | Time ·
//   Referred Earn, 7 rows a page.

import * as React from "react";
import { Share08Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Badge, Button, ModalFrame, SearchInput, StateCard, type BadgeTone } from "@/components/ideeza";
import { DataTable, Facts, Pager, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { ICO_STATUS_WORD, REFER_STATUS_WORD, referrersOf, withReferDecision, type ReferStatus, type ReferredBuy, type ReferrerRow } from "@/lib/admin/ico";
import { countWords, dateTimeWords, idzWords } from "@/lib/admin/tokens";
import { CopyText } from "../../presell/presell-parts";
import { RowMenu, usePagedBy } from "../../chain/chain-parts";
import { REFERRED_PER_PAGE, REFERRERS_PER_PAGE, TAP, stampNow, type TabProps } from "./ico-parts";

const ORDER = ["Highest to Lowest", "Lowest to Highest"] as const;
type SortKey = "refers" | "buyCount" | "earned";
const SORTS: readonly { key: SortKey; name: string; short: string }[] = [
  { key: "refers", name: "Total Referral", short: "Referral" },
  { key: "buyCount", name: "Total Buy", short: "Buy" },
  { key: "earned", name: "Earn Token", short: "Earn" },
];
const TONE: Record<Exclude<ReferStatus, "pending">, BadgeTone> = { ongoing: "brand", approved: "success", rejected: "error" };
/** One word for a running sale everywhere: "Ongoing". */
export const referStatusWord = (s: ReferStatus) => (s === "ongoing" ? ICO_STATUS_WORD.ongoing : REFER_STATUS_WORD[s]);

export function ReferralTab({ c, store, now, change }: TabProps) {
  const [q, setQ] = React.useState("");
  const [sort, setSort] = React.useState<{ key: SortKey; dir: string } | null>(null);
  const [open, setOpen] = React.useState<number | null>(null);
  const rows = React.useMemo(() => referrersOf(c, store, now), [c, store, now]);
  const listed = React.useMemo(() => {
    const t = q.trim().toLowerCase();
    const out = rows.filter((r) => !t || r.name.toLowerCase().includes(t));
    if (sort) out.sort((a, b) => (sort.dir === "Highest to Lowest" ? b[sort.key] - a[sort.key] : a[sort.key] - b[sort.key]));
    return out;
  }, [rows, q, sort]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, REFERRERS_PER_PAGE, `${q}|${sort?.key}|${sort?.dir}`);

  const approve = (r: ReferrerRow) =>
    change(
      (s) => withReferDecision(s, [c.id], r.person, "approved", stampNow()),
      `${r.name}'s reward in ${c.name} is approved: ${countWords(r.earned)} points, ${idzWords(r.earned)}.`,
    );

  const columns: readonly Column<ReferrerRow>[] = [
    {
      key: "user",
      label: "User Name",
      cell: (r) => <AvatarLabelGroup name={r.name} initials={r.initials} size="sm" className="max-w-full" />,
      className: "min-w-[180px]",
    },
    { key: "refers", label: "Total Refer", numeric: true, cell: (r) => countWords(r.refers) },
    { key: "buys", label: "Total Buy Count", numeric: true, cell: (r) => countWords(r.buyCount) },
    { key: "links", label: "Link Usages", numeric: true, cell: (r) => countWords(r.linkUses) },
    {
      key: "earned",
      label: "Earned Points & Token",
      cell: (r) => (
        <span className="flex flex-col tabular-nums">
          <span className="whitespace-nowrap">{countWords(r.earned)} points</span>
          <span className="whitespace-nowrap">{countWords(r.earned)} Tokens</span>
        </span>
      ),
    },
    {
      key: "status",
      label: "Action/Status",
      cell: (r) =>
        r.status === "pending" ? (
          <Button
            type="button"
            hierarchy="secondary"
            size="sm"
            className={TAP}
            onClick={() => approve(r)}
            aria-label={`Approve ${r.name}'s reward of ${countWords(r.earned)} $IDZ`}
          >
            Approve Token
          </Button>
        ) : (
          <Badge tone={TONE[r.status]}>{referStatusWord(r.status)}</Badge>
        ),
    },
  ];
  const detail = open === null ? null : (rows.find((r) => r.person === open) ?? null);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
        <SearchInput
          value={q}
          onValueChange={setQ}
          onClear={() => setQ("")}
          placeholder="Search by user name"
          aria-label="Search referrers by user name"
          containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
        />
        <div className="flex flex-wrap items-center gap-4">
          {SORTS.map((x) => (
            <FilterMenu
              key={x.key}
              name={x.name}
              mode="one"
              anyLabel="All"
              options={ORDER}
              value={sort?.key === x.key ? sort.dir : null}
              onChange={(v) => setSort(v ? { key: x.key, dir: v } : null)}
              pickedLabel={(v) => `${x.short} · ${v}`}
            />
          ))}
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="flex justify-center rounded-xl border border-solid border-border-subtle px-8 py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={Share08Icon} size={32} />}
            title="No referrals yet"
            body="A person shows here once a friend buys $IDZ through their referral link."
          />
        </div>
      ) : listed.length === 0 ? (
        <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
          <p className="m-0 text-md leading-md text-text-primary">No referrers match &ldquo;{q.trim()}&rdquo;.</p>
          <Button
            type="button"
            hierarchy="secondary"
            size="md"
            className={TAP}
            onClick={() => {
              setQ("");
              setSort(null);
            }}
          >
            Clear filters
          </Button>
        </div>
      ) : (
        <>
          <DataTable<ReferrerRow>
            caption={`Referrals in ${c.name}`}
            columns={columns}
            rows={pageRows}
            rowKey={(r) => String(r.person)}
            menuOf={(r) => <RowMenu label={`Actions for ${r.name}`} items={[{ id: "details", label: "View Details", onSelect: () => setOpen(r.person) }]} />}
          />
          <Pager page={page} pageCount={pageCount} onChange={setPage} />
        </>
      )}
      {detail && <ReferralDetails r={detail} onClose={() => setOpen(null)} />}
    </>
  );
}

const REFERRED_COLUMNS: readonly Column<ReferredBuy & { key: string }>[] = [
  { key: "person", label: "Referred Person", cell: (x) => x.name, className: "min-w-[160px]" },
  { key: "amount", label: "Token Amount", numeric: true, cell: (x) => <span className="whitespace-nowrap">{idzWords(x.idz)}</span> },
  { key: "at", label: "Date | Time", cell: (x) => <span className="whitespace-nowrap tabular-nums">{dateTimeWords(x.at)}</span> },
  { key: "earned", label: "Referred Earn", numeric: true, cell: (x) => <span className="whitespace-nowrap">{countWords(x.earned)} Points</span> },
];

function ReferralDetails({ r, onClose }: { r: ReferrerRow; onClose: () => void }) {
  const rows = React.useMemo(() => r.referred.map((x, i) => ({ ...x, key: `${x.buyer}-${x.at}-${i}` })), [r]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(rows, REFERRED_PER_PAGE, String(r.person));
  return (
    <ModalFrame open onClose={onClose} title="User Referral Details" size="lg" sheet>
      <div className="relative flex flex-col gap-8">
        <div className="rounded-xl border border-solid border-border-subtle px-8 py-6">
          <Facts
            rows={[
              ["User Name", r.name],
              ["User Referred Link", <CopyText key="l" value={r.link} what="referral link" />],
            ]}
          />
        </div>
        <DataTable caption={`Purchases ${r.name}'s link brought`} columns={REFERRED_COLUMNS} rows={pageRows} rowKey={(x) => x.key} />
        <Pager page={page} pageCount={pageCount} onChange={setPage} />
      </div>
    </ModalFrame>
  );
}
