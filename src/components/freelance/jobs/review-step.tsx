"use client";

// A19: Review & Post (S07) — the three steps as three boxes, each with a pencil that opens its
// step. "Title" is spelt right (F3), the budget is the real range (F4), attachments open large.
// A value not filled yet (a draft opened on Review) reads "—"; Post Job Now says what is missing.

import * as React from "react";
import { PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { IconButton, Tag } from "@/components/ideeza";
import { AttachmentGrid, DateText, Panel } from "@/components/freelance/kit";
import { categoryLabel, durationLabel, experienceLabel, PAY_LABEL, VISIBILITY } from "@/lib/freelance/catalog";
import { milestonesFooter } from "@/lib/freelance/job-posts";
import { budgetText, milestonesTotal, usd } from "@/lib/freelance/money";
import { JOB_STEP_LABEL, type JobInput, type JobStep } from "@/lib/freelance/rules";

const NONE = "—";

/** "Label : value" on one line, as S07 draws its facts. */
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[112px_minmax(0,1fr)] items-baseline gap-[12px]">
      <dt className="text-md leading-md text-text-secondary">{label}</dt>
      <dd className="m-0 min-w-0 text-md leading-md text-text-primary [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/** A label over a longer value (Title, Description, Attachments). */
function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-[4px]">
      <dt className="text-md font-medium leading-md text-text-secondary">{label}</dt>
      <dd className="m-0 min-w-0 text-md leading-md text-text-primary [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

export function ReviewStep({
  input,
  onEdit,
}: {
  input: JobInput;
  onEdit: (step: Exclude<JobStep, "review">) => void;
}) {
  const pencil = (step: Exclude<JobStep, "review">) => (
    <IconButton
      aria-label={`Edit ${JOB_STEP_LABEL[step]}`}
      hierarchy="ghost"
      size="md"
      icon={<Icon icon={PencilEdit02Icon} size={18} />}
      className="[@media(pointer:coarse)]:size-[var(--touch-min)]"
      onClick={() => onEdit(step)}
    />
  );
  const milestone = input.payType === "milestone";
  const ms = milestonesFooter(input.milestones);
  return (
    <div className="flex flex-col gap-[16px]">
      <Panel title="Job Details" actions={pencil("details")}>
        <dl className="m-0 flex flex-col gap-[16px]">
          <Block label="Title">{input.title.trim() || NONE}</Block>
          <Row label="Category">{input.category ? categoryLabel(input.category) : NONE}</Row>
          <Block label="Description">
            {input.description.trim() ? <p className="m-0 max-w-[62ch] whitespace-pre-line">{input.description.trim()}</p> : NONE}
          </Block>
          {input.attachments.length > 0 && (
            <Block label="Attachments">
              <AttachmentGrid files={input.attachments} />
            </Block>
          )}
        </dl>
      </Panel>
      <Panel title="Budget & Scope" actions={pencil("budget")}>
        <dl className="m-0 flex flex-col gap-[12px]">
          <Row label="Payment type">{PAY_LABEL[input.payType]}</Row>
          <Row label="Budget">
            <span className="font-semibold tabular-nums">
              {milestone ? (input.milestones.length ? `${usd(milestonesTotal(input.milestones))} · ${ms.count}` : NONE) : budgetText(input)}
            </span>
          </Row>
          {milestone && input.milestones.length > 0 && (
            <Row label="Milestones">
              <ol className="m-0 flex list-none flex-col gap-[6px] p-0">
                {input.milestones.map((m, i) => (
                  <li key={m.id} className="flex flex-wrap items-baseline gap-x-[8px]">
                    <span className="text-text-secondary">{i + 1}.</span>
                    <span className="min-w-0 flex-1">{m.title.trim() || NONE}</span>
                    <span className="tabular-nums">{m.amount ? usd(m.amount) : NONE}</span>
                    <span className="text-sm leading-sm text-text-secondary">{m.due ? <DateText at={m.due} /> : "No date yet"}</span>
                  </li>
                ))}
              </ol>
            </Row>
          )}
          <Row label="Duration">{input.duration ? durationLabel(input.duration) : NONE}</Row>
        </dl>
      </Panel>
      <Panel title="Skills & Preferences" actions={pencil("skills")}>
        {input.skills.length > 0 ? (
          <ul role="list" aria-label="Required skills" className="m-0 flex list-none flex-wrap gap-[8px] p-0">
            {input.skills.map((s) => (
              <li key={s}>
                <Tag size="lg">{s}</Tag>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-md leading-md text-text-secondary">No skills added yet.</p>
        )}
        <dl className="m-0 flex flex-col gap-[12px]">
          <Row label="Experience">{experienceLabel(input.experience)}</Row>
          <Row label="Visibility">{VISIBILITY.find((v) => v.id === input.visibility)?.label ?? NONE}</Row>
        </dl>
      </Panel>
    </div>
  );
}
