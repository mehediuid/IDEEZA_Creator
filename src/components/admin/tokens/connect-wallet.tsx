"use client";

// Tokens › "Connect a Wallet" (Figma Super Admin V2 › IDEEZ Token 11322:14730 / 11322:15320), shared by every
// Tokens page that acts on the chain (Mint Tokens, Deposit Tokens, Withdraw, Deposit Reward, Release, the
// outside airdrop contract).
//
// The Figma's four wallets in its order (IDEEZA Wallet, MetaMask, Wallet Connect, Coinbase Wallet) and "I
// don't have a wallet", with its second wording (the first named another product's token, "$BEST", and
// both spoke of buying in a mint flow: the words now say what the admin does). Prototype only: every wallet
// connects this browser's demo wallet, the one the sidebar's wallet button shows, so the two never disagree.
// "I don't have a wallet" says how an admin gets one instead of leaving the page.

import * as React from "react";
import { Wallet01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, ModalFrame } from "@/components/ideeza";
import { shortAddress } from "@/lib/wallet/demo-wallet";
import { useTokenWallet } from "./use-token-stores";

export const WALLETS = ["IDEEZA Wallet", "MetaMask", "Wallet Connect", "Coinbase Wallet"] as const;

export function ConnectWalletDialog({ open, onClose, onConnected, action }: { open: boolean; onClose: () => void; onConnected?: () => void; action?: string }) {
  const { connect } = useTokenWallet();
  const [noWallet, setNoWallet] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const close = () => {
    setNoWallet(false);
    setFailed(false);
    onClose();
  };
  const pick = () => {
    if (!connect()) {
      setFailed(true);
      return;
    }
    close();
    onConnected?.();
  };
  return (
    <ModalFrame open={open} onClose={close} title="Connect a Wallet" size="sm" sheet>
      <div className="flex flex-col gap-6">
        <p className="text-md font-regular leading-md text-text-secondary">
          {action ?? "To act on the blockchain, connect the wallet that holds IDEEZA's $IDZ."} If you already have a wallet, select your wallet from the options below.
        </p>
        <div className="flex flex-col gap-4">
          {WALLETS.map((w) => (
            <Button key={w} hierarchy="secondary" size="lg" className="w-full justify-between" onClick={pick}>
              {w}
              <Icon icon={Wallet01Icon} />
            </Button>
          ))}
          <Button hierarchy="ghost" size="lg" className="w-full" onClick={() => setNoWallet(true)} aria-expanded={noWallet}>
            <Icon icon={Wallet01Icon} />I don&apos;t have a wallet
          </Button>
        </div>
        {noWallet && (
          <p role="status" className="text-sm font-regular leading-sm text-text-secondary">
            IDEEZA&apos;s tokens are held in the IDEEZA Wallet. Ask IDEEZA&apos;s finance team to add your account to it, then connect it here.
          </p>
        )}
        {failed && (
          <p role="alert" className="text-sm font-regular leading-sm text-text-error">
            This browser couldn&apos;t save the connection. Free some space in it, then try again.
          </p>
        )}
        <p className="text-xs font-regular leading-xs text-text-tertiary">Prototype only: every wallet connects this browser&apos;s demo wallet.</p>
      </div>
    </ModalFrame>
  );
}

/** A wallet row for a popup: "Connect Wallet" while none is, else the address. */
export function WalletLine({ onConnect }: { onConnect: () => void }) {
  const { connected, address } = useTokenWallet();
  if (connected === null) return <span className="text-md font-regular leading-md text-text-tertiary">…</span>;
  if (!connected || !address)
    return (
      <Button hierarchy="outline-brand" size="sm" onClick={onConnect}>
        Connect Wallet
      </Button>
    );
  return <span className="font-mono text-md font-regular leading-md text-text-primary">{shortAddress(address)}</span>;
}
