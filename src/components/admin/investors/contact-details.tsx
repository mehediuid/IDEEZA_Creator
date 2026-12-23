"use client";

// Investor › Contact's Investor Details (the Figma's 14617:43795), in the panel's own parts: the DS Drawer
// docked at the right (a full screen on a phone), as the Figma draws it. Its head is the investor (avatar,
// name, Verified, the ⋮ with Edit and Delete), then the three figures (Ownership, Invested, Shares), the
// Investment overview with a card for each holder (their ID number, address, amount, ownership, shares,
// type of share and day), Contact (the freelance Facts rows), Documents & compliance (Service Provider ›
// Documents' file rows) and Crypto investment.

import * as React from "react";
import { CheckmarkBadge01Icon, Delete02Icon, Edit02Icon, MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Badge, Banner, Drawer, Menu, type MenuItem } from "@/components/ideeza";
import { Facts } from "@/components/freelance/kit";
import { countryNameOf } from "@/lib/account/countries";
import {
  SHARE_WORD,
  countWords,
  dayWords,
  holdersWords,
  moneyWords,
  ownershipWords,
  placeWords,
  priceWords,
  roundName,
  type Holding,
  type InvestorContact,
} from "@/lib/admin/investor-contacts";
import { FileRow } from "../documents/document-dialogs";

const H3 = "m-0 text-md font-semibold leading-md text-text-primary";
const CARD = "rounded-xl border border-solid border-border-subtle bg-bg-surface";

export function StatusBadge({ c }: { c: Pick<InvestorContact, "status"> }) {
  return <Badge tone={c.status === "Active" ? "success" : "neutral"}>{c.status}</Badge>;
}

export function VerifiedMark({ c, words = false }: { c: Pick<InvestorContact, "verified">; words?: boolean }) {
  if (!c.verified) return words ? <Badge tone="neutral">Not verified yet</Badge> : null;
  if (words)
    return (
      <Badge tone="success" icon={<Icon icon={CheckmarkBadge01Icon} size={12} />}>
        Verified
      </Badge>
    );
  return (
    <span className="inline-flex shrink-0 text-[color:var(--color-icon-success)]">
      <Icon icon={CheckmarkBadge01Icon} size={16} />
      <span className="sr-only">, identity verified</span>
    </span>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className={`${CARD} flex min-w-0 flex-col gap-1 px-6 py-5`}>
      <span className="text-sm leading-sm text-text-secondary">{label}</span>
      <span className="truncate text-lg font-semibold leading-lg text-text-primary tabular-nums">{value}</span>
    </div>
  );
}

function HolderCard({ h, n, color }: { h: Holding; n: number; color: string }) {
  return (
    <li className={`${CARD} flex flex-col`}>
      <div className="flex items-center justify-between gap-4 border-0 border-b border-solid border-border-subtle px-6 py-5">
        <span className="flex min-w-0 items-center gap-4">
          <Avatar size="sm" initials={h.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()} color={color} />
          <span className="flex min-w-0 flex-col gap-1">
            <span className="truncate text-md font-medium leading-md text-text-primary">{h.name}</span>
            <span className="text-sm leading-sm text-text-secondary">Holder {n}</span>
          </span>
        </span>
        <Badge tone="brand">{roundName(h.round)}</Badge>
      </div>
      <Facts
        className="px-6 py-5"
        rows={[
          ["ID number (Passport/NID)", h.idNumber],
          ["Address", <span key="a" className="[overflow-wrap:anywhere]">{h.address}</span>],
          ["Amount invested", moneyWords(h.amount)],
          ["Ownership", ownershipWords(h.ownership)],
          ["No. of shares", <span key="s">{`${countWords(h.shares)} at ${priceWords(h.price)}`}</span>],
          ["Type of share", <Badge key="t" tone="brand">{SHARE_WORD[h.shareType]}</Badge>],
          ["Investment date", dayWords(h.on)],
        ]}
      />
    </li>
  );
}

export function ContactDetails({
  c,
  onEdit,
  onDelete,
  onClose,
  covered,
}: {
  c: InvestorContact;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
  /** A delete confirm is open on top. */
  covered?: boolean;
}) {
  const items: MenuItem[] = [
    { id: "edit", label: "Edit", icon: <Icon icon={Edit02Icon} size={16} />, onSelect: onEdit },
    { id: "delete", label: "Delete", icon: <Icon icon={Delete02Icon} size={16} />, danger: true, onSelect: onDelete },
  ];
  const first = c.name.split(/\s+/)[0];
  return (
    <Drawer open onClose={onClose} title="Investor details" covered={covered}>
      {/* relative: the screen-reader words (sr-only) stay inside the scrolling body. */}
      <div className="relative flex flex-col gap-10">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-5">
            <Avatar size="lg" initials={c.initials} color={c.color} />
            <div className="flex min-w-0 flex-col gap-2">
              <span className="flex flex-wrap items-center gap-3">
                <span className="text-xl font-semibold leading-xl text-text-primary [overflow-wrap:anywhere]">{c.name}</span>
                <VerifiedMark c={c} words />
              </span>
              <span className="text-md leading-md text-text-secondary">{`${c.type} · ${placeWords(c)}`}</span>
            </div>
          </div>
          <Menu
            label={`Manage ${c.name}`}
            items={items}
            align="end"
            trigger={(props) => (
              <button
                {...props}
                type="button"
                aria-label={`More for ${c.name}`}
                className="inline-flex size-[var(--touch-min)] shrink-0 cursor-pointer items-center justify-center rounded-full text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus"
              >
                <Icon icon={MoreVerticalIcon} size={20} />
              </button>
            )}
          />
        </div>

        <div className="grid grid-cols-3 gap-4">
          <Figure label="Ownership" value={ownershipWords(c.ownership)} />
          <Figure label="Invested" value={moneyWords(c.amount)} />
          <Figure label="Shares" value={countWords(c.shares)} />
        </div>

        {c.status === "Closed" && c.closedOn && (
          <Banner tone="info" title={`Sold every share on ${dayWords(c.closedOn)}`}>
            {`${first} holds no part of IDEEZA now. What they invested stays on their record.`}
          </Banner>
        )}
        {!c.verified && (
          <Banner tone="attention" title="Identity not verified yet">
            {`IDEEZA is checking ${first}'s ID documents.`}
          </Banner>
        )}

        <section className="flex flex-col gap-5">
          <h3 className={H3}>{`Investment overview (${holdersWords(c)})`}</h3>
          <ul role="list" className="m-0 flex list-none flex-col gap-5 p-0">
            {c.holdings.map((h, i) => (
              <HolderCard key={`${h.name}-${i}`} h={h} n={i + 1} color={c.color} />
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-5">
          <h3 className={H3}>Contact</h3>
          <Facts
            className={`${CARD} px-6 py-5`}
            rows={[
              ["Email address", <span key="e" className="[overflow-wrap:anywhere]">{c.email}</span>],
              ["Investor type", c.type],
              ["Phone", c.phone || "Not added"],
              ["Country", countryNameOf(c.country)],
              ["City", c.city],
              ["Finder name", c.finderName || "Nobody"],
              ["Finder fees", c.finderFee === null ? "None" : moneyWords(c.finderFee)],
              ["Activity status", <StatusBadge key="s" c={c} />],
            ]}
          />
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h3 className={H3}>Documents &amp; compliance</h3>
            {c.sample && c.files.length > 0 && <Badge tone="neutral">Sample files</Badge>}
          </div>
          {c.files.length ? (
            <ul role="list" className="m-0 flex list-none flex-col divide-y divide-solid divide-border-subtle p-0">
              {c.files.map((f, i) => (
                <FileRow key={`${f.name}-${i}`} f={f} sample={c.sample && !f.url} />
              ))}
            </ul>
          ) : (
            <p className="m-0 text-md leading-md text-text-secondary">No documents added yet.</p>
          )}
        </section>

        <section className="flex flex-col gap-4">
          <h3 className={H3}>Crypto investment</h3>
          {c.crypto ? (
            <div className="grid grid-cols-2 gap-4">
              <Figure label="IDZ tokens" value={countWords(c.crypto.tokens)} />
              <Figure label="Discount" value={`${c.crypto.discount}%`} />
            </div>
          ) : (
            <p className="m-0 text-md leading-md text-text-secondary">{`${first} bought no IDZ tokens.`}</p>
          )}
        </section>
      </div>
    </Drawer>
  );
}
