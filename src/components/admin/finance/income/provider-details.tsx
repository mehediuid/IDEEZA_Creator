"use client";

// Finance › Income Sources › Service Providers: one order's "Transaction Details" (Figma 7540:142470,
// its download menu 7540:142670), drawn with the details dialogs' shared look (income-parts.tsx:
// FactColumns, DetailsSection, DetailsFoot), plus the bits the list and a freelancer's History page
// share (providers-page.tsx, provider-history-page.tsx).
// - The order's facts in three columns (one in a narrow dialog), the freelancer on top of the first (the
//   Service Providers list's verified mark on a sample freelancer, whose name links to their Service
//   Providers details): Order ID, Status, Order Date with its time · Order Amount, IDEEZA Fees (10%),
//   what the client paid (the fee is added on top of the work) and what the freelancer got (the whole
//   work) · the client who paid, Payment Method, the transaction id and the Note ("None" when none).
// - A refund isn't done here: a freelance order is refunded through Service Provider › Dispute List,
//   and the dialog says so with the way there.
// - Order History: how many orders the freelancer has, the download menu (PDF · CSV · XLSX of every one)
//   and "View All Transactions" to the freelancer's History page. The foot holds the page's quiet menu
//   items (Add Note, Download Invoice, Archive) as the Figma's menu has them; they call `onAction`.
// Opened from any Income Sources page (the Report too): the foot follows that page's menu. While a Note
// dialog is open over it, `covered` hands that dialog the keyboard and Escape.

import * as React from "react";
import NextLink from "next/link";
import { CheckmarkBadge01Icon, LinkSquare02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, ModalFrame, buttonVariants, linkVariants, type AvatarLabelGroupSize } from "@/components/ideeza";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { usePostToast } from "@/components/innovations/toast";
import { FREELANCE_FEE_PCT, personOf, providerHistoryOf, providerOf, type Provider } from "@/lib/admin/income";
import { SAMPLE_FREELANCERS } from "@/lib/admin/provider-work";
import {
  centsWords,
  countWords,
  dateWords,
  exportFileOf,
  menuOf,
  shownOf,
  timeWords,
  type ExportKind,
  type IncomeStore,
  type ShownTx,
} from "@/lib/admin/income-actions";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { adminHref } from "../../nav";
import {
  AmountText,
  DetailsFoot,
  DetailsSection,
  ExportMenu,
  FactColumns,
  MethodText,
  NoteWords,
  PersonWords,
  TxStatusBadge,
  saveFile,
  type DetailsProps,
} from "./income-parts";
import { useIncome } from "./use-income";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

// ── Shared with the list and the History page ────────────────────────────────

export const PROVIDERS_INCOME_HREF = adminHref("finance/income-sources/service-providers");
export const DISPUTES_HREF = adminHref("service-provider/disputes");
/** A freelancer's History page (Figma "Service provider History", 7540:142871). */
export const providerHistoryHref = (p: Provider) => `${PROVIDERS_INCOME_HREF}/history/${encodeURIComponent(p.id)}`;
/** A sample freelancer's details on Service Provider › Service Providers (?provider=<id>); null for the rest. */
export const providerProfileHref = (p: Provider) => (p.sample ? `${adminHref("service-provider/providers")}?${new URLSearchParams({ provider: p.id })}` : null);

/** The freelancer number behind an id in the address ("kael" → 0, "fl25" → 25), or null. */
export function providerNumberOf(id: string): number | null {
  const sample = SAMPLE_FREELANCERS.findIndex((f) => f.id === id);
  if (sample >= 0) return sample;
  const m = /^fl(\d+)$/.exec(id);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= SAMPLE_FREELANCERS.length && providerOf(n).id === id ? n : null;
}

/** A sample freelancer's own avatar colour (the Creator panel's); the avatar's own for the rest. */
const toneOf = (n: number) => SAMPLE_FREELANCERS[n]?.tone;

/** The Service Providers list's mark: identity verified (the sample freelancers are). */
function VerifiedMark() {
  return (
    <span className="inline-flex shrink-0 text-[color:var(--color-icon-success)]">
      <Icon icon={CheckmarkBadge01Icon} size={16} />
      <span className="sr-only">, identity verified</span>
    </span>
  );
}

/** The freelancer: avatar, name with the verified mark, "Freelancer · role" under it. `link` makes a
 *  sample freelancer's name the way to their Service Providers details. */
export function ProviderName({ n, link = false, size, className }: { n: number; link?: boolean; size?: AvatarLabelGroupSize; className?: string }) {
  const p = providerOf(n);
  const href = link ? providerProfileHref(p) : null;
  return (
    <AvatarLabelGroup
      initials={p.initials}
      color={toneOf(n)}
      size={size}
      supporting={`Freelancer · ${p.role}`}
      name={
        <span className="inline-flex min-w-0 max-w-full items-center gap-3">
          {href ? (
            <NextLink
              href={href}
              className="truncate rounded-sm text-text-primary underline-offset-2 outline-none hover:underline focus-visible:shadow-focus-brand"
            >
              {p.name}
            </NextLink>
          ) : (
            <span className="truncate">{p.name}</span>
          )}
          {p.sample && <VerifiedMark />}
        </span>
      }
      className={cn("max-w-full", className)}
    />
  );
}

/** A row's note on one line, cut with … when it doesn't fit (the whole of it in the DS tooltip then);
 *  "None" when there is none. A click opens the row (the words sit over the row's link). */
export function NoteCell({ x, onOpen }: { x: ShownTx; onOpen: () => void }) {
  const text = x.note ?? "";
  const { setAnchor, show, hide, node } = useHoverTip(text, "start", { wrap: text.length > 60 });
  const ref = React.useRef<HTMLElement | null>(null);
  if (!x.note) return <span className="text-text-tertiary">None</span>;
  const maybeShow = () => {
    const el = ref.current;
    if (el && el.scrollWidth > el.clientWidth + 1) show();
  };
  return (
    <>
      <span
        ref={(el) => {
          ref.current = el;
          setAnchor(el);
        }}
        onPointerEnter={maybeShow}
        onPointerLeave={() => hide()}
        onClick={onOpen}
        className="relative block max-w-[160px] cursor-pointer truncate"
      >
        {x.note}
      </span>
      {node}
    </>
  );
}

/** Every order of a freelancer since launch, newest first, with the admin's record on it. */
export function providerRowsOf(n: number, today: DayKey, store: IncomeStore): ShownTx[] {
  return providerHistoryOf(n, today, today, 100_000).map((x) => shownOf(x, store));
}

/** "ideeza-kael-orders-2026-12-19.csv". */
export const historyNameOf = (p: Provider, today: DayKey, kind: ExportKind) => `ideeza-${p.id}-orders-${today}.${kind}`;

// ── The dialog ───────────────────────────────────────────────────────────────

export function ProviderDetails({ x, today, page, onClose, onAction, covered = false }: DetailsProps<"providers">) {
  const income = useIncome();
  const toast = usePostToast();
  const provider = providerOf(x.provider);
  const client = personOf(x.person);
  const refunded = x.shown === "refunded";
  const orders = React.useMemo(() => providerHistoryOf(x.provider, today, today, 100_000).length, [x.provider, today]);

  const download = (kind: ExportKind) => {
    if (!income.store) return;
    const rows = providerRowsOf(x.provider, today, income.store);
    const name = historyNameOf(provider, today, kind);
    saveFile(exportFileOf(rows, "providers", kind, { from: rows.at(-1)?.day ?? today, to: today }, today), kind, name);
    toast(`${name} is downloading: ${rows.length.toLocaleString("en-US")} ${rows.length === 1 ? "order" : "orders"} of ${provider.name}.`);
  };

  return (
    <ModalFrame
      open
      onClose={onClose}
      covered={covered}
      title="Transaction Details"
      description={`Freelance order ${x.orderId}`}
      size="lg"
      sheet
      footer={<DetailsFoot items={menuOf(x, page)} onPress={(m) => onAction(m.action)} />}
    >
      <div className="flex flex-col gap-10">
        <div className="flex flex-col gap-6">
          <FactColumns
            label="The order"
            lead={<ProviderName n={x.provider} link size="md" />}
            columns={[
              [
                [
                  "Order ID",
                  <span key="o" className="tabular-nums text-text-brand">
                    {x.orderId}
                  </span>,
                ],
                ["Status", <TxStatusBadge key="s" x={x} />],
                [
                  "Order Date",
                  <span key="d" className="tabular-nums">
                    {`${dateWords(x.day)}, ${timeWords(x.at)}`}
                  </span>,
                ],
              ],
              [
                ["Order Amount", <AmountText key="a" x={x} cents={x.amount} />],
                [`IDEEZA Fees (${FREELANCE_FEE_PCT}%)`, <AmountText key="f" x={x} cents={x.fee} />],
                [
                  "Client paid",
                  <span key="c" className="tabular-nums">
                    {centsWords(x.amount + x.fee)}
                  </span>,
                ],
                [
                  "Freelancer was paid",
                  refunded ? (
                    <span key="p" className="text-text-tertiary">
                      Nothing: refunded
                    </span>
                  ) : (
                    <span key="p" className="tabular-nums">
                      {centsWords(x.amount)}
                    </span>
                  ),
                ],
              ],
              [
                ["Client", <PersonWords key="cl" name={client.name} email={client.email} />],
                ["Payment Method", <MethodText key="m" m={x.method} />],
                [
                  "Transaction ID",
                  <span key="t" className="tabular-nums">
                    {x.id}
                  </span>,
                ],
                ["Note", <NoteWords key="n" note={x.note} />],
              ],
            ]}
          />
          <p className="m-0 text-sm leading-sm text-text-secondary">
            {`IDEEZA's ${FREELANCE_FEE_PCT}% is added on top of the work, so the freelancer gets the whole order amount. A freelance order is refunded through `}
            <NextLink href={DISPUTES_HREF} className={linkVariants({ color: "brand", size: "sm" })}>
              Service Provider › Dispute List
            </NextLink>
            .
          </p>
        </div>

        <DetailsSection
          ruled
          title="Order History"
          line={`${countWords(orders)} ${orders === 1 ? "order" : "orders"} of ${provider.name}, newest first`}
          action={<ExportMenu label={`Download every order of ${provider.name}`} onExport={download} disabled={!income.store} />}
        >
          <NextLink href={providerHistoryHref(provider)} className={buttonVariants({ hierarchy: "secondary", size: "md", className: cn("w-full", TAP) })}>
            View All Transactions
            <Icon icon={LinkSquare02Icon} size={18} />
          </NextLink>
        </DetailsSection>
      </div>
    </ModalFrame>
  );
}
