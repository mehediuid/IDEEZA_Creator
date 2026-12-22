"use client";

// A demography card (Figma Super Admin V2: User Demography; Manufacturer and Freelancer Demography): the
// dot map, then the first five countries as a list and the rest in one line of words. Pointing at a
// country on the map lights its row, and the other way round.

import * as React from "react";
import { countWords } from "@/lib/admin/dashboard-data";
import type { Demography } from "@/lib/admin/users-data";
import { BarList } from "./charts";
import { DotMap } from "./dot-map";
import { CARD, Head } from "./parts";

export function DemographyCard({ title, note, data, unit }: { title: string; note: string; data: Demography; unit: string }) {
  const id = React.useId();
  const [active, setActive] = React.useState<string | null>(null);
  const nameOf = React.useMemo(() => new Map(data.countries.map((c) => [c.code, c.name])), [data]);
  const codeOf = React.useMemo(() => new Map(data.countries.map((c) => [c.name, c.code])), [data]);
  const other = data.top[data.top.length - 1];
  return (
    <section aria-labelledby={id} className={CARD}>
      <div className="flex flex-col gap-1">
        <Head id={id} title={title} />
        <span className="text-sm leading-sm text-text-tertiary">{note}</span>
      </div>
      <DotMap title={title} unit={unit} countries={data.countries} total={data.total} active={active} onActive={setActive} />
      <div className="flex flex-col gap-6">
        <BarList
          label={`${title}: the first five countries`}
          rows={data.top.slice(0, -1)}
          unit={unit}
          active={active ? (nameOf.get(active) ?? null) : null}
          onHover={(name) => setActive(name ? (codeOf.get(name) ?? null) : null)}
        />
        {/* The rest in words only: a bar for every other country together would set the list's scale. */}
        <p className="m-0 flex items-baseline gap-3 border-0 border-t border-solid border-border-subtle pt-6 text-md leading-md">
          <span className="min-w-0 flex-1 text-text-secondary">Other countries ({data.countries.length - 5})</span>
          <span className="shrink-0 tabular-nums text-text-tertiary">{other.share}%</span>
          <span className="min-w-[48px] shrink-0 text-right font-medium tabular-nums text-text-primary">
            {countWords(other.value)}
            <span className="sr-only"> {unit}</span>
          </span>
        </p>
      </div>
    </section>
  );
}
