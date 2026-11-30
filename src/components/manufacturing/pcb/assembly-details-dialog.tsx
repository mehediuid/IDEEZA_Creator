"use client";

// Assembly Details (B27–B30, F9: one name for the button and the dialog): three tabs over the board
// as the form has it now, saved or not.
// - PCB: Top · Bottom and the board drawn from the draft, beside the card PCB Specification —
//   PCBA Type, Assembly side and Quantity (the draft's one quantity, D8).
// - Bill of Materials: Ref · Component Name · MPN · Package · Qty · Manufacturer from the part's
//   parts list and "Parts detected n"; "No parts list yet" when the build made none (X23). A column
//   the build doesn't know stays empty.
// - Component Placement: placement-view.tsx.
// A bottom sheet on a phone; the tables turn into stacked rows in a narrow dialog.

import * as React from "react";
import { FileNotFoundIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { ModalFrame, Segmented, StateCard } from "@/components/ideeza";
import { TAB, TAB_OFF, TAB_ON } from "@/components/projects/details/tab-strip";
import { pcs } from "@/lib/manufacturing/money";
import type { BoardSide } from "@/lib/manufacturing/pcb-form";
import type { DraftPart, PcbSpec } from "@/lib/manufacturing/types";
import { moveTab } from "@/lib/ui/tab-keys";
import { cn } from "@/lib/utils";
import { BoardView } from "./board-view";
import { PlacementView } from "./placement-view";
import { FactsList } from "../kit";

type Tab = "pcb" | "bom" | "placement";
const TABS: readonly { id: Tab; label: string }[] = [
  { id: "pcb", label: "PCB" },
  { id: "bom", label: "Bill of Materials" },
  { id: "placement", label: "Component Placement" },
];

export function AssemblyDetailsDialog({
  open,
  onClose,
  part,
  spec,
  quantity,
}: {
  open: boolean;
  onClose: () => void;
  part: Pick<DraftPart, "name" | "bom" | "placement" | "detected">;
  /** The form's spec as it is now (assembly on). */
  spec: PcbSpec;
  quantity: number;
}) {
  const [tab, setTab] = React.useState<Tab>("pcb");
  const ids = React.useId();
  return (
    <ModalFrame open={open} onClose={onClose} title="Assembly Details" size="xl" sheet bodyClassName="[container-type:inline-size]">
      <div className="flex flex-col gap-[16px]">
        <div
          role="tablist"
          aria-label="Assembly Details"
          onKeyDown={(e) =>
            moveTab(
              e,
              TABS.map((t) => t.id),
              tab,
              setTab,
            )
          }
          className="flex overflow-x-auto border-b border-solid border-border"
        >
          {TABS.map((t) => {
            const on = t.id === tab;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                data-tab={t.id}
                id={`${ids}-tab-${t.id}`}
                aria-selected={on}
                aria-controls={`${ids}-panel`}
                tabIndex={on ? 0 : -1}
                onClick={() => setTab(t.id)}
                className={cn(TAB, "flex-1 justify-center", on ? TAB_ON : TAB_OFF)}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <div id={`${ids}-panel`} role="tabpanel" aria-labelledby={`${ids}-tab-${tab}`} className="min-h-[320px]">
          {tab === "pcb" && <PcbTab part={part} spec={spec} quantity={quantity} />}
          {tab === "bom" && <BomTab part={part} />}
          {tab === "placement" && <PlacementView part={part} spec={spec} />}
        </div>
      </div>
    </ModalFrame>
  );
}

function PcbTab({ part, spec, quantity }: { part: Pick<DraftPart, "placement" | "detected">; spec: PcbSpec; quantity: number }) {
  const [side, setSide] = React.useState<BoardSide>(spec.assembly?.side === "Bottom Side" ? "bottom" : "top");
  return (
    <div className="flex flex-col gap-[16px] [@container(min-width:720px)]:flex-row [@container(min-width:720px)]:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-[12px] rounded-xl bg-bg-subtle p-[12px]">
        <Segmented
          size="sm"
          label="Board side"
          value={side}
          onChange={setSide}
          options={[
            { value: "top", label: "Top" },
            { value: "bottom", label: "Bottom" },
          ]}
        />
        <div className="flex aspect-[4/3] items-center justify-center">
          <BoardView part={part} spec={spec} side={side} label={`${side === "top" ? "Top" : "Bottom"} side of the board`} className="block size-full" />
        </div>
      </div>
      <section aria-label="PCB Specification" className="flex flex-col gap-[12px] rounded-xl border border-solid border-border bg-bg-surface p-[16px] [@container(min-width:720px)]:w-[260px]">
        <h3 className="m-0 text-md font-semibold leading-md text-text-primary">PCB Specification</h3>
        <FactsList
          rows={[
            ["PCBA Type", spec.assembly?.pcbaType ?? "—"],
            ["Assembly side", spec.assembly?.side ?? "—"],
            ["Quantity", quantity.toLocaleString("en-US")],
          ]}
        />
      </section>
    </div>
  );
}

const HEAD = ["Ref", "Component Name", "MPN", "Package", "Qty", "Manufacturer"];

function BomTab({ part }: { part: Pick<DraftPart, "bom"> }) {
  const bom = part.bom ?? [];
  if (!bom.length) {
    return (
      <StateCard
        tone="empty"
        icon={<Icon icon={FileNotFoundIcon} size={24} />}
        title="No parts list yet"
        body="The project's build made no parts list for this board. A manufacturer can still quote the bare board."
      />
    );
  }
  return (
    <div className="flex flex-col gap-[12px]">
      <div className="overflow-hidden rounded-xl border border-solid border-border">
        <table className="hidden w-full border-collapse text-left [@container(min-width:640px)]:table">
          <thead className="bg-bg-subtle">
            <tr>
              {HEAD.map((h) => (
                <th key={h} scope="col" className="px-[12px] py-[10px] text-sm font-medium leading-sm text-text-secondary">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {bom.map((l, i) => (
              <tr key={`${l.ref}-${i}`} className="border-t border-solid border-border-subtle">
                <td className="px-[12px] py-[10px] text-md font-medium leading-md text-text-primary">{l.ref}</td>
                <td className="px-[12px] py-[10px] text-md leading-md text-text-primary">{l.name}</td>
                <td className="px-[12px] py-[10px] text-md leading-md text-text-secondary">{l.mpn ?? ""}</td>
                <td className="px-[12px] py-[10px] text-md leading-md text-text-secondary">{l.pkg ?? ""}</td>
                <td className="whitespace-nowrap px-[12px] py-[10px] text-md leading-md tabular-nums text-text-primary">{pcs(l.qty)}</td>
                <td className="px-[12px] py-[10px] text-md leading-md text-text-secondary">{l.maker ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="m-0 flex list-none flex-col divide-y divide-border-subtle p-0 [@container(min-width:640px)]:hidden">
          {bom.map((l, i) => (
            <li key={`${l.ref}-${i}`} className="flex items-start justify-between gap-[12px] px-[12px] py-[10px]">
              <span className="flex min-w-0 flex-col gap-[2px]">
                <span className="text-md font-medium leading-md text-text-primary">
                  {l.ref} · {l.name}
                </span>
                {(l.mpn || l.pkg || l.maker) && <span className="text-sm leading-sm text-text-secondary">{[l.mpn, l.pkg, l.maker].filter(Boolean).join(" · ")}</span>}
              </span>
              <span className="shrink-0 text-md leading-md tabular-nums text-text-primary">{pcs(l.qty)}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="m-0 text-md font-medium leading-md text-text-brand">Parts detected {bom.length}</p>
      {/* U11: who fills the blank columns. No stock or risk marks: there is no real stock data. */}
      <p className="m-0 text-sm leading-sm text-text-secondary">
        Part numbers the build didn&apos;t choose are left blank. The manufacturer suggests matching parts in their quote, and you approve them.
      </p>
    </div>
  );
}
