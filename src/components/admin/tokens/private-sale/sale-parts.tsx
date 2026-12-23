"use client";

// Tokens › Private Sale's shared parts: the status badge (the Figma's Pending yellow, Approved green), the
// Investment words (the coin's icon, what was paid in it, the dollars under it), and the open sale in the
// address (?sale=<id>: a row opens Private Sale Details, Back closes it).

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BitcoinIcon, Dollar01Icon, EthereumIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, type BadgeTone } from "@/components/ideeza";
import { SALE_STATUS_WORD, saleStatusOf, usdPaidOf, type PrivateSale, type SaleStatus } from "@/lib/admin/private-sale";
import { usdWords } from "@/lib/admin/tokens";

const TONE: Record<SaleStatus, BadgeTone> = { pending: "warning", approved: "success" };

export function SaleStatusBadge({ x }: { x: PrivateSale }) {
  const s = saleStatusOf(x);
  return <Badge tone={TONE[s]}>{SALE_STATUS_WORD[s]}</Badge>;
}

const COIN_ICON: Record<string, typeof BitcoinIcon> = { BTC: BitcoinIcon, ETH: EthereumIcon };
const PAID = new Intl.NumberFormat("en-US", { maximumFractionDigits: 8 });

/** "0.0052 BTC": what was paid, in its coin, to the coin's own decimals. */
export const paidWords = (x: Pick<PrivateSale, "paid" | "coin">) => `${PAID.format(x.paid)} ${x.coin}`;
/** "$55,489.00", the same at the demo rates. */
export const paidUsdWords = (x: PrivateSale) => usdWords(usdPaidOf(x));

/** The Figma's Investment cell: the coin's icon, what was paid (semibold), the dollars under it. */
export function InvestmentText({ x }: { x: PrivateSale }) {
  return (
    <span className="inline-flex items-start gap-2">
      <span aria-hidden className="mt-1 text-[color:var(--color-icon-secondary)]">
        <Icon icon={COIN_ICON[x.coin] ?? Dollar01Icon} size={16} />
      </span>
      <span className="flex flex-col items-start">
        <span className="whitespace-nowrap font-semibold tabular-nums">{paidWords(x)}</span>
        <span className="whitespace-nowrap text-sm leading-sm tabular-nums text-text-secondary">{paidUsdWords(x)}</span>
      </span>
    </span>
  );
}

/** ?<name>=<id> opens a dialog over the page (Back closes it); closing goes back when this page opened it,
 *  else drops it in place (Withdraw Request's own way). */
export function useParamInAddress(name: string) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const id = search.get(name);
  const [seenWithout, setSeenWithout] = React.useState(!id);
  if (!id && !seenWithout) setSeenWithout(true);
  const openedHere = !!id && seenWithout;
  const hrefWith = React.useCallback(
    (value: string | null) => {
      const sp = new URLSearchParams(search.toString());
      if (value) sp.set(name, value);
      else sp.delete(name);
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [name, pathname, search],
  );
  return {
    id,
    hrefWith,
    open: (value: string) => router.push(hrefWith(value), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith(null), { scroll: false })),
  };
}
