"use client";

// Compare manufacturers (plan D10; RQ04, F19): the ticked manufacturers side by side — a column per
// company (initials, name, city, country, "Sample manufacturer"; the Figma drew people here) and
// the 14 rows, Min. Order Quantity … After-sales Support — with Continue to quotes at the foot
// (the Figma's frame had no way on). Below a 720 px page container the table stacks: one block per
// manufacturer with its 14 rows. The ticks come from `?ids=`, so Back returns to the same list.
// UX study round 2 (U15): above the 14 Figma rows, the fit badge with what fails, Est. cost for
// your quantity (with its price per unit), Rating, On-time and Certifications; ⊗ on each column
// takes that manufacturer off the comparison (and off the ticks).

import * as React from "react";
import { FactoryIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { CancelCircleIcon } from "@hugeicons/core-free-icons";
import { Avatar, IconButton, PageHeader, StateCard } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { LinkButton } from "@/components/freelance/job/parts";
import { FactsList, SampleTag } from "@/components/manufacturing/kit";
import { fitOf } from "@/lib/manufacturing/fit";
import { pcs, usd } from "@/lib/manufacturing/money";
import { manufacturerEstimateCents, servicesOf } from "@/lib/manufacturing/price";
import { perUnitText } from "@/lib/manufacturing/quotes-view";
import { FitLine } from "./manufacturer-card";
import { ManufacturingFrame } from "@/components/manufacturing/manufacturing-frame";
import { COMPARE_ROWS } from "@/lib/manufacturing/catalog";
import { manufacturerOf, placeOf, type Manufacturer } from "@/lib/manufacturing/manufacturers";
import { ticksOf } from "@/lib/manufacturing/request-form";
import { draftHref, requestHref, selectHref } from "@/lib/manufacturing/routes";
import { draftOf } from "@/lib/manufacturing/rules";
import { useManufacturing } from "@/lib/manufacturing/store";
import type { Draft } from "@/lib/manufacturing/types";
import { DraftMissing, useTicks } from "./parts";

const TAP = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";

export function ComparePage({ draftId }: { draftId: string }) {
  return (
    <ManufacturingFrame>
      <React.Suspense fallback={null}>
        <CompareBody draftId={draftId} />
      </React.Suspense>
    </ManufacturingFrame>
  );
}

function CompareBody({ draftId }: { draftId: string }) {
  const { hydrated, data } = useManufacturing();
  if (!hydrated) return null;
  const draft = draftOf(data, draftId);
  if (!draft) return <DraftMissing />;
  return <CompareTable draft={draft} />;
}

function Company({ m }: { m: Manufacturer }) {
  return (
    <span className="flex min-w-0 items-center gap-[10px]">
      <Avatar initials={m.initials} color={m.tone} size="sm" />
      <span className="flex min-w-0 flex-col items-start gap-[2px]">
        <span className="text-md font-semibold leading-md text-text-primary">{m.name}</span>
        <span className="text-sm leading-sm text-text-secondary">{placeOf(m)}</span>
      </span>
    </span>
  );
}

function CompareTable({ draft }: { draft: Draft }) {
  const clean = React.useCallback((ids: string[]) => ticksOf(ids, draft), [draft]);
  const [ids, setIds] = useTicks(clean);
  const list = ids.map((id) => manufacturerOf(id)).filter((m): m is Manufacturer => !!m);
  const services = servicesOf(draft.parts, draft.include);
  // U15: what matters for this draft first, then the Figma's 14 rows.
  const top: { key: string; label: string; cell: (m: Manufacturer) => React.ReactNode }[] = [
    { key: "fit", label: "Fit for your project", cell: (m) => <FitLine fit={fitOf(m, draft.parts, draft.include, services, [draft.quantity])} /> },
    {
      key: "cost",
      label: "Est. cost",
      cell: (m) => {
        const cents = manufacturerEstimateCents(m, draft);
        return (
          <span className="flex flex-col gap-[2px]">
            <span className="font-semibold tabular-nums">{usd(cents)}</span>
            <span className="text-sm leading-sm tabular-nums text-text-secondary">
              for {pcs(draft.quantity)} · {perUnitText(cents, draft.quantity)}
            </span>
          </span>
        );
      },
    },
    { key: "rating", label: "Rating", cell: (m) => `${m.rating.toFixed(1)} (${m.reviews.toLocaleString("en-US")} reviews)` },
    { key: "ontime", label: "On-time", cell: (m) => `${m.onTimePct}%` },
    { key: "certs", label: "Certifications", cell: (m) => m.certifications.join(" · ") },
  ];
  const remove = (m: Manufacturer) => (
    <IconButton
      hierarchy="ghost"
      size="md"
      aria-label={`Remove ${m.name} from the comparison`}
      icon={<Icon icon={CancelCircleIcon} />}
      onClick={() => setIds(ids.filter((x) => x !== m.id))}
      className="shrink-0 [@media(pointer:coarse)]:size-[var(--touch-min)]"
    />
  );

  return (
    <>
      <PageHeader
        breadcrumb={<Breadcrumb trail={[{ label: "Manufacturing Details", href: draftHref(draft.id) }, { label: "Select Manufacturer", href: selectHref(draft.id, ids) }, { label: "Compare manufacturers" }]} />}
        title="Compare manufacturers"
      />
      {!list.length ? (
        <StateCard
          tone="empty"
          icon={<Icon icon={FactoryIcon} size={24} />}
          title="Nothing to compare yet"
          body="Tick the manufacturers you want to compare on Select Manufacturer."
          action={
            <LinkButton href={selectHref(draft.id)} hierarchy="primary" className={TAP}>
              Select Manufacturer
            </LinkButton>
          }
        />
      ) : (
        <div className="flex flex-col gap-[24px]">
          {/* Wide: one table, a column per manufacturer. */}
          <div className="hidden overflow-x-auto rounded-xl border border-solid border-border [@container(min-width:720px)]:block">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">Capability of the {list.length} manufacturers you ticked</caption>
              <thead className="bg-bg-subtle">
                <tr>
                  <th scope="col" className="px-[20px] py-[14px] align-middle text-md font-semibold leading-md text-text-primary">
                    Capability
                  </th>
                  {list.map((m) => (
                    <th key={m.id} scope="col" className="px-[20px] py-[14px] align-top font-regular">
                      <span className="flex items-start justify-between gap-[8px]">
                        <span className="flex flex-col items-start gap-[6px]">
                          <Company m={m} />
                          <SampleTag />
                        </span>
                        {remove(m)}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {top.map((r) => (
                  <tr key={r.key} className="border-t border-solid border-border-subtle">
                    <th scope="row" className="px-[20px] py-[12px] align-top text-md font-regular leading-md text-text-secondary">
                      {r.label}
                    </th>
                    {list.map((m) => (
                      <td key={m.id} className="px-[20px] py-[12px] align-top text-md leading-md text-text-primary">
                        {r.cell(m)}
                      </td>
                    ))}
                  </tr>
                ))}
                {COMPARE_ROWS.map((r) => (
                  <tr key={r.key} className="border-t border-solid border-border-subtle">
                    <th scope="row" className="px-[20px] py-[12px] text-md font-regular leading-md text-text-secondary">
                      {r.label}
                    </th>
                    {list.map((m) => (
                      <td key={m.id} className="px-[20px] py-[12px] text-md leading-md text-text-primary">
                        {m.compare[r.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Narrow: a block per manufacturer. */}
          <ul role="list" aria-label="Manufacturers compared" className="m-0 flex flex-col gap-[16px] p-0 [@container(min-width:720px)]:hidden">
            {list.map((m) => (
              <li key={m.id} className="flex flex-col gap-[16px] rounded-xl border border-solid border-border bg-bg-surface px-[16px] py-[16px]">
                <div className="flex items-start justify-between gap-[8px]">
                  <span className="flex min-w-0 flex-col items-start gap-[6px]">
                    <Company m={m} />
                    <SampleTag />
                  </span>
                  {remove(m)}
                </div>
                <FactsList rows={[...top.map((r) => [r.label, r.cell(m)] as const), ...COMPARE_ROWS.map((r) => [r.label, m.compare[r.key]] as const)]} />
              </li>
            ))}
          </ul>
          <div className="flex justify-end">
            <LinkButton href={requestHref(draft.id, ids)} hierarchy="primary" size="lg" className={TAP}>
              Continue to quotes
            </LinkButton>
          </div>
        </div>
      )}
    </>
  );
}
