"use client";

// Campaign Details › Purchase History (Figma Super Admin V2 › ICO: 80:24678, Refer ▾ 74:22151, the Date Range
// calendar 84:14895 → 12969:145800 → 12969:147136), in the panel's own parts. Read only.
// - Toolbar: Search by user name; Refer (All · Referred · Not Referred); Amount Purchased (All · Highest to
//   Lowest · Lowest to Highest: an order); Date Range (the panel's DateRangeFilter: pick the first day, then
//   the last, ✕ clears), on the buyer's last purchase.
// - One row a buyer: User Name (their name and wallet) · Last Purchase Date · Total Amount Purchased (in
//   $IDZ; the Figma wrote "$100 IDZ") · Purchase Price (their last price for one $IDZ) · Phase Name (the
//   phase of that purchase) · Referred By (If any) ("N/A" when nobody invited them). 10 rows a page.
// - A no-match line with Clear filters; "No purchases yet" while nobody has bought.

import * as React from "react";
import { ShoppingBag01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Button, SearchInput, StateCard } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { DateRangeFilter } from "@/components/blog/list/date-range-filter";
import { buyerRowsOf, type BuyerRow } from "@/lib/admin/ico";
import { addressWords, dayWords, fieldsOf, idzWords } from "@/lib/admin/tokens";
import type { DayRange } from "@/lib/blog/date-range";
import { usePagedBy } from "../../chain/chain-parts";
import { BUYERS_PER_PAGE, TAP, type TabProps } from "./ico-parts";

const REFER = ["Referred", "Not Referred"] as const;
const ORDER = ["Highest to Lowest", "Lowest to Highest"] as const;
const usd6 = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 })}`;

const COLUMNS: readonly Column<BuyerRow>[] = [
  {
    key: "user",
    label: "User Name",
    cell: (r) => <AvatarLabelGroup name={r.name} supporting={addressWords(r.wallet)} initials={r.initials} size="sm" className="max-w-full" />,
    className: "min-w-[200px]",
  },
  { key: "last", label: "Last Purchase Date", cell: (r) => <span className="whitespace-nowrap tabular-nums">{dayWords(r.lastAt)}</span> },
  { key: "total", label: "Total Amount Purchased", numeric: true, cell: (r) => <span className="whitespace-nowrap">{idzWords(r.idz)}</span> },
  { key: "price", label: "Purchase Price", numeric: true, cell: (r) => <span className="whitespace-nowrap">{usd6(r.price)}</span> },
  { key: "phase", label: "Phase Name", cell: (r) => r.phaseName || "—" },
  { key: "ref", label: "Referred By (If any)", cell: (r) => r.referrer?.name ?? <span className="text-text-tertiary">N/A</span> },
];

export function PurchaseTab({ c, now }: TabProps) {
  const [q, setQ] = React.useState("");
  const [refer, setRefer] = React.useState<string | null>(null);
  const [order, setOrder] = React.useState<string | null>(null);
  const [range, setRange] = React.useState<DayRange | null>(null);
  const rows = React.useMemo(() => buyerRowsOf(c, now), [c, now]);
  const listed = React.useMemo(() => {
    const t = q.trim().toLowerCase();
    const out = rows.filter((r) => {
      if (t && !r.name.toLowerCase().includes(t)) return false;
      if (refer === "Referred" && !r.referrer) return false;
      if (refer === "Not Referred" && r.referrer) return false;
      if (range) {
        const day = fieldsOf(r.lastAt).day;
        if (day < range.from || day > range.to) return false;
      }
      return true;
    });
    if (order === "Highest to Lowest") out.sort((a, b) => b.idz - a.idz);
    if (order === "Lowest to Highest") out.sort((a, b) => a.idz - b.idz);
    return out;
  }, [rows, q, refer, order, range]);
  const filtered = !!(q.trim() || refer || range);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, BUYERS_PER_PAGE, `${q}|${refer}|${order}|${range?.from}|${range?.to}`);
  const clear = () => {
    setQ("");
    setRefer(null);
    setOrder(null);
    setRange(null);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
        <SearchInput
          value={q}
          onValueChange={setQ}
          onClear={() => setQ("")}
          placeholder="Search by user name"
          aria-label="Search buyers by user name"
          containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
        />
        <div className="flex flex-wrap items-center gap-4">
          <FilterMenu name="Refer" mode="one" anyLabel="All" options={REFER} value={refer} onChange={setRefer} pickedLabel={(v) => `Refer · ${v}`} />
          <FilterMenu
            name="Amount Purchased"
            mode="one"
            anyLabel="All"
            options={ORDER}
            value={order}
            onChange={setOrder}
            pickedLabel={(v) => `Amount · ${v}`}
          />
          <DateRangeFilter value={range} onChange={setRange} />
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="flex justify-center rounded-xl border border-solid border-border-subtle px-8 py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={ShoppingBag01Icon} size={32} />}
            title="No purchases yet"
            body="A buyer shows here once they buy $IDZ in this campaign."
          />
        </div>
      ) : listed.length === 0 ? (
        <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
          <p className="m-0 text-md leading-md text-text-primary">
            {q.trim() ? `No buyers match “${q.trim()}” with these filters.` : "No buyers match these filters."}
          </p>
          {filtered && (
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={clear}>
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <>
          <DataTable<BuyerRow> caption={`Who bought in ${c.name}`} columns={COLUMNS} rows={pageRows} rowKey={(r) => String(r.buyer)} />
          <Pager page={page} pageCount={pageCount} onChange={setPage} />
        </>
      )}
    </>
  );
}
