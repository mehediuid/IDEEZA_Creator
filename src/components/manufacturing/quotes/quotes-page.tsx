"use client";

// A project's Quotes (plan E01–E17; RQ06–RQ11, CO23): breadcrumb Manufacturing Project › Quotes, the
// project's name, the tabs All · Quotes Request · Accepted Quotes · Quotes Activity (each count is
// the rows under it, F1; "Quotes Request" = the requests still waiting for a quote, F22), real
// links (?tab=) so Back walks them. The lists hold one card per manufacturer asked (quote-card.tsx)
// under "Requested Quotes" with + Send Another Quote (back to Select Manufacturer); Quotes Activity
// is the timeline of every event in words with real dates (F23). Every button's step lives in
// quote-flows.tsx, shared with Messages. An empty tab says so (X3).
// UX study round 1: when every quote has ended, All opens on one state card with Find another
// manufacturer (U18); the link reads "Send another request"; a quote, a decline or a revised
// quote landing while the page is open is said in the shared toast, a polite live region (U27).
// UX study round 2: the breadcrumb reads Manufacturing, the requests' ids show under the title as
// "Quote request RFQ-1043", the tab reads "Quote requests" (U31); the received quotes compare in
// the list itself — each card says Lowest cost / Shortest lead time beside its total and what it
// leaves out (U15; owner 2026-11-30: a separate Compare table above the cards repeated every quote,
// so it was removed); arriving from Send quote request (`?sent=1`) puts focus on the page's
// heading (U33).

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Add01Icon, Clock01Icon, DeliveryBox01Icon, FactoryIcon, Task01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, PageHeader, StateCard, linkVariants } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { LinkButton, NotFoundCard } from "@/components/freelance/job/parts";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { TAB, TAB_OFF, TAB_ON } from "@/components/projects/details/tab-strip";
import { ManufacturingFrame } from "@/components/manufacturing/manufacturing-frame";
import { useRfqThreadSync } from "@/components/messages/rfq-sync";
import { dateTimeText } from "@/lib/manufacturing/money";
import { manufacturerOf } from "@/lib/manufacturing/manufacturers";
import {
  ACTIVITY_KIND,
  allEnded,
  moneyFor,
  newsOf,
  quoteMarksOf,
  quoteTabCounts,
  quotesInTab,
  totalsOf,
  type QuoteList,
  type QuoteNews,
} from "@/lib/manufacturing/quotes-view";
import { findAnotherHref } from "@/lib/manufacturing/request-form";
import { hubHref, orderHref, quotesHref, selectHref, type QuotesTab } from "@/lib/manufacturing/routes";
import { activityOf, draftOf, quotesOfDraft, requestOf, requestsOfDraft, type ActivityLine } from "@/lib/manufacturing/rules";
import { useManufacturing } from "@/lib/manufacturing/store";
import type { ManufacturingData, Order, Quote } from "@/lib/manufacturing/types";
import { cn } from "@/lib/utils";
import { QuoteCard } from "./quote-card";
import { useQuoteFlows, type QuoteFlows } from "./quote-flows";

const TABS: readonly { id: QuotesTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "requests", label: "Quote requests" },
  { id: "accepted", label: "Accepted Quotes" },
  { id: "activity", label: "Quotes Activity" },
];

const tabOf = (raw: string | null): QuotesTab => TABS.find((t) => t.id === raw)?.id ?? "all";

export function QuotesPage({ draftId }: { draftId: string }) {
  return (
    <ManufacturingFrame>
      <React.Suspense fallback={null}>
        <QuotesBody draftId={draftId} />
      </React.Suspense>
    </ManufacturingFrame>
  );
}

function QuotesBody({ draftId }: { draftId: string }) {
  const { hydrated, data, now } = useManufacturing();
  const tab = tabOf(useSearchParams().get("tab"));
  const toast = usePostToast();
  const flows = useQuoteFlows(toast);
  // The chats with these manufacturers stay in step with what happens here.
  useRfqThreadSync();
  useQuoteNews(hydrated ? quotesOfDraft(data, draftId, now) : null, toast);
  useFocusAfterSend(hydrated);
  if (!hydrated) return null;
  const draft = draftOf(data, draftId);
  if (!draft) {
    return (
      <NotFoundCard
        title="We couldn't find these quotes"
        body="This project may have been deleted from Manufacturing, or the link is wrong."
        backHref={hubHref("quotes")}
        backLabel="Back to Manufacturing"
      />
    );
  }
  const quotes = quotesOfDraft(data, draftId, now);
  const counts = quoteTabCounts(quotes, now);
  const ordersById = new Map(data.orders.map((o) => [o.id, o]));
  // Find another manufacturer (U18): the newest request's ticks, less the ones that said no or
  // you said no to.
  const newest = requestsOfDraft(data, draftId)[0];
  const findHref = newest
    ? findAnotherHref(
        draftId,
        newest.manufacturerIds,
        quotes.filter((q) => q.requestId === newest.id && (q.status === "declined" || q.status === "rejected")).map((q) => q.manufacturerId),
      )
    : selectHref(draftId);

  return (
    <>
      <PageHeader
        breadcrumb={<Breadcrumb trail={[{ label: "Manufacturing", href: hubHref("quotes") }, { label: "Quotes" }]} />}
        title={draft.projectName}
        description={requestsLine(requestsOfDraft(data, draftId).map((r) => r.id))}
        descriptionClassName="text-md leading-md text-text-secondary"
      />

      <nav aria-label="Quotes" className="mb-12 min-w-0 border-b border-solid border-border">
        <ul className="m-0 flex list-none flex-nowrap items-end gap-2 overflow-x-auto overflow-y-hidden p-0">
          {TABS.map((t) => {
            const on = t.id === tab;
            const count = t.id === "activity" ? null : counts[t.id];
            return (
              <li key={t.id} className="flex shrink-0">
                <Link href={quotesHref(draftId, t.id)} scroll={false} aria-current={on ? "page" : undefined} className={cn(TAB, "gap-3", on ? TAB_ON : TAB_OFF)}>
                  {t.label}
                  {count !== null && (
                    <Badge tone={on ? "brand-solid" : "neutral"} className="tabular-nums">
                      {String(count).padStart(2, "0")}
                    </Badge>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {tab === "activity" ? (
        <Activity lines={activityOf(data, draftId)} draftId={draftId} anySent={quotes.length > 0} flows={flows} />
      ) : (
        <QuoteList
          tab={tab}
          draftId={draftId}
          quotes={quotesInTab(quotes, tab, now)}
          anySent={quotes.length > 0}
          ended={tab === "all" && allEnded(quotes, now) ? findHref : null}
          ordersById={ordersById}
          data={data}
          now={now}
          flows={flows}
        />
      )}
      {flows.node}
    </>
  );
}

function QuoteList({
  tab,
  draftId,
  quotes,
  anySent,
  ended,
  ordersById,
  data,
  now,
  flows,
}: {
  tab: QuoteList;
  draftId: string;
  quotes: Quote[];
  anySent: boolean;
  /** Every quote has ended: Find another manufacturer's address, else null. */
  ended: string | null;
  ordersById: Map<string, Order>;
  data: ManufacturingData;
  now: number;
  flows: QuoteFlows;
}) {
  // An empty tab is only its state card, centred as on the Manufacturing page's own empty tabs; no
  // heading over it that repeats the tab's name.
  if (!quotes.length) return <Empty tab={tab} anySent={anySent} draftId={draftId} />;
  const accepted = tab === "accepted";
  const marks = quoteMarksOf(quotes, (id) => requestOf(data, id), now);
  // One money format for the whole list, so the quotes compare digit for digit (U15, U39).
  const money = moneyFor(quotes.flatMap(totalsOf));
  return (
    <section aria-labelledby="quotes-list" className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-6">
        <h2 id="quotes-list" className="m-0 text-xl font-semibold leading-xl text-text-primary">
          {accepted ? "Accepted Quotes" : "Requested Quotes"}
        </h2>
        {!accepted && anySent && (
          <LinkButton href={selectHref(draftId)} hierarchy="tonal">
            <Icon icon={Add01Icon} size={18} />
            Send another request
          </LinkButton>
        )}
      </div>
      {ended && (
        <StateCard
          tone="empty"
          icon={<Icon icon={FactoryIcon} size={24} />}
          title="No quote is open"
          body="Every manufacturer you asked has declined, or the quote has ended. Ask another manufacturer to quote this project."
          action={
            <LinkButton href={ended} hierarchy="primary">
              Find another manufacturer
            </LinkButton>
          }
        />
      )}
      <ul className="m-0 flex list-none flex-col gap-6 p-0">
        {quotes.map((q) => (
          <QuoteCard
            key={q.id}
            quote={q}
            request={requestOf(data, q.requestId)}
            draftId={draftId}
            order={q.orderId ? (ordersById.get(q.orderId) ?? null) : null}
            marks={marks.get(q.id) ?? null}
            money={money}
            now={now}
            flows={flows}
          />
        ))}
      </ul>
    </section>
  );
}

/** An empty tab, drawn as the Manufacturing page draws its own (hub-page.tsx EmptyTab): the DS
 *  M48 card centred in the tab, the tab's own icon, and the one way on. */
function Empty({ tab, anySent, draftId }: { tab: QuotesTab; anySent: boolean; draftId: string }) {
  const seeAll = (
    <LinkButton href={quotesHref(draftId)} hierarchy="secondary">
      See all quotes
    </LinkButton>
  );
  const card = !anySent
    ? {
        icon: FactoryIcon,
        title: "No quote requests yet",
        body: "Choose manufacturers for this project and send them a quote request. Their quotes come in here.",
        action: (
          <LinkButton href={selectHref(draftId)} hierarchy="primary">
            Select Manufacturer
          </LinkButton>
        ),
      }
    : tab === "requests"
      ? { icon: Task01Icon, title: "No requests waiting", body: "Every manufacturer you asked has answered.", action: seeAll }
      : tab === "activity"
        ? { icon: Clock01Icon, title: "No activity yet", body: "What happens to your quote requests shows here, newest first.", action: null }
        : { icon: DeliveryBox01Icon, title: "No accepted quote yet", body: "Accept a quote and pay for it at checkout. It shows here with its order.", action: seeAll };
  return (
    <div className="flex justify-center py-[48px]">
      <StateCard tone="empty" icon={<Icon icon={card.icon} size={28} />} title={card.title} body={card.body} action={card.action ?? undefined} />
    </div>
  );
}

// ─────────────────────────── news while the page is open (U27) ───────────────────────────

/** Says each quote, decline or revised quote that lands after the page opened, once, in the shared
 *  toast (its host is a polite live region, so it is read out too). */
function useQuoteNews(quotes: Quote[] | null, toast: (text: string) => void) {
  const seen = React.useRef<Set<string> | null>(null);
  // As a string, so the effect runs only when a line is added, not on every render.
  const lines = quotes ? JSON.stringify(newsOf(quotes, (id) => manufacturerOf(id)?.name ?? "A manufacturer")) : null;
  React.useEffect(() => {
    if (lines === null) return;
    const news = JSON.parse(lines) as QuoteNews[];
    if (!seen.current) {
      seen.current = new Set(news.map((n) => n.key));
      return;
    }
    const known = seen.current;
    const fresh = news.filter((n) => !known.has(n.key));
    if (!fresh.length) return;
    for (const n of fresh) known.add(n.key);
    toast(fresh.map((n) => n.text).join(" · "));
  }, [lines, toast]);
}

// ─────────────────────────── Quotes Activity (E16, RQ06) ───────────────────────────

const INLINE =
  cn(linkVariants(), "[@media(pointer:coarse)]:min-h-[var(--touch-min)]");

function Activity({ lines, draftId, anySent, flows }: { lines: ActivityLine[]; draftId: string; anySent: boolean; flows: QuoteFlows }) {
  if (!lines.length) return <Empty tab="activity" anySent={anySent} draftId={draftId} />;
  return (
    <section aria-labelledby="quotes-activity" className="flex flex-col gap-8">
      <h2 id="quotes-activity" className="m-0 text-xl font-semibold leading-xl text-text-primary">
        Quotes Activity
      </h2>
      <ol className="m-0 flex list-none flex-col rounded-xl border border-solid border-border bg-bg-surface px-8 py-8">
        {lines.map((l, i) => (
          <li key={`${l.quoteId}-${l.at}-${l.kind}-${i}`} className="flex gap-6 pb-8 last:pb-0">
            {/* The dot, and the line down to the next one. */}
            <span aria-hidden className="relative flex w-[20px] shrink-0 justify-center">
              <span className="mt-[2px] size-[20px] rounded-full border-4 border-solid border-bg-brand-subtle bg-bg-brand" />
              {i < lines.length - 1 && <span className="absolute bottom-[-32px] top-[22px] w-[2px] bg-border-brand" />}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <time dateTime={new Date(l.at).toISOString()} className="text-sm leading-sm text-text-tertiary">
                {dateTimeText(l.at)}
              </time>
              <span className="text-sm leading-sm text-text-secondary">{ACTIVITY_KIND[l.kind]}</span>
              <p className="m-0 text-md leading-md text-text-primary">
                {l.text}{" "}
                {l.orderId ? (
                  <Link href={orderHref(l.orderId)} className={INLINE}>
                    View Order
                  </Link>
                ) : (
                  <button type="button" onClick={() => flows.details(l.quoteId)} className={INLINE}>
                    {l.quoteId}
                  </button>
                )}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ─────────────────────────── round 2 (U15, U31, U33) ───────────────────────────

/** "Quote request RFQ-1043", or "Quote requests RFQ-1043 · RFQ-1042" (U31). */
function requestsLine(ids: readonly string[]): string | null {
  if (!ids.length) return null;
  return `${ids.length === 1 ? "Quote request" : "Quote requests"} ${ids.join(" · ")}`;
}

/** Arriving from Send quote request (`?sent=1`): focus the page's heading once, then drop the flag
 *  from the address so a reload doesn't do it again (U33). */
function useFocusAfterSend(ready: boolean) {
  const sent = useSearchParams().get("sent") === "1";
  const router = useRouter();
  const path = usePathname();
  React.useEffect(() => {
    if (!ready || !sent) return;
    const h1 = document.querySelector<HTMLElement>("main h1");
    if (h1) {
      h1.tabIndex = -1;
      h1.focus();
    }
    router.replace(path, { scroll: false });
  }, [ready, sent, router, path]);
}

