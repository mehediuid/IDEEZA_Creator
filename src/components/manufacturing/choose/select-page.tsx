"use client";

// Select Manufacturer (plan D01–D09; RQ05, RQ03): breadcrumb "Manufacturing Details › Select
// Manufacturer" (U31), search
// by name, the four filters, then a card per sample manufacturer, its fit worked out from this
// draft's spec (fit.ts). Ticking cards shows the bar "n manufacturers selected · Compare · Continue
// to quotes"; a card's own Request Quote asks that one manufacturer. Can't build this: the tick
// and Request Quote are off, with what fails (F18, X7). View Details opens the drawer (X8).
// The ticks live in the address (`?ids=`), so Compare, Back and Request Quote's Add Another find
// the same picks.

import * as React from "react";
import { FactoryIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, PageHeader, SearchInput, StateCard } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { LinkButton } from "@/components/freelance/job/parts";
import { useMainScrollPadding } from "@/components/dashboard/main-scroll";
import { ManufacturingFrame } from "@/components/manufacturing/manufacturing-frame";
import { CAPABILITY_FILTERS, CERTIFICATION_FILTERS, LEAD_TIME_FILTERS, REGION_FILTERS } from "@/lib/manufacturing/catalog";
import { fitOf } from "@/lib/manufacturing/fit";
import { MANUFACTURERS, matchesFilters, type Manufacturer } from "@/lib/manufacturing/manufacturers";
import { manufacturerEstimateCents, servicesOf } from "@/lib/manufacturing/price";
import { ticksOf } from "@/lib/manufacturing/request-form";
import { compareHref, draftHref, requestHref } from "@/lib/manufacturing/routes";
import { draftOf } from "@/lib/manufacturing/rules";
import { useManufacturing } from "@/lib/manufacturing/store";
import type { Draft } from "@/lib/manufacturing/types";
import { DraftMissing, useTicks } from "./parts";
import { FilterMenu } from "./filters";
import { ManufacturerCard } from "./manufacturer-card";
import { ManufacturerDrawer } from "./manufacturer-drawer";

export function SelectManufacturerPage({ draftId }: { draftId: string }) {
  return (
    <ManufacturingFrame>
      <React.Suspense fallback={null}>
        <SelectBody draftId={draftId} />
      </React.Suspense>
    </ManufacturingFrame>
  );
}

function SelectBody({ draftId }: { draftId: string }) {
  const { hydrated, data } = useManufacturing();
  if (!hydrated) return null;
  const draft = draftOf(data, draftId);
  if (!draft) return <DraftMissing />;
  return <SelectList draft={draft} />;
}

const TAP = "[@media(pointer:coarse)]:min-h-[var(--touch-min)]";

function SelectList({ draft }: { draft: Draft }) {
  const clean = React.useCallback((ids: string[]) => ticksOf(ids, draft), [draft]);
  const [ids, setIds] = useTicks(clean);
  const [query, setQuery] = React.useState("");
  const [capabilities, setCapabilities] = React.useState<string[]>([]);
  const [leadTime, setLeadTime] = React.useState<string | null>(null);
  const [regions, setRegions] = React.useState<string[]>([]);
  const [certifications, setCertifications] = React.useState<string[]>([]);
  const [details, setDetails] = React.useState<Manufacturer | null>(null);
  const barRef = useMainScrollPadding("bottom");

  const services = servicesOf(draft.parts, draft.include);
  const maxLeadDays = LEAD_TIME_FILTERS.find((f) => f.label === leadTime)?.maxDays ?? null;
  const shown = MANUFACTURERS.filter((m) => matchesFilters(m, { query, capabilities, maxLeadDays, regions, certifications }));
  const filtered = !!(query.trim() || capabilities.length || leadTime || regions.length || certifications.length);
  const toggle = (id: string) => setIds(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  // The drawer's second button (U18): this one alone while nothing is ticked; with ticks it adds
  // this one, or goes on with every tick once it is among them.
  const drawerAsk = (m: Manufacturer | null) => {
    if (!m) return {};
    if (!ids.length) return { requestHref: requestHref(draft.id, [m.id]) };
    if (ids.includes(m.id)) return { requestHref: requestHref(draft.id, ids), requestLabel: "Continue to quotes" };
    return {
      onAdd: () => {
        toggle(m.id);
        setDetails(null);
      },
    };
  };
  const clearAll = () => {
    setQuery("");
    setCapabilities([]);
    setLeadTime(null);
    setRegions([]);
    setCertifications([]);
  };

  return (
    <>
      <PageHeader breadcrumb={<Breadcrumb trail={[{ label: "Manufacturing Details", href: draftHref(draft.id) }, { label: "Select Manufacturer" }]} />} title="Select Manufacturer" />
      <div className="flex flex-col gap-[24px]">
        <div className="flex flex-col gap-[16px] border-b border-solid border-border-subtle pb-[20px] [@container(min-width:900px)]:flex-row [@container(min-width:900px)]:items-center [@container(min-width:900px)]:justify-between">
          <SearchInput
            value={query}
            onValueChange={setQuery}
            onClear={() => setQuery("")}
            placeholder="Search by name..."
            aria-label="Search manufacturers by name"
            containerClassName="w-full [@container(min-width:900px)]:max-w-[320px]"
          />
          <div className="flex flex-wrap gap-[8px]">
            <FilterMenu name="Capability" mode="many" options={CAPABILITY_FILTERS} value={capabilities} onChange={setCapabilities} />
            <FilterMenu name="Lead Time" mode="one" anyLabel="Any lead time" options={LEAD_TIME_FILTERS.map((f) => f.label)} value={leadTime} onChange={setLeadTime} />
            <FilterMenu name="Region" mode="many" options={REGION_FILTERS} value={regions} onChange={setRegions} />
            <FilterMenu name="Certification" mode="many" options={CERTIFICATION_FILTERS} value={certifications} onChange={setCertifications} />
          </div>
        </div>
        {shown.length ? (
          <ul role="list" aria-label="Manufacturers" className="m-0 grid grid-cols-1 gap-[20px] p-0 [@container(min-width:900px)]:grid-cols-2">
            {shown.map((m) => (
              <li key={m.id} className="min-w-0 [container-type:inline-size]">
                <ManufacturerCard
                  m={m}
                  fit={fitOf(m, draft.parts, draft.include, services, [draft.quantity])}
                  parts={draft.parts.filter((p) => draft.include[p.kind])}
                  estimateCents={manufacturerEstimateCents(m, draft)}
                  quantity={draft.quantity}
                  ticked={ids.includes(m.id)}
                  anyTicked={ids.length > 0}
                  onTick={() => toggle(m.id)}
                  onDetails={() => setDetails(m)}
                  requestHref={requestHref(draft.id, [m.id])}
                />
              </li>
            ))}
          </ul>
        ) : (
          <StateCard
            tone="empty"
            icon={<Icon icon={FactoryIcon} size={24} />}
            title={filtered ? "No manufacturer matches" : "No manufacturers yet"}
            body={filtered ? "Try another name, or take a filter off." : "Sample manufacturers show here."}
            action={
              filtered ? (
                <Button hierarchy="secondary" size="md" onClick={clearAll} className={TAP}>
                  Clear search and filters
                </Button>
              ) : undefined
            }
          />
        )}
        {ids.length > 0 && (
          <div
            ref={barRef}
            role="region"
            aria-label="Selected manufacturers"
            className="sticky bottom-[16px] z-10 flex flex-wrap items-center justify-between gap-[12px] rounded-xl border border-solid border-border bg-bg-surface px-[16px] py-[12px] shadow-2"
          >
            <p className="m-0 text-md font-semibold leading-md text-text-primary" aria-live="polite">
              {ids.length} {ids.length === 1 ? "manufacturer" : "manufacturers"} selected
            </p>
            <div className="flex flex-wrap items-center gap-[8px]">
              <LinkButton href={compareHref(draft.id, ids)} hierarchy="secondary" className={TAP}>
                Compare
              </LinkButton>
              <LinkButton href={requestHref(draft.id, ids)} hierarchy="primary" className={TAP}>
                Continue to quotes
              </LinkButton>
            </div>
          </div>
        )}
      </div>
      <ManufacturerDrawer
        manufacturer={details}
        draft={draft}
        onClose={() => setDetails(null)}
        ticked={details ? ids.includes(details.id) : false}
        onTick={details ? () => toggle(details.id) : undefined}
        {...drawerAsk(details)}
      />
    </>
  );
}

