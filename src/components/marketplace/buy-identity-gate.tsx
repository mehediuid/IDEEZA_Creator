"use client";

// Identity before any paid buy on Explore marketplace (gap 34). Buy now, Place bid, Claim the NFT and a
// resale's Buy all reach the demo wallet through `useWalletRequest().request`; on every marketplace page
// this gate stands in front of it (WalletRequestScope, mounted by app/(create)/marketplace/layout.tsx).
// A "purchase" or "bid" request from an account that never verified opens one DS dialog first:
//   "Verify your identity to buy" · "IDEEZA checks who buys NFTs once. It takes a minute." · Cancel · Verify now
// Verify now runs the same Level 1 identity step as Settings › Get paid (IdentityForm: legal name and
// country) and saves the same record (ideeza:commerce:kyc), so a withdrawal counts it done and it is never
// asked again; then the wallet's confirm opens on the same page with the same pick. Cancel leaves the page
// as it was (the request answers "rejected", which every buy flow already takes as "nothing happened").
// Every other request (signatures, listings) and an account already verified go straight through.

import * as React from "react";
import { Button, ModalFrame } from "@/components/ideeza";
import { IdentityForm } from "@/components/settings/get-paid/identity";
import { WalletRequestScope, useWalletRequest, type WalletRequestApi } from "@/components/wallet/wallet-provider";
import { parseKyc, readKycRaw } from "@/lib/commerce/kyc";
import type { RequestResult, WalletRequest } from "@/lib/wallet/types";

export const BUY_IDENTITY_TITLE = "Verify your identity to buy";
export const BUY_IDENTITY_LINE = "IDEEZA checks who buys NFTs once. It takes a minute.";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

/** A paid buy: what the gate asks about. */
export function needsBuyerIdentity(req: Pick<WalletRequest, "purpose">): boolean {
  return req.purpose === "purchase" || req.purpose === "bid";
}

type Pending = { step: "ask" | "form"; resolve: (verified: boolean) => void };

export function BuyIdentityGate({ children }: { children: React.ReactNode }) {
  const parent = useWalletRequest();
  const [pending, setPending] = React.useState<Pending | null>(null);
  const formId = React.useId();

  const request = React.useCallback<WalletRequestApi["request"]>(
    async (req, opts) => {
      if (needsBuyerIdentity(req) && !parseKyc(readKycRaw())) {
        const verified = await new Promise<boolean>((resolve) => setPending({ step: "ask", resolve }));
        if (!verified) return { ok: false, reason: "rejected" } as RequestResult;
      }
      return parent.request(req, opts);
    },
    [parent],
  );
  const api = React.useMemo<WalletRequestApi>(() => ({ ...parent, request }), [parent, request]);

  const finish = (verified: boolean) => {
    pending?.resolve(verified);
    setPending(null);
  };

  return (
    <WalletRequestScope api={api}>
      {children}
      {pending && (
        <ModalFrame
          open
          onClose={() => finish(false)}
          size="sm"
          sheet
          bodyClassName={pending.step === "ask" ? "pb-0" : undefined}
          title={BUY_IDENTITY_TITLE}
          description={pending.step === "ask" ? BUY_IDENTITY_LINE : "Your legal name and country. Asked once: buying and withdrawing both count it."}
          footer={
            <div className="ml-auto flex flex-wrap justify-end gap-4">
              <Button type="button" hierarchy="ghost" size="lg" className={TAP} onClick={() => finish(false)}>
                Cancel
              </Button>
              {pending.step === "ask" ? (
                <Button type="button" hierarchy="primary" size="lg" className={TAP} onClick={() => setPending({ ...pending, step: "form" })}>
                  Verify now
                </Button>
              ) : (
                <Button type="submit" form={formId} hierarchy="primary" size="lg" className={TAP}>
                  Verify and continue
                </Button>
              )}
            </div>
          }
        >
          {pending.step === "form" ? <IdentityForm formId={formId} onVerified={() => finish(true)} /> : null}
        </ModalFrame>
      )}
    </WalletRequestScope>
  );
}
