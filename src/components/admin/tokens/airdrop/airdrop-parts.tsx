"use client";

// Tokens › Airdrop's shared parts: the status badge (the Figma's colours: Approved green, Claimed violet,
// Not Claimed yellow, Expired red; a request still waiting grey, "Waiting for approval"), the points words
// ("46,936 Points" over "46,936 $IDZ": 1 point is 1 IDZ), the network's name, and the small Approve button
// that stands in a waiting request's Status cell.

import * as React from "react";
import { Badge, Button, type BadgeTone } from "@/components/ideeza";
import { AIRDROP_STATUS_WORD, type AirdropStatus } from "@/lib/admin/airdrop";
import type { ChainNetwork } from "@/lib/admin/chains";
import { countWords, idzWords } from "@/lib/admin/tokens";
import { cn } from "@/lib/utils";
import { TAP } from "../../presell/presell-parts";

const TONE: Record<AirdropStatus, BadgeTone> = { pending: "neutral", approved: "success", "not-claimed": "warning", claimed: "brand", expired: "error" };
/** The module's words, with the Figma's "Not Claim" made English. */
export const STATUS_WORD: Record<AirdropStatus, string> = { ...AIRDROP_STATUS_WORD, "not-claimed": "Not Claimed" };

export function AirdropStatusBadge({ status }: { status: AirdropStatus }) {
  return <Badge tone={TONE[status]}>{STATUS_WORD[status]}</Badge>;
}

export const pointsWords = (n: number) => `${countWords(n)} ${n === 1 ? "Point" : "Points"}`;

/** The Figma's two lines: the points (semibold), the IDZ they are worth under them. */
export function PointsText({ points }: { points: number }) {
  return (
    <span className="flex flex-col items-start">
      <span className="whitespace-nowrap font-semibold tabular-nums">{pointsWords(points)}</span>
      <span className="whitespace-nowrap text-sm leading-sm tabular-nums text-text-secondary">{idzWords(points)}</span>
    </span>
  );
}

/** A network's name from Blockchain Network, or its id when it was removed there. */
export const networkNameOf = (networks: readonly ChainNetwork[] | null, id: string) => networks?.find((n) => n.id === id)?.name ?? id;
export const chainIdOf = (networks: readonly ChainNetwork[] | null, id: string) => networks?.find((n) => n.id === id)?.chainId ?? null;

/** The Figma's small Approve in a waiting request's Status cell (above a row's stretched link). The page's
 *  one brand fill is Send New Airdrop, so it is the DS brand outline. */
export function ApproveButton({ label, onApprove, className }: { label: string; onApprove: () => void; className?: string }) {
  return (
    <Button type="button" hierarchy="outline-brand" size="sm" aria-label={label} className={cn("relative z-sticky", TAP, className)} onClick={onApprove}>
      Approve
    </Button>
  );
}
