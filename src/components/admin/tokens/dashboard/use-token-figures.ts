"use client";

// Every record Token Analytics reads, in one place: the ICO, the private sales, the airdrops, the team
// vestings (Tokens' own records, use-token-stores.ts), the presell campaigns and networks (Blockchain
// Network's and Products' records), the day and the minute. Null until every one is read, so nothing on
// the page draws before the browser's records are known.

import * as React from "react";
import type { DayKey } from "@/lib/blog/date-range";
import { airdropsOf, type Airdrop } from "@/lib/admin/airdrop";
import type { IcoStore } from "@/lib/admin/ico";
import type { Campaign } from "@/lib/admin/presell";
import { salesOf, type PrivateSale } from "@/lib/admin/private-sale";
import { vestingsOf, type Vesting } from "@/lib/admin/team-vesting";
import type { ChainNetwork } from "@/lib/admin/chains";
import { useCampaigns, useNetworks } from "../../chain/use-chain-stores";
import { useToday } from "../../dashboard/period";
import { useAirdrop, useIco, useMinute, useSales, useVesting } from "../use-token-stores";

export type TokenFigures = {
  today: DayKey;
  now: number;
  ico: IcoStore;
  sales: PrivateSale[];
  airdrops: Airdrop[];
  vestings: Vesting[];
  campaigns: Campaign[];
  networks: ChainNetwork[];
  networkName: (id: string) => string;
};

export function useTokenFigures(): TokenFigures | null {
  const today = useToday();
  const now = useMinute();
  const ico = useIco().store;
  const sales = useSales().store;
  const airdrop = useAirdrop().store;
  const vesting = useVesting().store;
  const campaigns = useCampaigns().rows;
  const networks = useNetworks().rows;
  return React.useMemo(() => {
    if (!today || now === null || !ico || !sales || !airdrop || !vesting || !campaigns || !networks) return null;
    const names = new Map(networks.map((n) => [n.id, n.name]));
    return {
      today,
      now,
      ico,
      sales: salesOf(sales, today),
      airdrops: airdropsOf(airdrop, now),
      vestings: vestingsOf(vesting, today),
      campaigns,
      networks,
      networkName: (id: string) => names.get(id) ?? "A deleted network",
    };
  }, [today, now, ico, sales, airdrop, vesting, campaigns, networks]);
}
