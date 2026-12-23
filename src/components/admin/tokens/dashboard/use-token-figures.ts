"use client";

// Every record Token Analytics reads, in one place: the ICO, the stakes, the private sales, the airdrops, the team
// vestings (Tokens' own records, use-token-stores.ts), the presell campaigns and networks (Blockchain
// Network's and Products' records), the day and the minute. Null until every one is read, so nothing on
// the page draws before the browser's records are known.

import * as React from "react";
import type { DayKey } from "@/lib/blog/date-range";
import { airdropsOf, type Airdrop } from "@/lib/admin/airdrop";
import type { IcoStore } from "@/lib/admin/ico";
import type { Campaign } from "@/lib/admin/presell";
import type { PrivateSale } from "@/lib/admin/private-sale";
import type { Vesting } from "@/lib/admin/team-vesting";
import type { StakeStore } from "@/lib/admin/stake-admin";
import type { ChainNetwork } from "@/lib/admin/chains";
import { useCampaigns, useNetworks } from "../../chain/use-chain-stores";
import { useToday } from "../../dashboard/period";
import { useAirdrop, useIco, useMinute, useSaleRows, useStake, useVestingRows } from "../use-token-stores";

export type TokenFigures = {
  today: DayKey;
  now: number;
  ico: IcoStore;
  stake: StakeStore;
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
  const stake = useStake().store;
  const sales = useSaleRows(today);
  const airdrop = useAirdrop().store;
  const vestings = useVestingRows(today);
  const campaigns = useCampaigns().rows;
  const networks = useNetworks().rows;
  return React.useMemo(() => {
    if (!today || now === null || !ico || !stake || !sales || !airdrop || !vestings || !campaigns || !networks) return null;
    const names = new Map(networks.map((n) => [n.id, n.name]));
    return {
      today,
      now,
      ico,
      stake,
      sales,
      airdrops: airdropsOf(airdrop, now),
      vestings,
      campaigns,
      networks,
      networkName: (id: string) => names.get(id) ?? "A deleted network",
    };
  }, [today, now, ico, stake, sales, airdrop, vestings, campaigns, networks]);
}
