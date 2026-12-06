"use client";

// NFT details — the Main NFT panel's part that says whether the NFT still shows the project as it is,
// and sends the new details to it (the dev team's gap list, 2026-12-06, item 1: "where in Earn the
// owner sees if the NFT is up to date, presses Update NFT, and follows the request"). The rules and
// the words' facts are lib/market/nft-update.ts; this file draws them:
// - Up to date: a success badge and since when (the mint, the listing, or the last update).
// - Out of date: a warning badge, what changed ("the name and the cover"), Update NFT (secondary: the
//   panel keeps its one violet control for Sell or Mint) and what happens next. A request IDEEZA
//   turned down shows its reason above, and the button reads Send it again.
// - Waiting for IDEEZA: when it was sent, what it changes, Cancel request. The demo's IDEEZA takes it
//   after NFT_REVIEW_MS; "Turn it down", marked Prototype only, shows the rejected state.
// - The Main listing paused for the change: no button here — the listing's own Relist above sends the
//   new details (one control per thing).
// - In a presell campaign (gap 17) the NFT can't change: the campaign's line in place of Update NFT.
// Owner-only, like all of Earn; absent before the mint and once the project is sold in full.

import * as React from "react";
import { Badge, Banner, Button } from "@/components/ideeza";
import { listingMetadataOf } from "@/lib/manual/project-read";
import { formatDate, formatDateTime } from "@/lib/manual/public";
import { useStoredKey } from "@/lib/key-store";
import { useMarket } from "@/lib/market/market-store";
import {
  NFT_UPDATES_KEY,
  changesText,
  decodeNftUpdates,
  nftDetailsViewOf,
  readNftUpdates,
  updatedAtOf,
  withBaseline,
  withCancelled,
  withRejected,
  withRequest,
  writeNftUpdates,
  type NftDetailsView,
} from "@/lib/market/nft-update";
import { presellLockLine, type PresellLock } from "@/lib/market/presell";
import { cn } from "@/lib/utils";
import type { SlotProps } from "../../details/slots";
import { EARN_LINK, TAP } from "../surface";

const SECTION = "flex min-w-0 flex-col gap-6 px-10 py-9";
const LABEL = "m-0 text-md font-semibold leading-md text-text-primary";
const NOTE = "m-0 text-md leading-md text-text-secondary";
const SMALL = "m-0 text-sm leading-sm text-text-tertiary";

const WRITE_FAILED = "This browser couldn't save that. Try again.";

export function NftDetails({ project, view, now: pageNow, announce, presell = null }: SlotProps & { presell?: PresellLock | null }) {
  const { data } = useMarket();
  const { hydrated, raw } = useStoredKey(NFT_UPDATES_KEY);
  const store = React.useMemo(() => decodeNftUpdates(raw), [raw]);
  // The page's clock moves by the minute; a request's check ends in seconds, so this part keeps its own.
  const [tick, setTick] = React.useState(() => Date.now());
  const now = Math.max(pageNow, tick);
  const current = React.useMemo(() => listingMetadataOf(project, view.products, now), [project, view.products, now]);
  const paused = view.listing.kind === "paused";
  const state = React.useMemo(
    () => nftDetailsViewOf({ projectId: project.id, current, store, listings: data.listings, paused, now }),
    [project.id, current, store, data.listings, paused, now],
  );
  const [failed, setFailed] = React.useState(false);

  // Nothing says what the NFT holds yet (minted, never listed, never updated): it holds the project as it is.
  const mintAt = view.mint.record?.at ?? null;
  React.useEffect(() => {
    if (!hydrated || state !== null) return;
    writeNftUpdates(withBaseline(readNftUpdates(), project.id, { ...listingMetadataOf(project, view.products, mintAt ?? Date.now()) }));
  }, [hydrated, state, project, view.products, mintAt]);

  // While a request waits, wake when its check ends, and say so.
  const waitingId = state?.kind === "waiting" ? state.request.id : null;
  const waitingEnd = state?.kind === "waiting" ? updatedAtOf(state.request) : null;
  React.useEffect(() => {
    if (waitingEnd === null) return;
    const id = window.setTimeout(() => {
      setTick(Date.now());
      announce("IDEEZA updated the NFT. It shows the project as it is now.");
    }, Math.max(0, waitingEnd - Date.now()) + 50);
    return () => window.clearTimeout(id);
  }, [waitingId, waitingEnd, announce]);

  if (!hydrated || !state) return null;

  const write = (next: ReturnType<typeof readNftUpdates>, said: string) => {
    const ok = writeNftUpdates(next).ok;
    setFailed(!ok);
    if (ok) {
      setTick(Date.now());
      announce(said);
    }
  };
  const send = (changes: string[]) => {
    const at = Date.now();
    const details = listingMetadataOf(project, view.products, at);
    write(
      withRequest(readNftUpdates(), { id: `nftu_${at.toString(36)}`, projectId: project.id, at, details, changes }, at),
      "Sent to IDEEZA. The NFT updates once IDEEZA checks the new details.",
    );
  };

  return (
    <div className={SECTION}>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-4">
        <h4 className={LABEL}>NFT details</h4>
        <StateBadge state={state} />
      </div>
      <Body
        state={state}
        presell={presell}
        onSend={send}
        onCancel={(id) => write(withCancelled(readNftUpdates(), id, Date.now()), "Request cancelled. The NFT keeps its details.")}
        onReject={(id) => write(withRejected(readNftUpdates(), id, Date.now()), "IDEEZA didn't update the NFT.")}
      />
      {failed && <Banner tone="error">{WRITE_FAILED}</Banner>}
    </div>
  );
}

function StateBadge({ state }: { state: NftDetailsView }) {
  if (state.kind === "upToDate") return <Badge tone="success">Up to date</Badge>;
  if (state.kind === "waiting") return <Badge tone="info">Waiting for IDEEZA</Badge>;
  return <Badge tone="warning">Out of date</Badge>;
}

function Body({
  state,
  presell,
  onSend,
  onCancel,
  onReject,
}: {
  state: NftDetailsView;
  presell: PresellLock | null;
  onSend: (changes: string[]) => void;
  onCancel: (id: string) => void;
  onReject: (id: string) => void;
}) {
  const big = cn(TAP, "w-full justify-center");
  switch (state.kind) {
    case "upToDate":
      return (
        <>
          <p className={NOTE}>The NFT shows the project&apos;s name, description, cover and products as they are now.</p>
          <p className={SMALL}>
            {state.via === "update"
              ? `Updated ${formatDate(state.since)}`
              : state.via === "listing"
                ? `Sent when you listed it, ${formatDate(state.since)}`
                : `Since the mint, ${formatDate(state.since)}`}
          </p>
        </>
      );
    case "relist":
      return (
        <p className={NOTE}>
          {`Changed since the NFT got its details: ${changesText(state.changes)}. Relisting the Main NFT sends them to it.`}
        </p>
      );
    case "changed":
      return (
        <>
          {state.rejected?.rejected && (
            <Banner tone="attention" title="IDEEZA didn't update the NFT">
              {state.rejected.rejected.reason}
            </Banner>
          )}
          <p className={NOTE}>{`Changed since the NFT got its details: ${changesText(state.changes)}.`}</p>
          {presell ? (
            <p className={SMALL}>{presellLockLine(presell)}</p>
          ) : (
            <>
              <Button hierarchy="secondary" size="lg" className={big} onClick={() => onSend(state.changes)}>
                {state.rejected ? "Send it again" : "Update NFT"}
              </Button>
              <p className={SMALL}>IDEEZA checks the new details, then puts them on the NFT. Nothing is charged.</p>
            </>
          )}
        </>
      );
    case "waiting":
      return (
        <>
          <p className={NOTE}>
            {`Sent ${formatDateTime(state.request.at)}. IDEEZA checks the new details, then updates ${changesText(state.request.changes)} on the NFT.`}
          </p>
          <Button hierarchy="secondary" size="lg" className={big} onClick={() => onCancel(state.request.id)}>
            Cancel request
          </Button>
          <p className={SMALL}>You can cancel it until the NFT is updated.</p>
          <div className="flex min-w-0 flex-wrap items-center gap-4">
            <Badge tone="neutral">Prototype only</Badge>
            <button type="button" className={EARN_LINK} onClick={() => onReject(state.request.id)}>
              Turn it down
            </button>
          </div>
        </>
      );
  }
}
