"use client";

// NFT Marketplace's shared parts (Marketplace and Purchase History), from the panel's own pieces:
// - NftMintMark: the Figma's mark after a listing's title — Minted (green tick), Lazy Minted (yellow clock),
//   Not Minted (red ✕) — its words in the DS Tooltip on hover (the blog list's hover tip) and for a screen
//   reader (Users › Projects' MintMark, in this page's words).
// - ListingStatusBadge / statusInk: Active (green), Transferred (red), Sold Out (yellow), as the Figma; and
//   Restricted and Removed in Users › Projects & Products' own tones.
// - PersonLink: a creator's name opening their row in User Management, plain words when they aren't there.
// - RowMenu: Income Sources' ⋮ trigger with the DS Menu (above the row's stretched link).
// - NftFacts: the Figma's "Label : Value" card — the freelance kit's Facts rows in a bordered box.
// - useParamInAddress: ?nft= / ?sale= opens the details (Back closes it).
// - usePagedBy: the Figma's rows a page (12), the freelance kit's paging with its own size.
// - Rows / NoMatch: the loading rows (DS Skeleton) and the no-match line with Clear filters.

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CancelCircleIcon, CheckmarkCircle02Icon, Clock01Icon, MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Menu, Skeleton, type BadgeTone, type MenuItem } from "@/components/ideeza";
import { Facts } from "@/components/freelance/kit";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { LISTING_STATUS_WORD, MINT_MARK_WORD, personHrefOf, type ListingStatus, type MintMark, type NftPerson } from "@/lib/admin/nft-market";
import { cn } from "@/lib/utils";

export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
/** The Figma's rows a page on both lists. */
export const NFT_PAGE_SIZE = 12;

// ── The mint mark ────────────────────────────────────────────────────────────

const MINT_ICON = { minted: CheckmarkCircle02Icon, lazy: Clock01Icon, none: CancelCircleIcon } as const;
const MINT_INK: Record<MintMark, string> = {
  minted: "text-[color:var(--color-icon-success)]",
  lazy: "text-[color:var(--color-icon-warning)]",
  none: "text-[color:var(--color-icon-error)]",
};

export function NftMintMark({ mint }: { mint: MintMark }) {
  const { setAnchor, show, hide, node } = useHoverTip(MINT_MARK_WORD[mint]);
  return (
    // Above the row's stretched link (freelance DataTable), so the pointer reaches it; a click still goes on
    // to the link it sits in.
    <span ref={setAnchor} onPointerEnter={show} onPointerLeave={() => hide()} className={cn("relative z-sticky inline-flex shrink-0", MINT_INK[mint])}>
      <Icon icon={MINT_ICON[mint]} size={18} aria-hidden />
      <span className="sr-only">{`, ${MINT_MARK_WORD[mint]}`}</span>
      {node}
    </span>
  );
}

// ── Status ───────────────────────────────────────────────────────────────────

const STATUS_TONE: Record<ListingStatus, BadgeTone> = { active: "success", transferred: "error", "sold-out": "warning", restricted: "error", removed: "neutral" };
/** The status as words in its tone (the details' Status row: coloured words, no badge). */
export const STATUS_INK: Record<ListingStatus, string> = { active: "text-text-success", transferred: "text-text-error", "sold-out": "text-text-warning", restricted: "text-text-error", removed: "text-text-secondary" };

export function ListingStatusBadge({ status }: { status: ListingStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{LISTING_STATUS_WORD[status]}</Badge>;
}

// ── People and links ─────────────────────────────────────────────────────────

/** Brand ink, as the Figma's purple names: a link. */
export const LINK_INK =
  "rounded-sm text-text-brand outline-none hover:text-text-brand-hover hover:underline focus-visible:ring-2 focus-visible:ring-border-focus";

/** A person's name: their row in User Management when they are on it, else plain words. `quiet` draws the
 *  link in the text's own ink (the table's Created by), the details draw it in brand ink. */
export function PersonLink({ person, quiet = false }: { person: NftPerson; quiet?: boolean }) {
  const href = personHrefOf(person);
  if (!href) return <span>{person.name}</span>;
  return (
    <Link
      href={href}
      className={cn(
        // relative: above a row's stretched link, so this one is the one clicked.
        "relative",
        quiet ? "rounded-sm text-text-primary outline-none hover:text-text-brand hover:underline focus-visible:ring-2 focus-visible:ring-border-focus" : LINK_INK,
      )}
    >
      {person.name}
    </Link>
  );
}

// ── The ⋮ menu ───────────────────────────────────────────────────────────────

export function RowMenu({ label, items }: { label: string; items: MenuItem[] }) {
  return (
    <Menu
      label={label}
      align="end"
      items={items}
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={label}
          className="relative z-sticky inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

// ── The details card ─────────────────────────────────────────────────────────

/** The Figma's "Label : Value" rows in their bordered card. */
export function NftFacts({ rows, label }: { rows: readonly [React.ReactNode, React.ReactNode][]; label: string }) {
  return (
    <div role="group" aria-label={label} className="rounded-2xl border border-solid border-border-subtle px-8 py-8">
      <Facts rows={rows} />
    </div>
  );
}

// ── The open item in the address ─────────────────────────────────────────────

/** ?<param>=<id> opens a row's details (Back closes it); closing goes back when this page opened it, else
 *  drops it in place. */
export function useParamInAddress(param: string) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const id = search.get(param);
  const [seenWithout, setSeenWithout] = React.useState(!id);
  if (!id && !seenWithout) setSeenWithout(true);
  const openedHere = !!id && seenWithout;
  const hrefWith = React.useCallback(
    (value: string | null) => {
      const sp = new URLSearchParams(search.toString());
      if (value) sp.set(param, value);
      else sp.delete(param);
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [param, pathname, search],
  );
  return {
    id,
    hrefWith,
    open: (value: string) => router.push(hrefWith(value), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith(null), { scroll: false })),
  };
}

// ── Paging ───────────────────────────────────────────────────────────────────

/** The freelance kit's usePaged with the Figma's own page size. */
export function usePagedBy<R>(rows: readonly R[], resetKey: string, size = NFT_PAGE_SIZE) {
  const [page, setPage] = React.useState(1);
  const [key, setKey] = React.useState(resetKey);
  if (key !== resetKey) {
    setKey(resetKey);
    setPage(1);
  }
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(page, pageCount);
  return { page: p, setPage, pageCount, pageRows: rows.slice((p - 1) * size, p * size) };
}

// ── Loading and no match ─────────────────────────────────────────────────────

export function Rows({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
      {Array.from({ length: 12 }, (_, i) => (
        <Skeleton key={i} className="h-[20px] w-full rounded-md" />
      ))}
    </div>
  );
}

export function NoMatch({ words, onClear }: { words: string; onClear: () => void }) {
  return (
    <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
      <p className="m-0 text-md leading-md text-text-primary">{words}</p>
      <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClear}>
        Clear filters
      </Button>
    </div>
  );
}
