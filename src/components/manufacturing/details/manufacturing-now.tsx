"use client";

// One line on a project's or a product's own page saying where it stands in Manufacturing (owner,
// 2026-11-30: "the product or project that is in manufacturing — some info about it should be
// visible on the first page"; the way in stays the ⋯ menu's Send to manufacturing). Owner only:
// the caller shows it where the owner's facts show. Nothing in Manufacturing → nothing drawn.
//
//   🏭 Manufacturing  [In Progress]  ORD-102394 · 20 pcs · Arrives by 10 Dec   View order   +1 more
//
// The status, its words and its link come from lib/manufacturing/project-status.ts (the one that
// needs the person most); the order chip and the row line are the Manufacturing page's own.

import * as React from "react";
import Link from "next/link";
import { FactoryIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, linkVariants } from "@/components/ideeza";
import { pcs } from "@/lib/manufacturing/money";
import { manufacturingStatusOf, manufacturingWordsOf, type ManufacturingStatus, type ManufacturingTarget } from "@/lib/manufacturing/project-status";
import { hubHref } from "@/lib/manufacturing/routes";
import { useManufacturing } from "@/lib/manufacturing/store";
import { cn } from "@/lib/utils";
import { OrderChip } from "../kit";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function partsOf(s: ManufacturingStatus): { chip: React.ReactNode; text: string; link: string } {
  switch (s.kind) {
    case "order":
      return { chip: <OrderChip status={s.status} />, text: [s.order.id, pcs(s.order.volume), s.line].filter(Boolean).join(" · "), link: "View order" };
    case "checkout":
      return { chip: <Badge tone="brand">Quote accepted</Badge>, text: "Not paid yet", link: "Continue to checkout" };
    case "quotes": {
      const words = [s.received ? count(s.received, "quote received", "quotes received") : null, s.waiting ? count(s.waiting, "manufacturer", "manufacturers") + " still quoting" : null];
      return { chip: <Badge tone="neutral">Quotes</Badge>, text: words.filter(Boolean).join(" · "), link: "View quotes" };
    }
    case "draft":
      return { chip: <Badge tone="neutral">Draft</Badge>, text: "Not sent to manufacturers yet", link: "Open draft" };
    case "made":
      return { chip: <OrderChip status={s.status} />, text: `Last made: ${s.order.id} · ${pcs(s.order.volume)}`, link: "View order" };
  }
}

/** "Manufacturing · In Progress · +1 more" for a My projects card, when it has work in
 *  Manufacturing; else nothing (owner 2026-11-30: My projects says which ones are). Plain text: the
 *  card's one link is the card itself. */
export function ManufacturingCardLine({ target }: { target: ManufacturingTarget }) {
  const { hydrated, data, now } = useManufacturing();
  const s = hydrated ? manufacturingStatusOf(data, target, now) : null;
  if (!s) return null;
  return (
    <p className="mt-[2px] flex min-w-0 items-center gap-[6px] text-sm leading-sm text-text-secondary">
      <Icon icon={FactoryIcon} size={14} className="shrink-0" />
      <span className="truncate">Manufacturing · {manufacturingWordsOf(s)}</span>
    </p>
  );
}

export function ManufacturingNow({ target, className }: { target: ManufacturingTarget; className?: string }) {
  const { hydrated, data, now } = useManufacturing();
  const s = React.useMemo(() => (hydrated ? manufacturingStatusOf(data, target, now) : null), [hydrated, data, target, now]);
  if (!s) return null;
  const { chip, text, link } = partsOf(s);
  return (
    <div role="group" aria-label="Manufacturing" className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-sm leading-sm text-text-secondary", className)}>
      <span className="inline-flex items-center gap-[6px] font-medium text-text-primary">
        <Icon icon={FactoryIcon} size={16} />
        Manufacturing
      </span>
      {chip}
      {text && <span className="[overflow-wrap:anywhere]">{text}</span>}
      <Link href={s.href} className={linkVariants({ size: "sm" })}>
        {link}
      </Link>
      {s.more > 0 && (
        <Link href={hubHref(s.kind === "order" ? "active" : s.kind === "draft" ? "draft" : "quotes")} className={linkVariants({ color: "neutral", size: "sm" })}>
          +{s.more} more
        </Link>
      )}
    </div>
  );
}
