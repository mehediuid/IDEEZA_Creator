"use client";

// PCB Details and 3D Details on a placed order (G07, ORD03/ORD04, ORD16/ORD17): the accepted
// specification, read-only, each value under its own label (F33). A label the record holds no
// value for isn't shown (no made-up "No"); "Package Box" names no third party (D10). The PCB
// table is two label/value pairs a row from 768 px, one below; Assembly and Stencil follow the
// board when they're on.

import * as React from "react";
import { ModalFrame } from "@/components/ideeza";
import { fileOfPart, pcbDetailsOf, printDetailsOf, type FactRow } from "@/lib/manufacturing/orders-view";
import type { DraftPart, FileRef, Order } from "@/lib/manufacturing/types";
import { cn } from "@/lib/utils";

/** Label | value cells as the Figma draws them: the label on the subtle fill, the value on the surface. */
function SpecTable({ rows, pairs }: { rows: readonly FactRow[]; pairs: 1 | 2 }) {
  return (
    <dl className={cn("m-0 grid grid-cols-1 overflow-hidden rounded-lg border border-solid border-border", pairs === 2 && "md:grid-cols-2")}>
      {rows.map(([k, v], i) => (
        <div key={`${k}-${i}`} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] border-b border-solid border-border last:border-b-0 md:[&:nth-last-child(2):nth-child(odd)]:border-b-0">
          <dt className="bg-bg-subtle px-6 py-4 text-md leading-md text-text-secondary [overflow-wrap:anywhere]">{k}</dt>
          <dd className="m-0 bg-bg-surface px-6 py-4 text-md leading-md text-text-primary [overflow-wrap:anywhere]">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PcbDetailsDialog({ order, part, files, open, onClose }: { order: Order; part: DraftPart | null; files: readonly FileRef[]; open: boolean; onClose: () => void }) {
  const sections = part ? pcbDetailsOf(order, part, fileOfPart(order.parts, files, part)) : [];
  return (
    <ModalFrame open={open && !!part} onClose={onClose} size="lg" sheet title="PCB Details (1 Item)">
      {part && (
        <div className="flex flex-col gap-8">
          <h3 className="m-0 text-lg font-semibold leading-lg text-text-primary">{part.name}</h3>
          {sections.map((s, i) => (
            <section key={s.title ?? i} aria-label={s.title ?? part.name} className="flex flex-col gap-4">
              {s.title && <h4 className="m-0 text-md font-semibold leading-md text-text-primary">{s.title}</h4>}
              <SpecTable rows={s.rows} pairs={2} />
            </section>
          ))}
        </div>
      )}
    </ModalFrame>
  );
}

export function PrintDetailsDialog({ order, part, files, open, onClose }: { order: Order; part: DraftPart | null; files: readonly FileRef[]; open: boolean; onClose: () => void }) {
  const rows = part ? printDetailsOf(order, part, fileOfPart(order.parts, files, part)) : [];
  return (
    <ModalFrame open={open && !!part} onClose={onClose} size="md" sheet title="3D Details">
      {part && (
        <div className="flex flex-col gap-8">
          <h3 className="m-0 text-lg font-semibold leading-lg text-text-primary">{part.name}</h3>
          <SpecTable rows={rows} pairs={1} />
        </div>
      )}
    </ModalFrame>
  );
}
