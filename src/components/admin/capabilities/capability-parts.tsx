"use client";

// Service Provider › Capabilities' shared parts, in the panel's own parts:
// - StatusBadge: Pending warning, Verified success, Rejected error (the Figma's three chips).
// - KindIcon: each kind's icon, the panel's own (PCB Manufacturing the manufacturing kit's board, PCB
//   Assembly a chip, 3D Printing a printer, CNC Machining a drill).
// - ManufacturerName: the DS avatar label group with the Figma's verified mark beside the name.
// - CapabilityDetails (the Figma's Capability Details): a DS ModalFrame (a bottom sheet on a phone) with
//   the manufacturer and its status, the kind with how many parameters it lists and when it was sent,
//   each parameter with its values as DS badges, the papers sent with it, and the foot's actions — the
//   dialog stays open on the new state, as the Figma's verified frame shows.

import * as React from "react";
import { CheckmarkBadge01Icon, CircuitBoardIcon, CpuIcon, DrillIcon, File02Icon, ThreeDPrinterIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Badge, Button, ModalFrame, type BadgeTone } from "@/components/ideeza";
import {
  ACTION_WORD,
  KIND_WORD,
  STATUS_WORD,
  dayWords,
  detailActionsOf,
  momentWords,
  plural,
  sizeWords,
  type Capability,
  type CapabilityAction,
  type CapabilityKind,
  type CapabilityStatus,
} from "@/lib/admin/capabilities";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

const TONE: Record<CapabilityStatus, BadgeTone> = { pending: "warning", verified: "success", rejected: "error" };

export function StatusBadge({ status }: { status: CapabilityStatus }) {
  return <Badge tone={TONE[status]}>{STATUS_WORD[status]}</Badge>;
}

const KIND_ICON: Record<CapabilityKind, typeof CpuIcon> = {
  fabrication: CircuitBoardIcon,
  assembly: CpuIcon,
  printing: ThreeDPrinterIcon,
  cnc: DrillIcon,
};

export function KindIcon({ kind, size = 20 }: { kind: CapabilityKind; size?: number }) {
  return <Icon icon={KIND_ICON[kind]} size={size} />;
}

export function ManufacturerName({ c }: { c: Pick<Capability, "name" | "initials" | "color" | "place"> }) {
  return (
    <AvatarLabelGroup
      initials={c.initials}
      color={c.color}
      supporting={c.place}
      name={
        <span className="inline-flex items-center gap-3">
          <span className="truncate">{c.name}</span>
          <span className="inline-flex shrink-0 text-[color:var(--color-icon-success)]">
            <Icon icon={CheckmarkBadge01Icon} size={16} />
            <span className="sr-only">, verified manufacturer</span>
          </span>
        </span>
      }
      className="max-w-[280px]"
    />
  );
}

/** A date never breaks across lines ("22 Jun 2025"). */
const whole = (day: string) => day.replace(/ /g, "\u00a0");

/** "Sent 12 Dec 2026 · Verified 14 Dec 2026". */
function datesWords(c: Capability): string {
  const sent = `Sent ${whole(momentWords(c.submittedAt).day)}`;
  if (!c.decidedOn) return sent;
  return `${sent} · ${STATUS_WORD[c.status]} ${whole(dayWords(c.decidedOn))}`;
}

export function CapabilityDetails({
  c,
  onAction,
  onClose,
}: {
  c: Capability;
  onAction: (action: Exclude<CapabilityAction, "details">) => void;
  onClose: () => void;
}) {
  const actions = detailActionsOf(c);
  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Capability Details"
      size="sm"
      sheet
      footer={
        <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
          {actions.map((a, i) => (
            <Button key={a} type="button" hierarchy={i === actions.length - 1 ? "primary" : "secondary"} size="md" className={TAP} onClick={() => onAction(a)}>
              {ACTION_WORD[a]}
            </Button>
          ))}
        </div>
      }
    >
      <div className="flex flex-col gap-10">
        {/* The manufacturer and the kind, one card (the Figma's). */}
        <div className="flex flex-col gap-6 rounded-xl border border-solid border-border-subtle px-6 py-6">
          <div className="flex items-start justify-between gap-4">
            <ManufacturerName c={c} />
            <StatusBadge status={c.status} />
          </div>
          <div className="flex items-center gap-5">
            <span className="flex size-[40px] shrink-0 items-center justify-center rounded-lg bg-bg-brand-subtle text-text-brand">
              <KindIcon kind={c.kind} />
            </span>
            <span className="flex min-w-0 flex-col gap-1">
              <span className="text-lg font-semibold leading-lg text-text-primary">{KIND_WORD[c.kind]}</span>
              <span className="text-sm leading-sm text-text-secondary">{`${plural(c.parameters.length, "parameter")} · ${datesWords(c)}`}</span>
            </span>
          </div>
        </div>

        <dl className="m-0 flex flex-col divide-y divide-solid divide-border-subtle">
          {c.parameters.map((p) => (
            <div key={p.label} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
              <dt className="text-md leading-md text-text-primary">{p.label}</dt>
              <dd className="m-0 flex flex-wrap justify-end gap-2">
                {p.values.map((v) => (
                  <Badge key={v} tone="brand">
                    {v}
                  </Badge>
                ))}
              </dd>
            </div>
          ))}
        </dl>

        <section className="flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Documents</h3>
            <Badge tone="neutral">Sample files</Badge>
          </div>
          <p className="m-0 text-sm leading-sm text-text-secondary">Sample papers: they have a name, a size and a day, and nothing in them to download.</p>
          <ul role="list" className="m-0 flex list-none flex-col divide-y divide-solid divide-border-subtle p-0">
            {c.files.map((f) => (
              <li key={f.name} className="flex items-center gap-5 py-4">
                <span className="flex size-[40px] shrink-0 items-center justify-center rounded-lg border border-solid border-border bg-bg-subtle text-text-secondary">
                  <Icon icon={File02Icon} size={20} />
                </span>
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-md leading-md text-text-primary [overflow-wrap:anywhere]">{f.name}</span>
                  <span className="text-sm leading-sm text-text-secondary">{`PDF · ${sizeWords(f.size)} · ${dayWords(f.on)}`}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </ModalFrame>
  );
}

