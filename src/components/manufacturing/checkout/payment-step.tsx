"use client";

// Step 3, Make Payment (F15–F18, F21; CO-06…CO-14). All three ways work (D4):
// - the saved card and "Choose another way to pay" (CO-06);
// - Card · PayPal · Crypto as radio cards (rule 4). Card: Card Number, Expire, CVV and Remember me,
//   with the Figma's empty and not-valid messages once a field is left (CO-07…CO-09); PayPal: the
//   redirect note (CO-10). Both in test mode: nothing is charged.
// - Crypto: Select Token USDT / IDZ (CO-11, CO-12), Connect Wallet → "Connect Your Wallet" (CO-13:
//   the IDEEZA Wallet is the demo wallet; MetaMask, Wallet Connect and Coinbase Wallet aren't
//   available yet), then Wallet Connected (CO-14), with what the token amount is and what the
//   wallet holds (X12). Paying runs the demo wallet's own request.
// Where the money waits until delivery (D5) is said under the Total on every step (UX study U21).
// After "Choose another way to pay", "Use VISA ••5436" goes back to the saved card (U43).

import * as React from "react";
import { CreditCardIcon, EthereumIcon, PaypalIcon, PlusSignIcon, SquareLock02Icon, Calendar03Icon, Wallet02Icon } from "@hugeicons/core-free-icons";
import { Icon, type IconValue } from "@/components/dashboard/icon";
import { CoinGlyph } from "@/components/credits/payment-picker";
import { Badge, Button, ModalFrame, Radio, TestnetDemoBadge, TextInput, linkVariants } from "@/components/ideeza";
import { COINS, TEST_MODE_NOTE, WALLETS } from "@/lib/manufacturing/catalog";
import { cardNumberText, expiryText, type CardErrors, type CardFields } from "@/lib/manufacturing/checkout";
import { IDZ_USD_PRICE } from "@/lib/wallet/idz-price";
import { cn } from "@/lib/utils";
import { CheckRow } from "./address-dialogs";
import { maskedOf, type SavedCard } from "./saved-card";
import { CARD, CHOICE, CHOICE_OFF, CHOICE_ON, ERROR, LABEL } from "./styles";

export type PayWay = "saved" | "card" | "paypal" | "crypto";
export type Coin = (typeof COINS)[number];

const WAYS: readonly { id: Exclude<PayWay, "saved">; label: string; icon: IconValue }[] = [
  { id: "card", label: "Card", icon: CreditCardIcon },
  { id: "paypal", label: "PayPal", icon: PaypalIcon },
  { id: "crypto", label: "Crypto", icon: EthereumIcon },
];

const amountText = (n: number, coin: Coin): string => `${n.toLocaleString("en-US", { maximumFractionDigits: coin === "IDZ" ? 0 : 2 })} ${coin}`;

export function PaymentStep({
  saved,
  way,
  onWay,
  card,
  onCard,
  cardErrors,
  onCardBlur,
  remember,
  onRemember,
  coin,
  onCoin,
  coinAmount,
  balance,
  wallet,
  onConnect,
  coinNote = null,
}: {
  saved: SavedCard;
  way: PayWay;
  onWay: (w: PayWay) => void;
  card: CardFields;
  onCard: (next: CardFields) => void;
  /** Errors of the fields already left (or all, once Pay & Confirm was tried). */
  cardErrors: CardErrors;
  onCardBlur: (field: keyof CardFields) => void;
  remember: boolean;
  onRemember: (v: boolean) => void;
  coin: Coin;
  onCoin: (c: Coin) => void;
  /** The Total in the token picked (USDT one for one, IDZ at the one IDZ price). */
  coinAmount: number;
  /** What the connected wallet holds in the token; null before it is connected. */
  balance: number | null;
  wallet: { connected: boolean; short: string | null; detail: string | null };
  onConnect: () => void;
  /** U44: when neither token covers the total, which comes closest and how much is missing. */
  coinNote?: string | null;
}) {
  const [connecting, setConnecting] = React.useState(false);
  const labelId = React.useId();
  return (
    <div className="flex flex-col gap-[24px]">
      <div className="flex flex-col gap-[12px]">
        <h2 id={labelId} className={cn(LABEL, "m-0")}>
          Payment method
        </h2>
        {way === "saved" ? (
          <>
            <div className={cn(CARD, "flex items-center gap-[16px]")}>
              <Badge tone="blue">{saved.brand}</Badge>
              <span className="flex min-w-0 flex-col">
                <span className="text-md font-medium leading-md tabular-nums text-text-primary">{maskedOf(saved)}</span>
                <span className="text-sm leading-sm text-text-secondary">Expire Date: {saved.expiry}</span>
              </span>
            </div>
            <button type="button" onClick={() => onWay("card")} className={cn(linkVariants({ size: "md" }), "self-start underline [@media(pointer:coarse)]:min-h-[var(--touch-min)]")}>
              <Icon icon={PlusSignIcon} size={16} />
              Choose another way to pay
            </button>
            <TestModeLine />
          </>
        ) : (
          <>
            <WayChoice labelledBy={labelId} way={way} onWay={onWay} />
            <button type="button" onClick={() => onWay("saved")} className={cn(linkVariants({ size: "md" }), "self-start underline [@media(pointer:coarse)]:min-h-[var(--touch-min)]")}>
              {`Use ${saved.brand} ••${saved.last4}`}
            </button>
          </>
        )}
      </div>

      {way === "card" && <CardForm card={card} onCard={onCard} errors={cardErrors} onBlur={onCardBlur} remember={remember} onRemember={onRemember} />}

      {way === "paypal" && (
        <div className="flex flex-col gap-[8px]">
          <p className={cn(CARD, "m-0 text-md leading-md text-text-primary")}>You&apos;ll be redirected to PayPal to complete your payment securely.</p>
          <TestModeLine />
        </div>
      )}

      {way === "crypto" && (
        <div className="flex flex-col gap-[16px]">
          <TokenChoice coin={coin} onCoin={onCoin} />
          {coinNote && (
            <p role="status" className="m-0 text-md leading-md text-text-warning">
              {coinNote}
            </p>
          )}
          {wallet.connected ? (
            <div className="flex items-start gap-[12px] rounded-xl bg-bg-brand-subtle p-[16px]">
              <span aria-hidden className="mt-[2px] text-text-brand">
                <Icon icon={Wallet02Icon} size={24} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
                <span className="text-md font-semibold leading-md text-text-brand">Wallet Connected</span>
                <span className="font-mono text-md leading-md text-text-brand">{wallet.short}</span>
                <span className="flex flex-wrap items-center gap-[8px] text-sm leading-sm text-text-secondary">
                  IDEEZA Wallet · {wallet.detail} <TestnetDemoBadge />
                </span>
              </span>
            </div>
          ) : (
            <Button hierarchy="primary" size="lg" aria-haspopup="dialog" className="w-full" onClick={() => setConnecting(true)}>
              Connect Wallet
            </Button>
          )}
          <dl className="m-0 flex flex-col gap-[6px]">
            <div className="flex flex-wrap items-baseline justify-between gap-x-[16px]">
              <dt className="text-md leading-md text-text-secondary">You pay</dt>
              <dd className="m-0 text-md font-semibold leading-md tabular-nums text-text-primary">{amountText(coinAmount, coin)}</dd>
            </div>
            {balance !== null && (
              <div className="flex flex-wrap items-baseline justify-between gap-x-[16px]">
                <dt className="text-md leading-md text-text-secondary">Your balance</dt>
                <dd className={cn("m-0 text-md leading-md tabular-nums", balance < coinAmount ? "text-text-error" : "text-text-primary")}>{amountText(balance, coin)}</dd>
              </div>
            )}
          </dl>
          {coin === "IDZ" && <p className="m-0 text-sm leading-sm text-text-tertiary">Demo rate: 1 IDZ = ${IDZ_USD_PRICE}</p>}
        </div>
      )}

      {connecting && (
        <ConnectWalletDialog
          onClose={() => setConnecting(false)}
          onIdeeza={() => {
            onConnect();
            setConnecting(false);
          }}
        />
      )}
    </div>
  );
}

function TestModeLine() {
  return (
    <p className="m-0 flex flex-wrap items-center gap-[8px] text-sm leading-sm text-text-secondary">
      <TestnetDemoBadge /> {TEST_MODE_NOTE}
    </p>
  );
}

/** Card · PayPal · Crypto (CO-07): radio cards with arrow keys. */
function WayChoice({ labelledBy, way, onWay }: { labelledBy: string; way: PayWay; onWay: (w: PayWay) => void }) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const at = WAYS.findIndex((w) => w.id === way);
  const move = (from: number, dir: 1 | -1) => {
    const next = (from + dir + WAYS.length) % WAYS.length;
    onWay(WAYS[next].id);
    refs.current[next]?.focus();
  };
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="grid grid-cols-3 gap-[12px] max-sm:grid-cols-1">
      {WAYS.map((w, i) => {
        const on = w.id === way;
        return (
          <button
            key={w.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (at < 0 && i === 0) ? 0 : -1}
            onClick={() => onWay(w.id)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                e.preventDefault();
                move(i, 1);
              } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                e.preventDefault();
                move(i, -1);
              }
            }}
            className={cn(CHOICE, on ? CHOICE_ON : CHOICE_OFF)}
          >
            <Radio checked={on} decorative size="sm" />
            <span aria-hidden className={on ? "text-text-brand" : "text-[color:var(--color-icon-default)]"}>
              <Icon icon={w.icon} size={20} />
            </span>
            <span className="text-md font-medium leading-md text-text-primary">{w.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Card Number · Expire · CVV · Remember me (CO-07…CO-09). */
function CardForm({
  card,
  onCard,
  errors,
  onBlur,
  remember,
  onRemember,
}: {
  card: CardFields;
  onCard: (next: CardFields) => void;
  errors: CardErrors;
  onBlur: (field: keyof CardFields) => void;
  remember: boolean;
  onRemember: (v: boolean) => void;
}) {
  const ids = { number: React.useId(), expiry: React.useId(), cvv: React.useId() };
  const field = (k: keyof CardFields, label: string, input: React.ReactElement) => (
    <div className="flex min-w-0 flex-col gap-[6px]">
      <label htmlFor={ids[k]} className={LABEL}>
        {label}
      </label>
      {input}
      {errors[k] && (
        <p id={`${ids[k]}-error`} className={ERROR}>
          {errors[k]}
        </p>
      )}
    </div>
  );
  const common = (k: keyof CardFields) => ({
    id: ids[k],
    size: "lg" as const,
    onBlur: () => onBlur(k),
    invalid: !!errors[k],
    "aria-invalid": !!errors[k] || undefined,
    "aria-describedby": errors[k] ? `${ids[k]}-error` : undefined,
  });
  return (
    <div className="flex flex-col gap-[16px] [container-type:inline-size]">
      {field(
        "number",
        "Card Number",
        <TextInput
          {...common("number")}
          inputMode="numeric"
          autoComplete="cc-number"
          placeholder="Type your number"
          leading={<Icon icon={CreditCardIcon} size={16} />}
          value={card.number}
          onValueChange={(v) => onCard({ ...card, number: cardNumberText(v) })}
        />,
      )}
      <div className="grid grid-cols-2 gap-[16px]">
        {field(
          "expiry",
          "Expire",
          <TextInput
            {...common("expiry")}
            inputMode="numeric"
            autoComplete="cc-exp"
            placeholder="MM / YY"
            leading={<Icon icon={Calendar03Icon} size={16} />}
            value={card.expiry}
            onValueChange={(v) => onCard({ ...card, expiry: expiryText(v) })}
          />,
        )}
        {field(
          "cvv",
          "CVV",
          <TextInput
            {...common("cvv")}
            inputMode="numeric"
            autoComplete="cc-csc"
            placeholder="•••"
            maxLength={4}
            leading={<Icon icon={SquareLock02Icon} size={16} />}
            value={card.cvv}
            onValueChange={(v) => onCard({ ...card, cvv: v.replace(/\D/g, "").slice(0, 4) })}
          />,
        )}
      </div>
      <CheckRow checked={remember} onChange={onRemember}>
        Remember me
      </CheckRow>
      <TestModeLine />
    </div>
  );
}

/** Select Token (CO-11, CO-12): USDT · IDZ radio cards. */
function TokenChoice({ coin, onCoin }: { coin: Coin; onCoin: (c: Coin) => void }) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const labelId = React.useId();
  const move = (from: number, dir: 1 | -1) => {
    const next = (from + dir + COINS.length) % COINS.length;
    onCoin(COINS[next]);
    refs.current[next]?.focus();
  };
  return (
    <div className="flex flex-col gap-[10px]">
      <span id={labelId} className={LABEL}>
        Select Token
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className="grid grid-cols-2 gap-[12px]">
        {COINS.map((c, i) => {
          const on = coin === c;
          return (
            <button
              key={c}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onCoin(c)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                  e.preventDefault();
                  move(i, 1);
                } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                  e.preventDefault();
                  move(i, -1);
                }
              }}
              className={cn(CHOICE, "justify-center", on ? CHOICE_ON : CHOICE_OFF)}
            >
              <Radio checked={on} decorative size="sm" />
              <CoinGlyph coin={c} />
              <span className="text-md font-semibold leading-md text-text-primary">{c}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** "Connect Your Wallet" (CO-13): the IDEEZA Wallet (the demo wallet) connects; the other three
 *  aren't available yet. "I don't have a wallet" says what the IDEEZA Wallet is. */
function ConnectWalletDialog({ onClose, onIdeeza }: { onClose: () => void; onIdeeza: () => void }) {
  const [noWallet, setNoWallet] = React.useState(false);
  return (
    <ModalFrame open onClose={onClose} size="xs" sheet title="Connect Your Wallet" description="To continue, please connect a wallet. This allows us to securely verify your wallet and proceed.">
      <div className="flex flex-col gap-[12px]">
        {WALLETS.map((w) =>
          w.off ? (
            <div
              key={w.id}
              aria-disabled
              title={`${w.name}: ${w.off}`}
              className="flex min-h-[44px] items-center justify-between gap-[12px] rounded-xl bg-bg-subtle px-[16px] py-[10px] text-md leading-md text-text-disabled"
            >
              <span>{w.name}</span>
              <span className="text-sm leading-sm text-text-tertiary">{w.off}</span>
            </div>
          ) : (
            <Button key={w.id} hierarchy="primary" size="xl" className="w-full justify-between" iconTrailing={<Icon icon={Wallet02Icon} size={20} />} onClick={onIdeeza}>
              {w.name}
            </Button>
          ),
        )}
        <Button hierarchy="secondary" size="lg" className="w-full" iconLeading={<Icon icon={Wallet02Icon} size={18} />} aria-expanded={noWallet} onClick={() => setNoWallet(true)}>
          I don&apos;t have a wallet
        </Button>
        {noWallet && (
          <p role="status" className="m-0 flex flex-wrap items-center gap-[8px] text-sm leading-sm text-text-secondary">
            <TestnetDemoBadge /> Every IDEEZA account has the IDEEZA Wallet, with test USDT and IDZ. Pick it above, or pay by Card or PayPal.
          </p>
        )}
      </div>
    </ModalFrame>
  );
}
