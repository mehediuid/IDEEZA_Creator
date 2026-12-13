"use client";

// The rail's "Sales" block on every Explore marketplace details page (gaps 14 and 18: who bought, for
// everyone). After the Marketplace box's neighbours — Creator and On Innovations — and before the page's
// facts (rail-blocks.tsx order). Newest first: each row the person's DS Avatar, their name (a link to
// their profile, like every name in the app), what they bought, the price and the date. Five rows, then
// "Show all n" opens the whole list in a DS dialog. Absent while nothing was sold.
//
// The rows are lib/market/public-sales.ts': the owner's Earn › Money › Sales record read for everyone
// (no payouts or wallets), and a sample's own purchases. The word is "Sales", never "Customers".

import * as React from "react";
import { Avatar, Button, ModalFrame } from "@/components/ideeza";
import { PersonName } from "@/components/profile/person-name";
import { RailBlock } from "@/components/projects/details/rail-block";
import type { SlotProps } from "@/components/projects/details/slots";
import { useResales } from "@/components/projects/purchased/resales-store";
import { useSampleSales } from "@/components/mobile/project-earn/buyer/sample-sales-store";
import { formatDate } from "@/lib/manual/project-summary";
import { displayProductName } from "@/lib/manual/products-tab-view";
import type { ProjectProduct } from "@/lib/manual/project-read";
import { publicSalesOf, salesCountText, samplePublicSalesOf, SALES_SHOWN, type PublicSaleRow } from "@/lib/market/public-sales";
import { formatAmount } from "@/lib/wallet/money";

/** A listing of this browser's: the project page's block (every sale of the project), or a product page's
 *  (`product`: only that product's copies). Only on Explore marketplace — the owner reads Earn › Money › Sales. */
export function MarketSalesBlock({ project, view, viewer, product }: Pick<SlotProps, "project" | "view" | "viewer"> & { product?: ProjectProduct }) {
  const resales = useResales();
  const rows = React.useMemo(
    () =>
      publicSalesOf({
        project,
        sales: view.sales,
        resales,
        scope: product ? { kind: "product", productId: product.id, productName: displayProductName(product.name) } : { kind: "project" },
      }),
    [project, view.sales, resales, product],
  );
  if (viewer.kind !== "demo-buyer") return null;
  return <SalesBlock rows={rows} title={product ? displayProductName(product.name) : project.name} />;
}

/** Another creator's sample: the purchases this browser made of it, and its copies' resales. */
export function SampleSalesBlock({ feedId, title }: { feedId: string; title: string }) {
  const sales = useSampleSales();
  const resales = useResales();
  const rows = React.useMemo(() => samplePublicSalesOf(feedId, sales, resales), [feedId, sales, resales]);
  return <SalesBlock rows={rows} title={title} />;
}

function SalesBlock({ rows, title }: { rows: PublicSaleRow[]; title: string }) {
  const [all, setAll] = React.useState(false);
  if (rows.length === 0) return null;
  const count = salesCountText(rows.length);
  return (
    <RailBlock title="Sales" meta={count}>
      <div className="flex flex-col gap-6">
        <SaleList rows={rows.slice(0, SALES_SHOWN)} label={`Sales of ${title}`} />
        {rows.length > SALES_SHOWN && (
          <Button type="button" hierarchy="secondary" size="md" className="self-start max-md:min-h-[var(--touch-min)]" aria-haspopup="dialog" onClick={() => setAll(true)}>
            Show all {rows.length}
          </Button>
        )}
      </div>
      <ModalFrame open={all} onClose={() => setAll(false)} size="sm" title="Sales" description={`${count} of ${title}, newest first.`}>
        <SaleList rows={rows} label={`Every sale of ${title}`} />
      </ModalFrame>
    </RailBlock>
  );
}

function SaleList({ rows, label }: { rows: PublicSaleRow[]; label: string }) {
  return (
    <ul role="list" aria-label={label} className="m-0 flex list-none flex-col gap-5 p-0">
      {rows.map((r) => (
        <li key={r.id} className="flex min-w-0 items-center gap-4">
          <Avatar size="sm" initials={r.initials} />
          <div className="flex min-w-0 flex-1 flex-col">
            <PersonName id={r.buyerId} className="truncate text-md font-semibold">
              {r.name}
            </PersonName>
            <span className="truncate text-sm text-text-secondary">{r.what}</span>
          </div>
          <div className="flex shrink-0 flex-col items-end">
            <span className="text-md font-medium tabular-nums text-text-primary">{formatAmount(r.price, r.token)}</span>
            <span className="text-sm tabular-nums text-text-tertiary">{formatDate(r.at)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
