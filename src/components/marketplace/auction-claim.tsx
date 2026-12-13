"use client";

// The auction winner claims the NFT (gap 7). Until now only the creator's Close completed an ended
// auction; now the winner can too, whichever comes first, never twice:
// - the winner is `settleWithWallets`' — the highest bid, earliest on a tie, whose demo wallet still covers
//   it and the network fee — the same rule the creator's Close settles by;
// - the winner's buy box reads "You won the auction", the winning bid, and the primary "Claim the NFT":
//   the demo wallet's confirm (the held bid is what is paid, `releases` counts it back in), then ONE Sale
//   (`via: "auctionWin"`) — the same record the creator's Close writes, so ownership, Purchased, Sales and
//   both wallets follow from it;
// - everyone else reads "The auction ended. {winner} won it." and, when they bid, that their bid is back
//   in their demo wallet (an ended auction holds nothing);
// - nobody bid, or no bid could be paid: the lines the card always said.
// Everything is read again in the wallet's recheck and commit: the creator may have closed it, or the
// winner changed, meanwhile.

import * as React from "react";
import { Button } from "@/components/ideeza";
import { estimateGas } from "@/lib/brief/gas";
import { SHARE_SALE_NOTE } from "@/lib/commerce/share-copy";
import type { ProjectView } from "@/lib/manual/project-read";
import type { ManualProject } from "@/lib/manual/projects";
import { holdCheckout } from "@/lib/market/checkout-hold-store";
import { FEE_LABEL, ideezaFeeOf } from "@/lib/market/fee";
import { saleShareOf } from "@/lib/market/listing-flow";
import { readMarketNow, settleWithWallets, useMarket } from "@/lib/market/market-store";
import { makeSale, purchaseQuote } from "@/lib/market/purchase";
import { holdingOf } from "@/lib/market/sales";
import type { Bid, Listing } from "@/lib/market/types";
import { demoAddress, readWallet, shortAddress } from "@/lib/wallet/demo-wallet";
import { payoutAddressOf } from "@/lib/wallet/mint";
import { formatAmount } from "@/lib/wallet/money";
import type { DemoBuyerId, WalletRequest } from "@/lib/wallet/types";
import { useDemoWallet } from "@/lib/wallet/use-demo-wallet";
import { useWalletRequest } from "@/components/wallet/wallet-provider";
import { buyerNameOf, JUST_SOLD, unlistTracksIfLocked } from "./purchase-dialog";

const CLOSED = "The creator closed this auction before you claimed it.";
const NOT_YOURS = "Another bid wins this auction now.";
const STORAGE_FULL = "Your browser didn't save this purchase — storage is full.";

/** Who wins the ended auction now, by the creator's Close's own rule; null while it runs or with no payable bid. */
export function useAuctionWinner(listing: Listing, clock: number): Bid | null {
  const wallet = useDemoWallet();
  const { data: market } = useMarket();
  return React.useMemo(() => {
    const r = settleWithWallets(listing, { wallet, market, now: Math.max(clock, listing.endsAt ?? clock) });
    return r.kind === "sale" ? r.bid : null;
  }, [listing, wallet, market, clock]);
}

/** Why the claim can't go on now, read fresh; null when the bid still wins. */
function claimBlock(listing: Listing, bidId: string): string | null {
  const m = readMarketNow();
  if (m.sales.some((s) => s.listingId === listing.id && s.item.nft === "main")) return JUST_SOLD;
  const cur = m.listings.find((l) => l.id === listing.id);
  if (!cur || cur.status !== "live") return CLOSED;
  const r = settleWithWallets(cur, { wallet: readWallet(), market: m, now: Math.max(Date.now(), cur.endsAt ?? 0) });
  if (r.kind === "running") return "The auction hasn't ended yet.";
  return r.kind === "sale" && r.bid.id === bidId ? null : NOT_YOURS;
}

export function useAuctionClaim({ project, view, buyerId }: { project: ManualProject; view: ProjectView; buyerId: DemoBuyerId }) {
  const { request } = useWalletRequest();
  const { appendSale } = useMarket();
  const [busy, setBusy] = React.useState(false);

  const claim = React.useCallback(
    async (listing: Listing, bid: Bid): Promise<string | null> => {
      const quote = purchaseQuote(listing, "buyNow");
      const gas = estimateGas(listing.network);
      const name = buyerNameOf(buyerId);
      const buyerAddress = demoAddress(buyerId);
      const share = listing.percentSelling;
      const lazy = view.mint.status === "lazyMinted";
      const token = view.mint.tokenId !== null ? `Token #${view.mint.tokenId}` : "The token";
      const owned = (holdingOf(project.id, buyerId, view.sales)?.sharePct ?? 0) + share;
      const doneLine = `You own ${owned}% of ${project.name}. ${token} ${lazy ? "was minted to" : "moved to"} ${name}'s demo wallet.`;
      const fee = `Includes ${FEE_LABEL} · ${ideezaFeeOf(bid.amount)} ${listing.token} — taken from the price, not added to it`;
      const req: WalletRequest = {
        kind: "transaction",
        purpose: "purchase",
        identity: buyerId,
        network: listing.network,
        title: "Claim the NFT",
        summary: [
          { label: "Project", value: `${project.name} · ${share}% of the project` },
          { label: "Winning bid", value: formatAmount(bid.amount, listing.token) },
          { label: "Token", value: lazy ? "Mints the token on this sale (lazy mint)" : `${token} moves to your demo wallet` },
          { label: "Paying from", value: `${name}'s demo wallet · ${shortAddress(buyerAddress)}` },
        ],
        note: `${fee}. ${SHARE_SALE_NOTE}`,
        doneLine,
        charge: {
          network: listing.network,
          lines: [
            { coin: listing.token, amount: bid.amount },
            { coin: gas.native, amount: quote.networkFee },
          ],
        },
        releases: listing.id,
      };
      setBusy(true);
      const release = holdCheckout(listing.id);
      try {
        const result = await request(req, {
          recheck: () => claimBlock(listing, bid.id),
          commit: (proof) => {
            const why = claimBlock(listing, bid.id);
            if (why) return { ok: false, conflict: true, message: why };
            const data = readMarketNow();
            const sale = makeSale(
              {
                listingId: listing.id,
                projectId: project.id,
                buyerId,
                buyerAddress: proof.address,
                sellerAddress: payoutAddressOf(view.mint.record),
                item: saleShareOf(listing),
                via: "auctionWin",
                token: listing.token,
                price: bid.amount,
                royaltiesPct: listing.royaltiesPct,
                network: listing.network,
                collection: listing.collection,
                benefits: listing.benefits,
              },
              { sales: data.sales, mint: view.mint, ownership: { creatorPct: view.ownership.maker }, now: proof.at },
            );
            if ("ok" in sale) return { ok: false, conflict: true, message: sale.reason === "alreadySold" ? JUST_SOLD : sale.message };
            const final = { ...sale, txHash: proof.txHash ?? sale.txHash };
            const written = appendSale(final);
            if (written.ok) {
              unlistTracksIfLocked(project, [...data.sales, final]);
              return { ok: true };
            }
            if (written.reason === "conflict") return { ok: false, conflict: true, message: JUST_SOLD };
            return { ok: false, message: written.reason === "storage" ? STORAGE_FULL : "This browser's marketplace records couldn't be read, so the purchase wasn't saved." };
          },
        });
        return result.ok ? `Claimed. ${doneLine}` : null;
      } finally {
        release();
        setBusy(false);
      }
    },
    [request, appendSale, project, view, buyerId],
  );
  return { busy, claim };
}

/** The ended auction in the buyer's box: the winner's claim, or who won. `buyerId` null: a preview, which reads who won. */
export function AuctionEnded({
  project,
  view,
  listing,
  bids,
  buyerId,
  clock,
  canClaim,
  onClaimed,
}: {
  project: ManualProject;
  view: ProjectView;
  listing: Listing;
  bids: Bid[];
  buyerId: DemoBuyerId | null;
  clock: number;
  /** The viewer may buy here (a demo buyer on Explore marketplace). */
  canClaim: boolean;
  onClaimed: (sentence: string) => void;
}) {
  const winner = useAuctionWinner(listing, clock);
  const mine = bids.some((b) => b.listingId === listing.id && b.bidderId === buyerId);
  const any = bids.some((b) => b.listingId === listing.id);
  if (!winner) {
    return (
      <div className="flex flex-col gap-2">
        <p className="m-0 text-md font-medium text-text-primary">{any ? "The auction ended without a sale: no bid could be paid." : "Ended with no bids."}</p>
        {mine && <p className="m-0 text-md text-text-secondary">Your bid is back in your demo wallet.</p>}
      </div>
    );
  }
  const amount = formatAmount(winner.amount, listing.token);
  if (buyerId && winner.bidderId === buyerId) {
    return <WinnerClaim project={project} view={view} listing={listing} bid={winner} buyerId={buyerId} canClaim={canClaim} onClaimed={onClaimed} />;
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-md font-medium text-text-primary">The auction ended. {buyerNameOf(winner.bidderId)} won it.</p>
      <p className="m-0 text-md tabular-nums text-text-secondary">
        Winning bid {amount}.{mine ? " Your bid is back in your demo wallet." : ""}
      </p>
    </div>
  );
}

function WinnerClaim({
  project,
  view,
  listing,
  bid,
  buyerId,
  canClaim,
  onClaimed,
}: {
  project: ManualProject;
  view: ProjectView;
  listing: Listing;
  bid: Bid;
  buyerId: DemoBuyerId;
  canClaim: boolean;
  onClaimed: (sentence: string) => void;
}) {
  const { busy, claim } = useAuctionClaim({ project, view, buyerId });
  const lineId = React.useId();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="m-0 text-md font-semibold text-text-success">You won the auction</p>
        <p id={lineId} className="m-0 text-sm text-text-secondary">
          Your winning bid of {formatAmount(bid.amount, listing.token)} pays for it. Claim the NFT to sign and get {listing.percentSelling >= 100 ? "the whole project" : `${listing.percentSelling}% of the project`}.
        </p>
      </div>
      {canClaim && (
        <Button
          type="button"
          hierarchy="primary"
          size="lg"
          className="h-[44px] w-full"
          aria-describedby={lineId}
          // Not `disabled`: that drops its focus before the wallet dialog reads its opener.
          aria-disabled={busy || undefined}
          onClick={async (e) => {
            if (busy) return;
            e.currentTarget.focus();
            const done = await claim(listing, bid);
            if (done) onClaimed(done);
          }}
        >
          Claim the NFT
        </Button>
      )}
    </div>
  );
}
